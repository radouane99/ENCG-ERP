<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Institution;
use App\Models\StudentCard;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class StudentCardController extends Controller
{
    /**
     * Build dynamic 7-cell Verso academic history (3 AP cells + 4 DENCG cells)
     * from the student's multi-year pathways.
     */
    private function buildEnrollmentHistory($studentProfile, ?string $fallbackYear): array
    {
        $apCells = [];
        $dencgCells = [];

        $pathways = $studentProfile?->pathways
            ? $studentProfile->pathways->sortBy('academic_year_id')->values()
            : collect();

        foreach ($pathways as $pw) {
            $yearLabel = $pw->academicYear?->label ?? $fallbackYear ?? '2026-2027';
            $sem = (int) ($pw->current_semester ?? 1);
            $filiereName = $pw->filiere?->name ?? '';
            $filiereCode = $pw->filiere?->code ?? '';
            $isAp = $sem <= 4 || str_contains(strtolower($filiereName), 'prépa') || str_contains(strtolower($filiereName), 'tronc') || strtoupper($filiereCode) === 'TC';

            $semPair = match (true) {
                $sem <= 2 => '1ère année · S1-S2',
                $sem <= 4 => '2ème année · S3-S4',
                $sem <= 6 => '3ème année · S5-S6',
                $sem <= 8 => '4ème année · S7-S8',
                default => '5ème année · S9-S10',
            };

            $entry = [
                'year' => $yearLabel,
                'level' => $semPair,
                'filiere' => $filiereCode ?: $filiereName,
                'group' => $pw->sub_group ?: ($pw->group?->name ?? ''),
            ];

            if ($isAp) {
                if (count($apCells) < 3) {
                    $apCells[] = $entry;
                }
            } else {
                if (count($dencgCells) < 4) {
                    $dencgCells[] = $entry;
                }
            }
        }

        return [
            'ap_cells' => $apCells,
            'dencg_cells' => $dencgCells,
        ];
    }

    /**
     * Display a listing of the student cards with search and filters (admin only).
     */
    public function index(Request $request): JsonResponse
    {
        $query = User::whereHas('student')->with([
            'studentCard',
            'student.latestPathway.group',
            'student.latestPathway.filiere',
            'student.pathways.academicYear',
            'student.pathways.filiere',
            'student.pathways.group',
            'institution',
        ]);

        // Filter by status
        if ($request->filled('status')) {
            $status = $request->input('status');
            if ($status === 'not_generated') {
                $query->whereDoesntHave('studentCard');
            } else {
                $query->whereHas('studentCard', function ($q) use ($status) {
                    $q->where('status', $status);
                });
            }
        }

        // Filter by photo presence
        if ($request->filled('photo_filter')) {
            $pf = $request->input('photo_filter');
            if ($pf === 'with_photo') {
                $query->whereHas('studentCard', fn ($q) => $q->whereNotNull('photo_url')->where('photo_url', '!=', ''));
            } elseif ($pf === 'without_photo') {
                $query->where(function ($q) {
                    $q->whereDoesntHave('studentCard')
                        ->orWhereHas('studentCard', fn ($sq) => $sq->whereNull('photo_url')->orWhere('photo_url', ''));
                });
            }
        }

        // Filter by group_id or filiere_id
        if ($request->filled('group_id') || $request->filled('filiere_id')) {
            $query->whereHas('student.latestPathway', function ($q) use ($request) {
                if ($request->filled('group_id')) {
                    $q->where('group_id', $request->input('group_id'));
                }
                if ($request->filled('filiere_id')) {
                    $q->where('filiere_id', $request->input('filiere_id'));
                }
            });
        }

        // Search by student name, CNE, card_number
        if ($request->filled('search')) {
            $search = strtolower(trim((string) $request->input('search')));
            $pattern = "%{$search}%";
            $query->where(function ($q) use ($pattern) {
                $q->whereRaw('LOWER(name) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(COALESCE(cin, \'\')) LIKE ?', [$pattern])
                    ->orWhereHas('student', function ($sq) use ($pattern) {
                        $sq->whereRaw('LOWER(COALESCE(cne, \'\')) LIKE ?', [$pattern]);
                    })
                    ->orWhereHas('studentCard', function ($sq) use ($pattern) {
                        $sq->whereRaw('LOWER(COALESCE(card_number, \'\')) LIKE ?', [$pattern]);
                    });
            });
        }

        // Global institution KPIs across all students (not just current page)
        $baseStats = User::whereHas('student');
        $totalStudents = (clone $baseStats)->count();
        $activeCount = (clone $baseStats)->whereHas('studentCard', fn ($q) => $q->where('status', 'active'))->count();
        $notGeneratedCount = (clone $baseStats)->whereDoesntHave('studentCard')->count();
        $withoutPhotoCount = (clone $baseStats)->where(function ($q) {
            $q->whereDoesntHave('studentCard')
                ->orWhereHas('studentCard', fn ($sq) => $sq->whereNull('photo_url')->orWhere('photo_url', ''));
        })->count();

        $users = $query->paginate($request->input('per_page', 25));

        // Format to match show schema
        $items = collect($users->items())->map(function ($user) {
            $card = $user->studentCard;
            $studentProfile = $user->student;
            $pathway = $studentProfile?->latestPathway;

            return [
                'id' => $card?->id ?? null,
                'student_id' => $user->id,
                'card_number' => $card?->card_number ?? 'Non générée',
                'qr_token' => $card?->qr_token ?? null,
                'status' => $card?->status ?? 'not_generated',
                'expires_at' => $card?->expires_at ?? null,
                'academic_year' => $card?->academic_year ?? '2026-2027',
                'photo_url' => $card?->photo_url ? asset('storage/'.$card->photo_url) : null,
                'student' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'first_name' => $user->first_name,
                    'last_name' => $user->last_name,
                    'first_name_ar' => $studentProfile?->first_name_ar,
                    'last_name_ar' => $studentProfile?->last_name_ar,
                    'email' => $user->email,
                    'academic_email' => $studentProfile?->academic_email,
                    'cne' => $studentProfile?->cne ?? 'N/A',
                    'cin' => $user->cin ?? 'N/A',
                    'filiere' => $pathway?->filiere?->name ?? 'Tronc Commun (AP)',
                    'group' => $pathway?->group?->name ?? 'Section 1',
                    'sub_group' => $studentProfile?->sub_group ?? null,
                    'semester' => $pathway?->current_semester ? 'S'.$pathway->current_semester : 'S1-S2',
                    'first_enrollment_year' => $studentProfile?->first_enrollment_year ?? ($card?->academic_year ?? '2026-2027'),
                    'enrollment_history' => $this->buildEnrollmentHistory($studentProfile, $card?->academic_year ?? '2026-2027'),
                ],
                'institution' => [
                    'name' => $user->institution->name ?? 'ENCG Fès',
                ],
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $items,
            'stats' => [
                'total_students' => $totalStudents,
                'active_count' => $activeCount,
                'not_generated_count' => $notGeneratedCount,
                'without_photo_count' => $withoutPhotoCount,
            ],
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
            ],
        ]);
    }

    /**
     * Fetch the digital student card for the authenticated student.
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        $card = StudentCard::where('student_id', $user->id)->first();

        if (! $card) {
            return response()->json([
                'success' => true,
                'data' => null,
                'message' => 'Aucune carte étudiant générée pour ce profil.',
            ], 200);
        }

        $user->loadMissing(['student.pathways.academicYear', 'student.pathways.filiere', 'student.pathways.group', 'institution']);
        $studentProfile = $user->student;
        $pathway = $studentProfile?->latestPathway;

        $window = (int) floor(time() / 30);
        $remainingSeconds = 30 - (time() % 30);
        $totp = substr(hash_hmac('sha256', $card->qr_token.'-'.$window, config('app.key', 'encg-erp-secret')), 0, 8);
        $dynamicToken = $card->qr_token.'.'.$totp;

        $institution = $user->institution;
        $stamp = $institution?->settings['director_stamp'] ?? [];

        return response()->json([
            'success' => true,
            'data' => [
                'card_number' => $card->card_number,
                'qr_token' => $card->qr_token,
                'dynamic_totp' => $dynamicToken,
                'totp_remaining_seconds' => $remainingSeconds,
                'status' => $card->status,
                'expires_at' => $card->expires_at,
                'academic_year' => $card->academic_year ?? '2026-2027',
                'photo_url' => $card->photo_url ? asset('storage/'.$card->photo_url) : null,
                'student' => [
                    'name' => $user->name,
                    'first_name' => $user->first_name,
                    'last_name' => $user->last_name,
                    'first_name_ar' => $studentProfile?->first_name_ar,
                    'last_name_ar' => $studentProfile?->last_name_ar,
                    'email' => $user->email,
                    'academic_email' => $studentProfile?->academic_email,
                    'cne' => $studentProfile?->cne ?? 'N/A',
                    'cin' => $user->cin ?? 'N/A',
                    'filiere' => $pathway?->filiere?->name ?? 'Tronc Commun (AP)',
                    'group' => $pathway?->group?->name ?? 'Section 1',
                    'sub_group' => $studentProfile?->sub_group ?? null,
                    'semester' => $pathway?->current_semester ? 'S'.$pathway->current_semester : 'S1-S2',
                    'first_enrollment_year' => $studentProfile?->first_enrollment_year ?? ($card->academic_year ?? '2026-2027'),
                    'enrollment_history' => $this->buildEnrollmentHistory($studentProfile, $card->academic_year ?? '2026-2027'),
                ],
                'institution' => [
                    'name' => $institution?->name ?? 'ENCG Fès',
                ],
                'director_stamp' => [
                    'director_name' => $stamp['director_name'] ?? ($institution?->director_name ?: 'Pr. EDDAKIR ABDELLATIF'),
                    'director_title' => $stamp['director_title'] ?? 'Le Directeur',
                    'stamp_url' => ! empty($stamp['stamp_path']) ? Storage::disk('public')->url($stamp['stamp_path']) : null,
                    'signature_url' => ! empty($stamp['signature_path']) ? Storage::disk('public')->url($stamp['signature_path']) : null,
                ],
            ],
        ]);
    }

    /**
     * Preview a digital student card before persisting it.
     */
    public function preview(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->roles->pluck('name')->intersect(['admin', 'super-admin', 'super_admin', 'institution-admin'])->isNotEmpty();

        $rules = [
            'student_id' => $isAdmin ? 'required|exists:users,id' : 'nullable|exists:users,id',
            'photo' => 'required|image|mimes:jpeg,png|max:2048|dimensions:min_width=300,min_height=300,max_width=1200,max_height=1500',
            'expires_at' => $isAdmin ? 'nullable|date|after:now' : 'nullable',
        ];

        $request->validate($rules);

        $targetUserId = $isAdmin ? $request->input('student_id') : $user->id;
        $targetUser = User::with(['student.latestPathway.group', 'student.latestPathway.filiere', 'institution'])->findOrFail($targetUserId);
        $student = $targetUser->student;

        if (! $student) {
            return response()->json([
                'success' => false,
                'message' => 'L\'utilisateur sélectionné n\'est pas un étudiant ou n\'a pas de profil étudiant.',
            ], 422);
        }

        // Calculate Expiration
        if ($isAdmin && $request->filled('expires_at')) {
            $expiresAt = Carbon::parse($request->input('expires_at'));
        } else {
            $semester = $student->latestPathway?->current_semester ?? 1;
            $years = match (true) {
                $semester <= 2 => 5,
                $semester <= 4 => 3,
                $semester <= 6 => 2,
                $semester <= 8 => 2,
                default => 1,
            };
            $expiresAt = now()->addYears($years);
        }

        // Save to preview directory temporarily
        $tempPath = $request->file('photo')->store('student_cards/previews', 'public');
        $academicYear = AcademicYear::where('is_current', true)->first()?->name ?? date('Y').'-'.(date('Y') + 1);

        return response()->json([
            'success' => true,
            'data' => [
                'card_number' => 'ENCG-'.date('Y').'-'.str_pad($targetUser->id, 5, '0', STR_PAD_LEFT),
                'qr_token' => Str::random(40),
                'status' => 'active',
                'expires_at' => $expiresAt->toIso8601String(),
                'academic_year' => $academicYear,
                'photo_url' => asset('storage/'.$tempPath),
                'temp_path' => $tempPath,
                'student' => [
                    'name' => $targetUser->name,
                    'email' => $targetUser->email,
                    'cne' => $student->cne ?? 'N/A',
                    'cin' => $targetUser->cin ?? 'N/A',
                    'filiere' => $student->latestPathway?->filiere?->name ?? 'Non assignée',
                    'group' => $student->latestPathway?->group?->name ?? 'Non assigné',
                ],
                'institution' => [
                    'name' => $targetUser->institution->name ?? 'ENCG Fès',
                ],
            ],
        ]);
    }

    /**
     * Create or update a student card.
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->roles->pluck('name')->intersect(['admin', 'super-admin', 'super_admin', 'institution-admin'])->isNotEmpty();

        $rules = [
            'student_id' => $isAdmin ? 'required|exists:users,id' : 'nullable|exists:users,id',
            'expires_at' => $isAdmin ? 'nullable|date|after:now' : 'nullable',
        ];

        if ($request->has('temp_path')) {
            $rules['temp_path'] = 'required|string';
        } else {
            $rules['photo'] = 'required|image|mimes:jpeg,png|max:2048|dimensions:min_width=300,min_height=300,max_width=1200,max_height=1500';
        }

        $request->validate($rules);

        $targetUserId = $isAdmin ? $request->input('student_id') : $user->id;
        $targetUser = User::with(['student.latestPathway.group', 'student.latestPathway.filiere', 'institution'])->findOrFail($targetUserId);
        $student = $targetUser->student;

        if (! $student) {
            return response()->json([
                'success' => false,
                'message' => 'L\'utilisateur sélectionné n\'est pas un étudiant ou n\'a pas de profil étudiant.',
            ], 422);
        }

        // Calculate Expiration
        if ($isAdmin && $request->filled('expires_at')) {
            $expiresAt = Carbon::parse($request->input('expires_at'));
        } else {
            $semester = $student->latestPathway?->current_semester ?? 1;
            $years = match (true) {
                $semester <= 2 => 5,
                $semester <= 4 => 3,
                $semester <= 6 => 2,
                $semester <= 8 => 2,
                default => 1,
            };
            $expiresAt = now()->addYears($years);
        }

        // Get Academic Year
        $academicYear = AcademicYear::where('is_current', true)->first()?->name ?? date('Y').'-'.(date('Y') + 1);

        // Store photo
        $photoPath = null;
        if ($request->hasFile('photo')) {
            $photoPath = $request->file('photo')->store('student_cards/photos', 'public');
        } elseif ($request->has('temp_path')) {
            $tempPath = $request->input('temp_path');
            if (Str::startsWith($tempPath, 'student_cards/previews/') && ! Str::contains($tempPath, '..')) {
                if (Storage::disk('public')->exists($tempPath)) {
                    $fileName = basename($tempPath);
                    $newPath = 'student_cards/photos/'.$fileName;
                    Storage::disk('public')->move($tempPath, $newPath);
                    $photoPath = $newPath;
                }
            }
        }

        if (! $photoPath) {
            return response()->json([
                'success' => false,
                'message' => 'Fichier photo introuvable ou invalide.',
            ], 422);
        }

        // Find or create card
        $card = StudentCard::where('student_id', $targetUserId)->first();

        if ($card) {
            // Delete old photo if it exists
            if ($card->photo_url && Storage::disk('public')->exists($card->photo_url)) {
                Storage::disk('public')->delete($card->photo_url);
            }

            $card->update([
                'photo_url' => $photoPath,
                'expires_at' => $expiresAt,
                'academic_year' => $academicYear,
                'status' => 'active',
                'qr_token' => Str::random(40), // rotate token on renewal/re-creation
            ]);
        } else {
            $card = StudentCard::create([
                'student_id' => $targetUserId,
                'card_number' => 'ENCG-'.date('Y').'-'.str_pad($targetUserId, 5, '0', STR_PAD_LEFT),
                'qr_token' => Str::random(40),
                'academic_year' => $academicYear,
                'photo_url' => $photoPath,
                'status' => 'active',
                'expires_at' => $expiresAt,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Carte étudiant générée avec succès.',
            'data' => [
                'card_number' => $card->card_number,
                'qr_token' => $card->qr_token,
                'status' => $card->status,
                'expires_at' => $card->expires_at,
                'academic_year' => $card->academic_year,
                'photo_url' => asset('storage/'.$card->photo_url),
                'student' => [
                    'name' => $targetUser->name,
                    'email' => $targetUser->email,
                    'cne' => $student->cne ?? 'N/A',
                    'cin' => $targetUser->cin ?? 'N/A',
                    'filiere' => $student->latestPathway?->filiere?->name ?? 'Non assignée',
                    'group' => $student->latestPathway?->group?->name ?? 'Non assigné',
                ],
                'institution' => [
                    'name' => $targetUser->institution->name ?? 'ENCG Fès',
                ],
            ],
        ]);
    }

    /**
     * Update the status of a student card (admin only).
     */
    public function updateStatus(Request $request, $id): JsonResponse
    {
        $request->validate([
            'status' => 'required|string|in:active,suspended,lost,stolen,revoked,expired',
        ]);

        $card = StudentCard::findOrFail($id);
        $card->update([
            'status' => $request->input('status'),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Le statut de la carte d\'étudiant a été mis à jour avec succès.',
            'data' => $card,
        ]);
    }

    /**
     * Bulk generate student cards (admin only).
     */
    public function bulkStore(Request $request): JsonResponse
    {
        $request->validate([
            'student_ids' => 'required|array',
            'student_ids.*' => 'exists:users,id',
            'expires_at' => 'nullable|date|after:now',
        ]);

        $studentIds = $request->input('student_ids');
        $academicYear = AcademicYear::where('is_current', true)->first()?->name ?? date('Y').'-'.(date('Y') + 1);
        $generatedCount = 0;

        foreach ($studentIds as $studentId) {
            $existingCard = StudentCard::where('student_id', $studentId)->first();
            if ($existingCard) {
                continue;
            }

            $user = User::with(['student.latestPathway.group', 'student.latestPathway.filiere'])->find($studentId);
            if (! $user || ! $user->student) {
                continue;
            }

            $photoPath = $user->photo_path ?? $user->avatar_path ?? null;

            if (! $photoPath) {
                $photoPath = 'student_cards/photos/default_avatar.png';
                if (! Storage::disk('public')->exists($photoPath)) {
                    Storage::disk('public')->put($photoPath, '');
                }
            }

            // Expiration Date calculation
            if ($request->filled('expires_at')) {
                $expiresAt = Carbon::parse($request->input('expires_at'));
            } else {
                $semester = $user->student->latestPathway?->current_semester ?? 1;
                $years = match (true) {
                    $semester <= 2 => 5,
                    $semester <= 4 => 3,
                    $semester <= 6 => 2,
                    $semester <= 8 => 2,
                    default => 1,
                };
                $expiresAt = now()->addYears($years);
            }

            StudentCard::create([
                'student_id' => $studentId,
                'card_number' => 'ENCG-'.date('Y').'-'.str_pad($studentId, 5, '0', STR_PAD_LEFT),
                'qr_token' => Str::random(40),
                'academic_year' => $academicYear,
                'photo_url' => $photoPath,
                'status' => 'active',
                'expires_at' => $expiresAt,
            ]);

            $generatedCount++;
        }

        return response()->json([
            'success' => true,
            'message' => "{$generatedCount} cartes d'étudiants ont été générées et activées avec succès.",
        ]);
    }

    /**
     * Admin upload/update cropped 35x45mm identity photo for a student card.
     */
    public function uploadPhoto(Request $request, int $studentId): JsonResponse
    {
        $request->validate([
            'photo' => 'required|image|mimes:jpeg,jpg,png,webp|max:4096',
        ]);

        $targetUser = User::with(['student', 'studentCard'])->findOrFail($studentId);
        abort_unless($targetUser->student, 404, 'Profil étudiant introuvable.');

        $path = $request->file('photo')->store('student_cards/photos', 'public');
        $currentYear = AcademicYear::where('is_current', true)->first()?->label ?? now()->year.'-'.(now()->year + 1);

        $card = $targetUser->studentCard;
        if ($card) {
            if ($card->photo_url && Storage::disk('public')->exists($card->photo_url)) {
                Storage::disk('public')->delete($card->photo_url);
            }
            $card->photo_url = $path;
            $card->save();
        } else {
            $card = StudentCard::create([
                'student_id' => $targetUser->id,
                'card_number' => 'ENCG-'.now()->year.'-'.str_pad((string) $targetUser->id, 5, '0', STR_PAD_LEFT),
                'qr_token' => 'CARD-'.strtoupper(Str::random(16)),
                'status' => 'active',
                'academic_year' => $currentYear,
                'expires_at' => Carbon::now()->addYear(),
                'photo_url' => $path,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Photo 35×45 mm enregistrée sur la carte étudiant.',
            'data' => [
                'id' => $card->id,
                'photo_url' => asset('storage/'.$card->photo_url),
                'card_number' => $card->card_number,
                'status' => $card->status,
            ],
        ]);
    }

    /**
     * Export a calibrated ISO CR80 (86x54mm) A4 PDF batch sheet of student cards.
     */
    public function exportBatchPdf(Request $request)
    {
        $validated = $request->validate([
            'student_ids' => 'required|array|min:1|max:60',
            'student_ids.*' => 'integer|exists:users,id',
            'print_mode' => 'sometimes|in:full,verso_only',
        ]);

        $printMode = $validated['print_mode'] ?? 'full';
        $users = User::with([
            'studentCard',
            'student.latestPathway.filiere',
            'student.latestPathway.group',
            'student.pathways.academicYear',
            'student.pathways.filiere',
            'student.pathways.group',
            'institution',
        ])->whereIn('id', $validated['student_ids'])->get();

        $institution = Institution::find($request->user()->institution_id ?? 1);
        $stamp = $institution?->settings['director_stamp'] ?? [];

        $toDataUri = function (?string $diskPath): ?string {
            if (! $diskPath || ! Storage::disk('public')->exists($diskPath)) {
                return null;
            }
            $raw = Storage::disk('public')->get($diskPath);
            $ext = strtolower(pathinfo($diskPath, PATHINFO_EXTENSION)) ?: 'png';
            $mime = $ext === 'jpg' ? 'image/jpeg' : "image/{$ext}";

            return "data:{$mime};base64,".base64_encode($raw);
        };

        $cards = $users->map(function (User $u) use ($toDataUri) {
            $card = $u->studentCard;
            $studentProfile = $u->student;
            $pathway = $studentProfile?->latestPathway;
            $year = $card?->academic_year ?? '2026-2027';
            $history = $this->buildEnrollmentHistory($studentProfile, $year);
            $apCells = $history['ap_cells'];
            $dencgCells = $history['dencg_cells'];
            if (empty($apCells) && empty($dencgCells)) {
                $apCells[] = [
                    'year' => $year,
                    'level' => $pathway?->current_semester ? 'S'.$pathway->current_semester : 'S1-S2',
                    'filiere' => $pathway?->filiere?->code ?? 'AP',
                    'group' => $studentProfile?->sub_group ?: ($pathway?->group?->name ?? 'G1'),
                ];
            }

            $parts = preg_split('/\s+/', trim((string) $u->name)) ?: ['ETUDIANT'];
            $last = strtoupper($u->last_name ?: $parts[0]);
            $first = strtoupper($u->first_name ?: (implode(' ', array_slice($parts, 1)) ?: $parts[0]));

            return [
                'card_number' => $card?->card_number ?? 'ENCG-'.now()->year.'-'.str_pad((string) $u->id, 5, '0', STR_PAD_LEFT),
                'short_token' => Str::limit($card?->qr_token ?? ('CNE-'.($studentProfile?->cne ?? $u->id)), 14, ''),
                'academic_year' => $year,
                'first_enrollment_year' => $studentProfile?->first_enrollment_year ?? $year,
                'expires_at' => $card?->expires_at ? Carbon::parse($card->expires_at)->format('d/m/Y') : '31/08/'.(now()->year + 1),
                'last_name' => $last,
                'first_name' => $first,
                'initials' => substr($last, 0, 1).substr($first, 0, 1),
                'cne' => $studentProfile?->cne ?? 'N/A',
                'cin' => $u->cin ?? '—',
                'filiere' => Str::limit($pathway?->filiere?->name ?? 'Tronc Commun (AP)', 28),
                'photo_data_uri' => $toDataUri($card?->photo_url),
                'ap_cells' => $apCells,
                'dencg_cells' => $dencgCells,
            ];
        })->values()->all();

        $pdf = Pdf::loadView('pdf.student-cards-sheet', [
            'cards' => $cards,
            'printMode' => $printMode,
            'directorTitle' => $stamp['director_title'] ?? 'Le Directeur',
            'directorName' => $stamp['director_name'] ?? ($institution?->director_name ?: 'Pr. EDDAKIR ABDELLATIF'),
            'stampDataUri' => $toDataUri($stamp['stamp_path'] ?? null),
            'signatureDataUri' => $toDataUri($stamp['signature_path'] ?? null),
        ])->setPaper('a4', 'portrait');

        return $pdf->download('planche-cartes-encg-fes-'.now()->format('Ymd-His').'.pdf');
    }

    /**
     * Public API endpoint to verify a student card using its QR token.
     */
    public function verify(Request $request, string $token): JsonResponse
    {
        $staticToken = $token;
        $providedTotp = null;

        if (str_contains($token, '.')) {
            [$staticToken, $providedTotp] = explode('.', $token, 2);
        }

        $card = StudentCard::with(['student.institution', 'student.student.latestPathway.filiere'])->where('qr_token', $staticToken)->first();

        if (! $card) {
            return response()->json([
                'success' => false,
                'message' => 'Carte introuvable ou invalide.',
            ], 404);
        }

        if ($providedTotp) {
            $windowNow = (int) floor(time() / 30);
            $windowPrev = $windowNow - 1;

            $totpNow = substr(hash_hmac('sha256', $card->qr_token.'-'.$windowNow, config('app.key', 'encg-erp-secret')), 0, 8);
            $totpPrev = substr(hash_hmac('sha256', $card->qr_token.'-'.$windowPrev, config('app.key', 'encg-erp-secret')), 0, 8);

            if (! hash_equals($totpNow, $providedTotp) && ! hash_equals($totpPrev, $providedTotp)) {
                return response()->json([
                    'success' => false,
                    'status' => 'anti_fraud_expired',
                    'message' => 'Code QR expiré (Anti-Fraude). Veuillez rafraîchir l\'écran.',
                ], 403);
            }
        }

        if ($card->status !== 'active' || $card->expires_at->isPast()) {
            $statusText = match ($card->status) {
                'suspended' => 'suspendue.',
                'lost' => 'déclarée perdue.',
                'stolen' => 'déclarée volée.',
                'revoked' => 'révoquée.',
                default => 'expirée.',
            };
            if ($card->expires_at->isPast()) {
                $statusText = 'expirée.';
            }

            return response()->json([
                'success' => false,
                'status' => $card->status,
                'message' => 'Cette carte est '.$statusText,
            ], 403);
        }

        $studentProfile = $card->student->student;

        return response()->json([
            'success' => true,
            'data' => [
                'valid' => true,
                'student_name' => $card->student->name,
                'cne' => $studentProfile?->cne ?? 'N/A',
                'filiere' => $studentProfile?->latestPathway?->filiere?->name ?? 'ENCG',
                'institution' => $card->student->institution->name ?? 'ENCG Fès',
                'status' => 'Valide',
                'verified_at' => now()->format('H:i:s'),
            ],
        ]);
    }
}
