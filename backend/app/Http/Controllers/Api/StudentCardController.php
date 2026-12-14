<?php

namespace App\Http\Controllers\Api;

use App\Helpers\ArabicGlyphReshaper;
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
use SimpleSoftwareIO\QrCode\Facades\QrCode;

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
     * 8-point Fassi khatam star (two overlapped squares) as 16 polygon vertices.
     * Mirrors khatamPoints() in frontend/src/features/students/components/cardZelligeArt.ts.
     */
    private function khatamPoints(float $cx, float $cy, float $radius, float $rotDeg = 0.0): string
    {
        $pts = [];
        for ($k = 0; $k < 16; $k++) {
            $r = $k % 2 === 0 ? $radius : $radius * 0.7654;
            $a = deg2rad($rotDeg + $k * 22.5 - 90);
            $pts[] = round($cx + $r * cos($a), 1).','.round($cy + $r * sin($a), 1);
        }

        return implode(' ', $pts);
    }

    private function diamondPoints(float $cx, float $cy, float $rx, ?float $ry = null): string
    {
        $ry ??= $rx;

        return round($cx, 1).','.round($cy - $ry, 1).' '.round($cx + $rx, 1).','.round($cy, 1).' '
            .round($cx, 1).','.round($cy + $ry, 1).' '.round($cx - $rx, 1).','.round($cy, 1);
    }

    /**
     * Generate the DomPDF-compatible Fassi zellige art canvas (white PVC base) using explicit
     * primitives only. Mirrors buildCardArt() in cardZelligeArt.ts 1:1 — keep both in sync.
     */
    private function buildZelligeCardSvg(string $side): string
    {
        $navy = '#0B1F3F';
        $ribbon = '#0F3061';
        $blue = '#133A72';
        $teal = '#2A7B76';
        $ruby = '#9E2A2B';
        $gold = '#C88A1B';
        $goldLight = '#DFA642';

        $frieze = function (float $topY, float $h) use ($navy, $blue, $teal, $ruby, $goldLight): string {
            $out = '<rect x="0" y="'.$topY.'" width="856" height="'.$h.'" fill="'.$navy.'"/>';
            $tile = $h * 2.1;
            $cy = $topY + $h / 2;
            $colors = [$goldLight, $teal, $blue, $ruby];
            $i = 0;
            for ($x = 0; $x < 856 + $tile; $x += $tile) {
                $starColor = $colors[$i % 4];
                $cx = $x + $tile / 2;
                $out .= '<polygon points="'.$this->diamondPoints($x, $cy, $h * 0.34, $h * 0.38).'" fill="#FFFFFF" fill-opacity="0.92"/>';
                $out .= '<polygon points="'.$this->diamondPoints($x, $cy, $h * 0.16, $h * 0.18).'" fill="'.$navy.'"/>';
                $out .= '<polygon points="'.$this->khatamPoints($cx, $cy, $h * 0.44).'" fill="'.$starColor.'" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="0.7"/>';
                $out .= '<circle cx="'.round($cx, 1).'" cy="'.round($cy, 1).'" r="'.round($h * 0.11, 1).'" fill="#FFFFFF"/>';
                $i++;
            }

            return $out;
        };

        $lattice = function (int $xStart, int $xEnd, int $yStart, int $yEnd) use ($blue, $gold): string {
            $out = '';
            $tile = 56;
            for ($y = $yStart; $y < $yEnd; $y += $tile) {
                for ($x = $xStart; $x < $xEnd; $x += $tile) {
                    $out .= '<polygon points="'.$this->khatamPoints($x + 28, $y + 28, 16).'" fill="none" stroke="'.$blue.'" stroke-opacity="0.055" stroke-width="0.85"/>';
                    $out .= '<polygon points="'.$this->diamondPoints($x, $y, 4.5).'" fill="none" stroke="'.$gold.'" stroke-opacity="0.11" stroke-width="0.75"/>';
                }
            }

            return $out;
        };

        $rosette = function (float $cx, float $cy, float $scale) use ($blue, $gold, $teal): string {
            $s = fn (float $v): float => round($v * $scale, 1);

            return '<circle cx="'.$cx.'" cy="'.$cy.'" r="'.$s(128).'" fill="none" stroke="'.$blue.'" stroke-opacity="0.07" stroke-width="1.8"/>'
                .'<circle cx="'.$cx.'" cy="'.$cy.'" r="'.$s(118).'" fill="none" stroke="'.$gold.'" stroke-opacity="0.14" stroke-width="1.1"/>'
                .'<polygon points="'.$this->khatamPoints($cx, $cy, $s(106), 0).'" fill="none" stroke="'.$blue.'" stroke-opacity="0.085" stroke-width="1.3"/>'
                .'<polygon points="'.$this->khatamPoints($cx, $cy, $s(106), 22.5).'" fill="none" stroke="'.$blue.'" stroke-opacity="0.085" stroke-width="1.3"/>'
                .'<polygon points="'.$this->khatamPoints($cx, $cy, $s(62), 11.25).'" fill="'.$gold.'" fill-opacity="0.045" stroke="'.$gold.'" stroke-opacity="0.17" stroke-width="1.0"/>'
                .'<circle cx="'.$cx.'" cy="'.$cy.'" r="'.$s(27).'" fill="none" stroke="'.$teal.'" stroke-opacity="0.14" stroke-width="1.3"/>'
                .'<polygon points="'.$this->khatamPoints($cx, $cy, $s(15)).'" fill="'.$blue.'" fill-opacity="0.075"/>';
        };

        $engraving = function (float $cy, float $radius, float $step) use ($goldLight): string {
            $out = '';
            for ($x = $step / 2; $x < 856; $x += $step) {
                $out .= '<polygon points="'.$this->khatamPoints($x, $cy, $radius).'" fill="none" stroke="'.$goldLight.'" stroke-opacity="0.16" stroke-width="0.8"/>';
            }

            return $out;
        };

        $artisanFrame = function (float $x1, float $y1, float $x2, float $y2) use ($blue, $gold, $teal): string {
            $w = $x2 - $x1;
            $h = $y2 - $y1;

            return '<rect x="'.$x1.'" y="'.$y1.'" width="'.$w.'" height="'.$h.'" rx="10" ry="10" fill="none" stroke="'.$blue.'" stroke-opacity="0.16" stroke-width="1.1"/>'
                .'<rect x="'.($x1 + 4).'" y="'.($y1 + 4).'" width="'.($w - 8).'" height="'.($h - 8).'" rx="7" ry="7" fill="none" stroke="'.$gold.'" stroke-opacity="0.28" stroke-width="0.8"/>'
                .'<polygon points="'.$this->khatamPoints($x1 + 10, $y1 + 10, 5.5).'" fill="'.$gold.'" fill-opacity="0.72"/>'
                .'<polygon points="'.$this->khatamPoints($x2 - 10, $y1 + 10, 5.5).'" fill="'.$teal.'" fill-opacity="0.72"/>'
                .'<polygon points="'.$this->khatamPoints($x1 + 10, $y2 - 10, 5.5).'" fill="'.$teal.'" fill-opacity="0.72"/>'
                .'<polygon points="'.$this->khatamPoints($x2 - 10, $y2 - 10, 5.5).'" fill="'.$gold.'" fill-opacity="0.72"/>';
        };

        $parts = [];
        $parts[] = '<svg xmlns="http://www.w3.org/2000/svg" width="856" height="540" viewBox="0 0 856 540">';
        // Pure white PVC substrate (zero background tint)
        $parts[] = '<rect x="0" y="0" width="856" height="540" fill="#FFFFFF"/>';

        if ($side === 'recto') {
            $parts[] = $lattice(204, 844, 154, 516);
            $parts[] = $rosette(648, 336, 0.96);
            $parts[] = $frieze(0, 20);
            $parts[] = '<rect x="0" y="20" width="856" height="2.5" fill="'.$goldLight.'"/>';
            $parts[] = '<polygon points="650,22.5 688,102 856,102 856,22.5" fill="'.$blue.'" fill-opacity="0.035"/>';
            $parts[] = '<rect x="0" y="102" width="856" height="36" fill="'.$ribbon.'"/>';
            $parts[] = $engraving(120, 11, 38);
            $parts[] = '<rect x="0" y="138" width="856" height="3" fill="'.$goldLight.'"/>';
            $parts[] = '<rect x="22" y="154" width="170" height="360" rx="13" ry="13" fill="'.$navy.'"/>';
            for ($y = 176; $y <= 490; $y += 33) {
                for ($x = 42; $x <= 174; $x += 33) {
                    $parts[] = '<polygon points="'.$this->khatamPoints($x, $y, 11).'" fill="none" stroke="'.$goldLight.'" stroke-opacity="0.16" stroke-width="0.8"/>';
                }
            }
            $parts[] = '<rect x="22" y="154" width="170" height="360" rx="13" ry="13" fill="none" stroke="'.$goldLight.'" stroke-width="2.2"/>';
            $parts[] = '<line x1="38" y1="378" x2="176" y2="378" stroke="'.$goldLight.'" stroke-opacity="0.5" stroke-width="1.2"/>';
            $parts[] = $artisanFrame(204, 154, 838, 514);
            $parts[] = $frieze(528, 12);
        } else {
            $parts[] = $lattice(18, 838, 82, 474);
            $parts[] = $rosette(428, 280, 1.06);
            $parts[] = $frieze(0, 20);
            $parts[] = '<rect x="0" y="20" width="856" height="2.5" fill="'.$goldLight.'"/>';
            $parts[] = '<rect x="0" y="22.5" width="856" height="48" fill="'.$ribbon.'"/>';
            $parts[] = $engraving(46.5, 13, 42);
            $parts[] = '<rect x="0" y="70.5" width="856" height="3" fill="'.$goldLight.'"/>';
            $parts[] = $artisanFrame(16, 82, 840, 472);
            $parts[] = '<rect x="0" y="484" width="856" height="3" fill="'.$goldLight.'"/>';
            $parts[] = '<rect x="0" y="487" width="856" height="41" fill="'.$ribbon.'"/>';
            $parts[] = $engraving(507.5, 11, 38);
            $parts[] = $frieze(528, 12);
        }

        $parts[] = '</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode(implode('', $parts));
    }

    /**
     * Export a calibrated ISO CR80 (85.6x54mm) PVC Landscape PDF (1 face per page: P1 Recto, P2 Verso...)
     * or an A4 Landscape sheet with cut guides.
     */
    public function exportBatchPdf(Request $request)
    {
        $validated = $request->validate([
            'student_ids' => 'required|array|min:1|max:60',
            'student_ids.*' => 'integer|exists:users,id',
            'print_mode' => 'sometimes|in:full,verso_only',
            'layout' => 'sometimes|in:cr80_duplex,a4_sheet',
        ]);

        $printMode = $validated['print_mode'] ?? 'full';
        $layout = $validated['layout'] ?? 'cr80_duplex';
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

        $logoDataUri = null;
        $logoPath = public_path('logo-encg.png');
        if (is_file($logoPath)) {
            $logoDataUri = 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath));
        }

        $frontendBase = rtrim((string) config('app.frontend_url', config('app.url', 'https://encg-fes.ac.ma')), '/');

        $cards = $users->map(function (User $u) use ($toDataUri, $frontendBase) {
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
            $qrToken = $card?->qr_token ?? ('STUDENT-'.$u->id.'-'.($studentProfile?->cne ?? 'NA'));
            $verifyUrl = $frontendBase.'/verify/'.rawurlencode($qrToken);

            $qrDataUri = null;
            try {
                $svg = (string) QrCode::format('svg')->size(100)->margin(0)->generate($verifyUrl);
                if ($svg !== '') {
                    $qrDataUri = 'data:image/svg+xml;base64,'.base64_encode($svg);
                }
            } catch (\Throwable) {
                $qrDataUri = null;
            }

            $lastArRaw = trim((string) ($studentProfile?->last_name_ar ?? ''));
            $firstArRaw = trim((string) ($studentProfile?->first_name_ar ?? ''));

            return [
                'card_number' => $card?->card_number ?? 'ENCG-'.now()->year.'-'.str_pad((string) $u->id, 5, '0', STR_PAD_LEFT),
                'short_token' => Str::limit($qrToken, 14, ''),
                'qr_data_uri' => $qrDataUri,
                'academic_year' => $year,
                'first_enrollment_year' => $studentProfile?->first_enrollment_year ?? $year,
                'expires_at' => $card?->expires_at ? Carbon::parse($card->expires_at)->format('d/m/Y') : '31/08/'.(now()->year + 1),
                'last_name' => $last,
                'first_name' => $first,
                'last_name_ar_pdf' => $lastArRaw !== '' ? ArabicGlyphReshaper::reshape('النسب : '.$lastArRaw) : ArabicGlyphReshaper::reshape('النسب : —'),
                'first_name_ar_pdf' => $firstArRaw !== '' ? ArabicGlyphReshaper::reshape('الاسم : '.$firstArRaw) : ArabicGlyphReshaper::reshape('الاسم : —'),
                'initials' => substr($last, 0, 1).substr($first, 0, 1),
                'cne' => $studentProfile?->cne ?? 'N/A',
                'cin' => $u->cin ?? '—',
                'filiere' => Str::limit($pathway?->filiere?->name ?? 'Tronc Commun (AP)', 28),
                'group_label' => $studentProfile?->sub_group ?: ($pathway?->group?->name ?? ''),
                'photo_data_uri' => $toDataUri($card?->photo_url),
                'ap_cells' => $apCells,
                'dencg_cells' => $dencgCells,
            ];
        })->values()->all();

        // Build ordered duplex faces list for CR80 1-face-per-page direct PVC printing:
        // Page 1 = Student 1 Recto, Page 2 = Student 1 Verso, Page 3 = Student 2 Recto, Page 4 = Student 2 Verso...
        $faces = [];
        foreach ($cards as $cardItem) {
            if ($printMode === 'full') {
                $faces[] = ['side' => 'recto', 'card' => $cardItem];
            }
            $faces[] = ['side' => 'verso', 'card' => $cardItem];
        }

        $pdf = Pdf::loadView('pdf.student-cards-sheet', [
            'cards' => $cards,
            'faces' => $faces,
            'printMode' => $printMode,
            'layout' => $layout,
            'logoDataUri' => $logoDataUri,
            'rectoBgSvg' => $this->buildZelligeCardSvg('recto'),
            'versoBgSvg' => $this->buildZelligeCardSvg('verso'),
            'arCardTitle' => ArabicGlyphReshaper::reshape('بطاقة الطالب'),
            'directorTitle' => $stamp['director_title'] ?? 'Le Directeur',
            'directorName' => $stamp['director_name'] ?? ($institution?->director_name ?: 'Pr. EDDAKIR ABDELLATIF'),
            'stampDataUri' => $toDataUri($stamp['stamp_path'] ?? null),
            'signatureDataUri' => $toDataUri($stamp['signature_path'] ?? null),
        ]);

        if ($layout === 'cr80_duplex') {
            // Exact ISO CR80 Landscape: 85.6mm = 242.65pt wide × 54mm = 153.07pt tall
            $pdf->setPaper([0, 0, 242.65, 153.07], 'portrait');
            $filename = 'cartes-pvc-cr80-paysage-'.now()->format('Ymd-His').'.pdf';
        } else {
            $pdf->setPaper('a4', 'landscape');
            $filename = 'planche-a4-paysage-cartes-encg-fes-'.now()->format('Ymd-His').'.pdf';
        }

        return $pdf->download($filename);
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
