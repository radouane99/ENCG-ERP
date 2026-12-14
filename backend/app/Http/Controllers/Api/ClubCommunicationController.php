<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\Institution;
use App\Models\User;
use App\Notifications\NewClubActivityAdminNotification;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class ClubCommunicationController extends Controller
{
    private const SETTINGS_KEY = 'clubs_communication_hub_v1';

    private function getStore(Institution $institution): array
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $store = is_array($settings[self::SETTINGS_KEY] ?? null) ? $settings[self::SETTINGS_KEY] : [];

        return [
            'budgets' => is_array($store['budgets'] ?? null) ? $store['budgets'] : [],
            'profiles' => is_array($store['profiles'] ?? null) ? $store['profiles'] : [],
            'activities' => is_array($store['activities'] ?? null) ? $store['activities'] : [],
            'applications' => is_array($store['applications'] ?? null) ? $store['applications'] : [],
            'sponsors' => is_array($store['sponsors'] ?? null) ? $store['sponsors'] : [],
        ];
    }

    private function saveStore(Institution $institution, array $store): void
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $settings[self::SETTINGS_KEY] = $store;
        $institution->settings = $settings;
        $institution->save();
    }

    private function defaultLogistics(): array
    {
        return [
            'sono' => false,
            'micros_count' => 0,
            'projector' => false,
            'podium' => false,
            'tables_count' => 0,
            'chairs_count' => 0,
            'banners' => false,
            'coffee_break' => false,
            'notes' => '',
        ];
    }

    private function makeQrDataUri(string $url, int $size = 130): string
    {
        if (class_exists(QrCode::class)) {
            try {
                $svg = QrCode::format('svg')->size($size)->margin(0)->generate($url);

                return 'data:image/svg+xml;base64,'.base64_encode($svg);
            } catch (\Throwable) {
                // Fallback below
            }
        }

        return 'https://api.qrserver.com/v1/create-qr-code/?size='.$size.'x'.$size.'&data='.urlencode($url);
    }

    private function publicImageToBase64(?string $url): ?string
    {
        if (! $url) {
            return null;
        }
        $clean = ltrim(str_replace('/storage/', '', $url), '/');
        if (Storage::disk('public')->exists($clean)) {
            $raw = Storage::disk('public')->get($clean);
            $ext = strtolower(pathinfo($clean, PATHINFO_EXTENSION) ?: 'png');
            $mime = match ($ext) {
                'jpg', 'jpeg' => 'image/jpeg',
                'webp' => 'image/webp',
                'svg' => 'image/svg+xml',
                default => 'image/png',
            };

            return 'data:'.$mime.';base64,'.base64_encode($raw);
        }

        return null;
    }

    private function localAssetToBase64(string $relativePath): ?string
    {
        $full = public_path(ltrim($relativePath, '/'));
        if (! file_exists($full)) {
            return null;
        }
        $ext = strtolower(pathinfo($full, PATHINFO_EXTENSION) ?: 'png');
        $mime = $ext === 'jpg' || $ext === 'jpeg' ? 'image/jpeg' : ($ext === 'svg' ? 'image/svg+xml' : 'image/png');

        return 'data:'.$mime.';base64,'.base64_encode((string) file_get_contents($full));
    }

    private function notifyCommunicationAgents(array $activity, string $clubName): void
    {
        try {
            $recipients = User::whereHas('roles', function ($q) {
                $q->whereIn('name', [
                    'communication-clubs', 'super-admin', 'super_admin',
                    'admin', 'institution-admin', 'director',
                ]);
            })->get();

            if ($recipients->isNotEmpty()) {
                Notification::send($recipients, new NewClubActivityAdminNotification(
                    activityId: (string) $activity['id'],
                    clubName: $clubName,
                    title: (string) $activity['title'],
                    estimatedBudget: (float) ($activity['estimated_budget_dh'] ?? 0),
                    eventDate: (string) ($activity['event_date'] ?? now()->format('Y-m-d')),
                ));
            }
        } catch (\Throwable) {
            // Never block activity creation if notification fails
        }
    }

    private function detectConflicts(array $activities): array
    {
        $active = array_values(array_filter(
            $activities,
            fn ($a) => ($a['status'] ?? '') !== 'rejected' && ! empty($a['event_date'])
        ));

        $conflicts = [];
        $count = count($active);

        for ($i = 0; $i < $count; $i++) {
            for ($j = $i + 1; $j < $count; $j++) {
                $a = $active[$i];
                $b = $active[$j];
                if (($a['event_date'] ?? '') === ($b['event_date'] ?? '')) {
                    $sameLoc = mb_strtolower(trim((string) ($a['location'] ?? ''))) === mb_strtolower(trim((string) ($b['location'] ?? '')))
                        && trim((string) ($a['location'] ?? '')) !== '';
                    $conflicts[] = [
                        'id' => 'cnf-'.$a['id'].'-'.$b['id'],
                        'severity' => $sameLoc ? 'high' : 'medium',
                        'type' => $sameLoc ? 'same_room' : 'same_day',
                        'date' => $a['event_date'],
                        'location' => $sameLoc ? $a['location'] : ($a['location'].' / '.$b['location']),
                        'activity_ids' => [$a['id'], $b['id']],
                        'message' => $sameLoc
                            ? "Conflit salle ({$a['location']}) le {$a['event_date']} entre « {$a['title']} » et « {$b['title']} »."
                            : "Chevauchement même jour ({$a['event_date']}) entre « {$a['title']} » ({$a['club_name']}) et « {$b['title']} » ({$b['club_name']}).",
                    ];
                }
            }
        }

        // Check exam calendar conflicts if exams table exists
        try {
            if (Schema::hasTable('exams') && Schema::hasColumn('exams', 'exam_date')) {
                $dates = array_values(array_unique(array_filter(array_column($active, 'event_date'))));
                if (! empty($dates)) {
                    $examDates = DB::table('exams')
                        ->whereIn(DB::raw('DATE(exam_date)'), $dates)
                        ->pluck(DB::raw('DATE(exam_date)'))
                        ->unique()
                        ->all();

                    foreach ($active as $a) {
                        if (in_array($a['event_date'], $examDates, true)) {
                            $conflicts[] = [
                                'id' => 'cnf-exam-'.$a['id'],
                                'severity' => 'high',
                                'type' => 'exam_period',
                                'date' => $a['event_date'],
                                'location' => $a['location'] ?? '',
                                'activity_ids' => [$a['id']],
                                'message' => "Alerte Examens : « {$a['title']} » tombe le {$a['event_date']} pendant une journée d'examens planifiés.",
                            ];
                        }
                    }
                }
            }
        } catch (\Throwable) {
            // Non-blocking
        }

        return $conflicts;
    }

    private function buildOverviewData(Institution $institution): array
    {
        $store = $this->getStore($institution);
        $budgetsMap = $store['budgets'];
        $profilesMap = $store['profiles'];
        $activities = array_values($store['activities']);
        $needsSave = false;

        // Ensure every activity has a checkin_token
        foreach ($activities as $idx => $act) {
            if (empty($act['checkin_token'])) {
                $activities[$idx]['checkin_token'] = 'evt-'.bin2hex(random_bytes(8));
                $needsSave = true;
            }
        }
        if ($needsSave) {
            $store['activities'] = $activities;
            $this->saveStore($institution, $store);
        }

        $clubs = Club::withCount(['members', 'events'])->orderBy('name')->get();
        $clubsById = $clubs->keyBy('id');
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: config('app.url') ?: 'https://erp.irsale.fr'), '/');

        // Enrich activities
        $enrichedActivities = array_map(function (array $act) use ($clubsById, $profilesMap, $frontendUrl) {
            $clubId = (int) ($act['club_id'] ?? 0);
            $club = $clubsById->get($clubId);
            $prof = is_array($profilesMap[(string) $clubId] ?? null) ? $profilesMap[(string) $clubId] : [];
            $expenses = is_array($act['expenses'] ?? null) ? $act['expenses'] : [];
            $totalSpent = array_reduce($expenses, fn (float $sum, $e) => $sum + (float) ($e['amount_dh'] ?? 0), 0.0);
            $photos = is_array($act['photos'] ?? null) ? $act['photos'] : [];
            $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
            $feedbacks = is_array($act['feedbacks'] ?? null) ? $act['feedbacks'] : [];
            $avgRating = count($feedbacks) > 0
                ? round(array_reduce($feedbacks, fn (float $s, $f) => $s + (float) ($f['rating'] ?? 0), 0.0) / count($feedbacks), 1)
                : 0.0;
            $logistics = array_merge($this->defaultLogistics(), is_array($act['logistics'] ?? null) ? $act['logistics'] : []);
            $externalGuests = is_array($act['external_guests'] ?? null) ? $act['external_guests'] : [];
            $token = (string) ($act['checkin_token'] ?? '');

            return array_merge($act, [
                'club_name' => $club?->name ?? ($act['club_name'] ?? 'Club ENCG'),
                'club_category' => $prof['genre'] ?? ($club?->category ?? 'Associatif'),
                'club_logo_url' => $prof['logo_url'] ?? ($club?->logo_url ?? null),
                'club_slogan' => $prof['slogan'] ?? '',
                'start_time' => $act['start_time'] ?? '14:00',
                'end_time' => $act['end_time'] ?? '18:00',
                'logistics' => $logistics,
                'external_guests' => $externalGuests,
                'poster_url' => $act['poster_url'] ?? null,
                'poster_status' => $act['poster_status'] ?? (! empty($act['poster_url']) ? 'pending_review' : 'none'),
                'poster_feedback' => $act['poster_feedback'] ?? '',
                'checkin_token' => $token,
                'checkin_url' => $token ? $frontendUrl.'/evenement/presence/'.$token : null,
                'attendees' => $attendees,
                'checked_in_count' => count($attendees),
                'feedbacks' => $feedbacks,
                'feedback_count' => count($feedbacks),
                'avg_rating' => $avgRating,
                'expenses' => $expenses,
                'total_spent_dh' => round($totalSpent, 2),
                'photos' => $photos,
                'photos_count' => count($photos),
            ]);
        }, $activities);

        usort($enrichedActivities, fn ($a, $b) => strcmp((string) ($b['event_date'] ?? ''), (string) ($a['event_date'] ?? '')));

        $conflicts = $this->detectConflicts($enrichedActivities);

        // Compute per-club metrics, identity, budget consumption, and activity score
        $clubStats = $clubs->map(function (Club $club) use ($budgetsMap, $profilesMap, $enrichedActivities) {
            $b = is_array($budgetsMap[(string) $club->id] ?? null) ? $budgetsMap[(string) $club->id] : [];
            $p = is_array($profilesMap[(string) $club->id] ?? null) ? $profilesMap[(string) $club->id] : [];
            $allocated = (float) ($b['allocated_budget_dh'] ?? 15000);
            $sponsoring = (float) ($b['sponsoring_dh'] ?? 0);
            $totalBudget = $allocated + $sponsoring;

            $clubActs = array_values(array_filter(
                $enrichedActivities,
                fn ($a) => (int) ($a['club_id'] ?? 0) === (int) $club->id
            ));

            $approvedOrDone = array_values(array_filter(
                $clubActs,
                fn ($a) => in_array($a['status'] ?? '', ['approved', 'completed'], true)
            ));
            $completedActs = array_values(array_filter(
                $clubActs,
                fn ($a) => ($a['status'] ?? '') === 'completed'
            ));
            $pendingActs = array_values(array_filter(
                $clubActs,
                fn ($a) => ($a['status'] ?? '') === 'pending'
            ));

            $totalParticipants = 0;
            $totalSpeakers = 0;
            $totalPhotos = 0;
            $totalSpent = 0.0;
            $ratingSum = 0.0;
            $ratingCount = 0;

            foreach ($clubActs as $a) {
                if (in_array($a['status'] ?? '', ['approved', 'completed'], true)) {
                    $totalParticipants += (int) ($a['participants_count'] ?? 0) + (int) ($a['external_guests_count'] ?? 0);
                    $speakers = is_array($a['speakers'] ?? null) ? $a['speakers'] : [];
                    $totalSpeakers += count($speakers);
                    $totalPhotos += (int) ($a['photos_count'] ?? 0);
                    $totalSpent += (float) ($a['total_spent_dh'] ?? 0);
                    foreach (is_array($a['feedbacks'] ?? null) ? $a['feedbacks'] : [] as $fb) {
                        $ratingSum += (float) ($fb['rating'] ?? 0);
                        $ratingCount++;
                    }
                }
            }

            $avgRating = $ratingCount > 0 ? round($ratingSum / $ratingCount, 1) : 0.0;

            $score = (int) round(
                count($completedActs) * 30
                + (count($approvedOrDone) - count($completedActs)) * 15
                + ($totalParticipants / 10)
                + ($totalSpeakers * 6)
                + ($totalPhotos * 2)
                + (($club->members_count ?? 0) / 5)
                + ($avgRating * 4)
            );

            $remaining = max(0, $totalBudget - $totalSpent);
            $burnPct = $totalBudget > 0 ? round(($totalSpent / $totalBudget) * 100, 1) : 0;

            return [
                'id' => $club->id,
                'name' => $club->name,
                'category' => $p['genre'] ?? ($club->category ?? 'Entrepreneuriat & Management'),
                'slogan' => $p['slogan'] ?? '',
                'description' => $p['description'] ?? ($club->description ?? ''),
                'logo_url' => $p['logo_url'] ?? ($club->logo_url ?? null),
                'accent_color' => $p['accent_color'] ?? '#0c2340',
                'founded_year' => $p['founded_year'] ?? '',
                'president_name' => $p['president_name'] ?? ($club->president_name ?? 'Bureau Exécutif'),
                'president_email' => $p['president_email'] ?? '',
                'president_phone' => $p['president_phone'] ?? '',
                'instagram_url' => $p['instagram_url'] ?? '',
                'linkedin_url' => $p['linkedin_url'] ?? '',
                'is_active' => (bool) ($p['is_active'] ?? $club->is_active ?? true),
                'members_count' => (int) ($club->members_count ?? 0),
                'allocated_budget_dh' => $allocated,
                'sponsoring_dh' => $sponsoring,
                'total_budget_dh' => $totalBudget,
                'total_spent_dh' => round($totalSpent, 2),
                'remaining_budget_dh' => round($remaining, 2),
                'budget_usage_pct' => $burnPct,
                'budget_notes' => $b['notes'] ?? '',
                'activities_total' => count($clubActs),
                'activities_completed' => count($completedActs),
                'activities_pending' => count($pendingActs),
                'total_participants' => $totalParticipants,
                'total_speakers' => $totalSpeakers,
                'total_photos' => $totalPhotos,
                'avg_rating' => $avgRating,
                'feedback_count' => $ratingCount,
                'activity_score' => $score,
            ];
        })->sortByDesc('activity_score')->values();

        $rankedClubs = $clubStats->map(fn ($row, $idx) => array_merge($row, ['rank' => $idx + 1]))->all();

        $kpiTotalBudget = array_reduce($rankedClubs, fn (float $s, $c) => $s + $c['total_budget_dh'], 0.0);
        $kpiTotalSpent = array_reduce($rankedClubs, fn (float $s, $c) => $s + $c['total_spent_dh'], 0.0);
        $kpiTotalParticipants = array_reduce($rankedClubs, fn (int $s, $c) => $s + $c['total_participants'], 0);
        $kpiPending = count(array_filter($enrichedActivities, fn ($a) => ($a['status'] ?? '') === 'pending'));
        $kpiCompleted = count(array_filter($enrichedActivities, fn ($a) => ($a['status'] ?? '') === 'completed'));
        $kpiPostersPending = count(array_filter($enrichedActivities, fn ($a) => ($a['poster_status'] ?? '') === 'pending_review'));

        $applications = array_values($store['applications']);
        $sponsors = array_values($store['sponsors']);
        $kpiPendingApps = count(array_filter($applications, fn ($a) => ($a['status'] ?? 'pending') === 'pending'));

        return [
            'kpis' => [
                'active_clubs' => count(array_filter($rankedClubs, fn ($c) => $c['is_active'])),
                'total_clubs' => count($rankedClubs),
                'total_activities' => count($enrichedActivities),
                'pending_requests' => $kpiPending,
                'completed_activities' => $kpiCompleted,
                'total_participants' => $kpiTotalParticipants,
                'total_budget_dh' => round($kpiTotalBudget, 2),
                'total_spent_dh' => round($kpiTotalSpent, 2),
                'remaining_budget_dh' => round(max(0, $kpiTotalBudget - $kpiTotalSpent), 2),
                'conflicts_count' => count($conflicts),
                'posters_pending_count' => $kpiPostersPending,
                'pending_applications_count' => $kpiPendingApps,
                'sponsors_count' => count($sponsors),
            ],
            'clubs' => $rankedClubs,
            'activities' => $enrichedActivities,
            'conflicts' => $conflicts,
            'applications' => $applications,
            'sponsors' => $sponsors,
        ];
    }

    /**
     * Full overview for the Agent Communication & Vie Associative Hub.
     */
    public function overview(Request $request): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();

        return response()->json([
            'success' => true,
            'data' => $this->buildOverviewData($institution),
        ]);
    }

    /**
     * Create a new club with full identity (name, genre, slogan, description, bureau).
     */
    public function storeClub(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:160',
            'genre' => 'required|string|max:100',
            'slogan' => 'nullable|string|max:200',
            'description' => 'nullable|string|max:2000',
            'president_name' => 'nullable|string|max:140',
            'president_email' => 'nullable|email|max:140',
            'president_phone' => 'nullable|string|max:40',
            'instagram_url' => 'nullable|string|max:255',
            'linkedin_url' => 'nullable|string|max:255',
            'founded_year' => 'nullable|string|max:10',
            'accent_color' => 'nullable|string|max:20',
            'allocated_budget_dh' => 'nullable|numeric|min:0|max:5000000',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $attrs = [
            'institution_id' => $institution->id,
            'name' => trim($validated['name']),
            'description' => trim((string) ($validated['description'] ?? '')),
        ];
        if (Schema::hasColumn('clubs', 'category')) {
            $attrs['category'] = trim($validated['genre']);
        }
        if (Schema::hasColumn('clubs', 'president_name') && ! empty($validated['president_name'])) {
            $attrs['president_name'] = trim($validated['president_name']);
        }
        if (Schema::hasColumn('clubs', 'is_active')) {
            $attrs['is_active'] = true;
        }

        $club = Club::create($attrs);

        $store = $this->getStore($institution);
        $store['profiles'][(string) $club->id] = [
            'genre' => trim($validated['genre']),
            'slogan' => trim((string) ($validated['slogan'] ?? '')),
            'description' => trim((string) ($validated['description'] ?? '')),
            'president_name' => trim((string) ($validated['president_name'] ?? 'Bureau Exécutif')),
            'president_email' => trim((string) ($validated['president_email'] ?? '')),
            'president_phone' => trim((string) ($validated['president_phone'] ?? '')),
            'instagram_url' => trim((string) ($validated['instagram_url'] ?? '')),
            'linkedin_url' => trim((string) ($validated['linkedin_url'] ?? '')),
            'founded_year' => trim((string) ($validated['founded_year'] ?? date('Y'))),
            'accent_color' => trim((string) ($validated['accent_color'] ?? '#0c2340')),
            'is_active' => true,
            'updated_at' => now()->toIso8601String(),
        ];
        if (isset($validated['allocated_budget_dh'])) {
            $store['budgets'][(string) $club->id] = [
                'allocated_budget_dh' => round((float) $validated['allocated_budget_dh'], 2),
                'sponsoring_dh' => 0,
                'notes' => '',
                'updated_at' => now()->toIso8601String(),
            ];
        }
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Club créé avec succès.',
            'data' => ['id' => $club->id, 'name' => $club->name],
        ], 201);
    }

    /**
     * Update a club's identity/branding space (name, genre, slogan, description, bureau, socials).
     */
    public function updateClubProfile(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:160',
            'genre' => 'sometimes|string|max:100',
            'slogan' => 'nullable|string|max:200',
            'description' => 'nullable|string|max:2000',
            'president_name' => 'nullable|string|max:140',
            'president_email' => 'nullable|string|max:140',
            'president_phone' => 'nullable|string|max:40',
            'instagram_url' => 'nullable|string|max:255',
            'linkedin_url' => 'nullable|string|max:255',
            'founded_year' => 'nullable|string|max:10',
            'accent_color' => 'nullable|string|max:20',
            'is_active' => 'sometimes|boolean',
        ]);

        $club = Club::findOrFail($clubId);
        if (! empty($validated['name'])) {
            $club->name = trim($validated['name']);
        }
        if (array_key_exists('description', $validated)) {
            $club->description = trim((string) ($validated['description'] ?? ''));
        }
        if (Schema::hasColumn('clubs', 'category') && ! empty($validated['genre'])) {
            $club->category = trim($validated['genre']);
        }
        if (Schema::hasColumn('clubs', 'president_name') && array_key_exists('president_name', $validated)) {
            $club->president_name = trim((string) ($validated['president_name'] ?? ''));
        }
        if (Schema::hasColumn('clubs', 'is_active') && array_key_exists('is_active', $validated)) {
            $club->is_active = (bool) $validated['is_active'];
        }
        $club->save();

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $store['profiles'][(string) $clubId] = array_merge($existing, $validated, [
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Identité du club mise à jour.',
            'data' => $store['profiles'][(string) $clubId],
        ]);
    }

    /**
     * Upload a club's official logo image.
     */
    public function uploadClubLogo(Request $request, int $clubId): JsonResponse
    {
        $request->validate([
            'logo' => 'required|image|mimes:jpeg,jpg,png,webp|max:3072',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $file = $request->file('logo');
        $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
        $path = "clubs/logos/{$clubId}/".Str::uuid().'.'.$ext;
        Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));
        $url = '/storage/'.$path;

        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        if (! empty($existing['logo_path'])) {
            Storage::disk('public')->delete($existing['logo_path']);
        }
        $store['profiles'][(string) $clubId] = array_merge($existing, [
            'logo_path' => $path,
            'logo_url' => $url,
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        if (Schema::hasColumn('clubs', 'logo_url')) {
            $club->logo_url = $url;
            $club->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Logo du club enregistré.',
            'data' => ['logo_url' => $url],
        ], 201);
    }

    /**
     * Create a new club activity / event request.
     */
    public function storeActivity(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'club_id' => 'required|integer|exists:clubs,id',
            'title' => 'required|string|max:200',
            'type' => 'required|string|max:60',
            'event_date' => 'required|date',
            'start_time' => 'nullable|string|max:10',
            'end_time' => 'nullable|string|max:10',
            'location' => 'required|string|max:160',
            'description' => 'nullable|string|max:2000',
            'estimated_budget_dh' => 'nullable|numeric|min:0|max:2000000',
            'expected_participants' => 'nullable|integer|min:0|max:10000',
            'participants_count' => 'nullable|integer|min:0|max:10000',
            'external_guests_count' => 'nullable|integer|min:0|max:5000',
            'speakers' => 'nullable|array|max:30',
            'speakers.*.name' => 'required_with:speakers|string|max:120',
            'speakers.*.role' => 'nullable|string|max:140',
            'speakers.*.organization' => 'nullable|string|max:140',
            'sponsors' => 'nullable|string|max:500',
            'logistics' => 'nullable|array',
            'external_guests' => 'nullable|array|max:100',
            'external_guests.*.full_name' => 'required_with:external_guests|string|max:120',
            'external_guests.*.cin' => 'nullable|string|max:30',
            'external_guests.*.organization' => 'nullable|string|max:140',
            'external_guests.*.vehicle_plate' => 'nullable|string|max:40',
            'status' => 'sometimes|in:pending,approved,completed,rejected',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $club = Club::findOrFail($validated['club_id']);
        $store = $this->getStore($institution);

        $isManager = $request->user()?->hasAnyRole([
            'communication-clubs', 'super-admin', 'super_admin', 'admin', 'institution-admin', 'director',
        ]) ?? false;

        $activity = [
            'id' => 'act-'.bin2hex(random_bytes(6)),
            'checkin_token' => 'evt-'.bin2hex(random_bytes(8)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'title' => trim($validated['title']),
            'type' => trim($validated['type']),
            'event_date' => $validated['event_date'],
            'start_time' => trim((string) ($validated['start_time'] ?? '14:00')),
            'end_time' => trim((string) ($validated['end_time'] ?? '18:00')),
            'location' => trim($validated['location']),
            'description' => trim((string) ($validated['description'] ?? '')),
            'estimated_budget_dh' => (float) ($validated['estimated_budget_dh'] ?? 0),
            'expected_participants' => (int) ($validated['expected_participants'] ?? 0),
            'participants_count' => (int) ($validated['participants_count'] ?? 0),
            'external_guests_count' => (int) ($validated['external_guests_count'] ?? 0),
            'speakers' => array_values($validated['speakers'] ?? []),
            'sponsors' => trim((string) ($validated['sponsors'] ?? '')),
            'logistics' => array_merge($this->defaultLogistics(), is_array($validated['logistics'] ?? null) ? $validated['logistics'] : []),
            'external_guests' => array_values($validated['external_guests'] ?? []),
            'poster_url' => null,
            'poster_status' => 'none',
            'poster_feedback' => '',
            'attendees' => [],
            'status' => $isManager ? ($validated['status'] ?? 'approved') : 'pending',
            'admin_note' => '',
            'expenses' => [],
            'photos' => [],
            'submitted_by' => $request->user()?->name ?? 'Club ENCG',
            'created_at' => now()->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];

        array_unshift($store['activities'], $activity);
        $this->saveStore($institution, $store);

        if ($activity['status'] === 'pending') {
            $this->notifyCommunicationAgents($activity, $club->name);
        }

        return response()->json([
            'success' => true,
            'message' => $activity['status'] === 'pending'
                ? 'Demande d’activité transmise à l’Agent Communication pour validation.'
                : 'Activité enregistrée avec succès.',
            'data' => $activity,
        ], 201);
    }

    /**
     * Update an activity: approve/reject/complete, logistics, security guests, speakers, sponsors.
     */
    public function updateActivity(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'sometimes|in:pending,approved,completed,rejected',
            'participants_count' => 'sometimes|integer|min:0|max:10000',
            'external_guests_count' => 'sometimes|integer|min:0|max:5000',
            'estimated_budget_dh' => 'sometimes|numeric|min:0|max:2000000',
            'speakers' => 'sometimes|array|max:30',
            'speakers.*.name' => 'required_with:speakers|string|max:120',
            'speakers.*.role' => 'nullable|string|max:140',
            'speakers.*.organization' => 'nullable|string|max:140',
            'sponsors' => 'sometimes|nullable|string|max:500',
            'admin_note' => 'sometimes|nullable|string|max:1000',
            'location' => 'sometimes|string|max:160',
            'event_date' => 'sometimes|date',
            'start_time' => 'sometimes|string|max:10',
            'end_time' => 'sometimes|string|max:10',
            'logistics' => 'sometimes|array',
            'external_guests' => 'sometimes|array|max:100',
            'external_guests.*.full_name' => 'required_with:external_guests|string|max:120',
            'external_guests.*.cin' => 'nullable|string|max:30',
            'external_guests.*.organization' => 'nullable|string|max:140',
            'external_guests.*.vehicle_plate' => 'nullable|string|max:40',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                foreach ($validated as $k => $v) {
                    if ($k === 'logistics' && is_array($v)) {
                        $act['logistics'] = array_merge($this->defaultLogistics(), is_array($act['logistics'] ?? null) ? $act['logistics'] : [], $v);
                    } else {
                        $act[$k] = $v;
                    }
                }
                $act['updated_at'] = now()->toIso8601String();
                $updated = $act;
                break;
            }
        }
        unset($act);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Activité mise à jour.',
            'data' => $updated,
        ]);
    }

    /**
     * Upload an event poster for graphic charter validation.
     */
    public function uploadPoster(Request $request, string $activityId): JsonResponse
    {
        $request->validate([
            'poster' => 'required|image|mimes:jpeg,jpg,png,webp|max:6144',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $file = $request->file('poster');
                $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
                $path = "clubs/posters/{$activityId}/".Str::uuid().'.'.$ext;
                Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));

                if (! empty($act['poster_path'])) {
                    Storage::disk('public')->delete($act['poster_path']);
                }

                $act['poster_path'] = $path;
                $act['poster_url'] = '/storage/'.$path;
                $act['poster_status'] = 'pending_review';
                $act['poster_feedback'] = '';
                $act['updated_at'] = now()->toIso8601String();
                $updated = $act;
                break;
            }
        }
        unset($act);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Affiche soumise pour validation de la charte graphique.',
            'data' => [
                'poster_url' => $updated['poster_url'],
                'poster_status' => $updated['poster_status'],
            ],
        ], 201);
    }

    /**
     * Agent Communication approves or requests edits on an event poster.
     */
    public function reviewPoster(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'poster_status' => 'required|in:approved,changes_requested',
            'poster_feedback' => 'nullable|string|max:600',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $act['poster_status'] = $validated['poster_status'];
                $act['poster_feedback'] = trim((string) ($validated['poster_feedback'] ?? ''));
                $act['poster_reviewed_by'] = $request->user()?->name ?? 'Agent Communication';
                $act['poster_reviewed_at'] = now()->toIso8601String();
                $act['updated_at'] = now()->toIso8601String();
                $updated = $act;
                break;
            }
        }
        unset($act);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => $validated['poster_status'] === 'approved'
                ? 'Affiche validée conforme à la charte ENCG Fès.'
                : 'Demande de correction envoyée au club.',
            'data' => [
                'poster_status' => $updated['poster_status'],
                'poster_feedback' => $updated['poster_feedback'],
            ],
        ]);
    }

    /**
     * Add an itemized expense to a club activity.
     */
    public function addExpense(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'category' => 'required|string|max:80',
            'label' => 'required|string|max:200',
            'amount_dh' => 'required|numeric|min:0.01|max:2000000',
            'receipt_ref' => 'nullable|string|max:100',
            'expense_date' => 'nullable|date',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $expense = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $expense = [
                    'id' => 'exp-'.bin2hex(random_bytes(5)),
                    'category' => trim($validated['category']),
                    'label' => trim($validated['label']),
                    'amount_dh' => round((float) $validated['amount_dh'], 2),
                    'receipt_ref' => trim((string) ($validated['receipt_ref'] ?? '')),
                    'expense_date' => $validated['expense_date'] ?? now()->format('Y-m-d'),
                    'recorded_by' => $request->user()?->name ?? 'Agent Communication',
                ];
                $act['expenses'] = is_array($act['expenses'] ?? null) ? $act['expenses'] : [];
                $act['expenses'][] = $expense;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        if (! $expense) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'data' => $expense], 201);
    }

    public function deleteExpense(Request $request, string $activityId, string $expenseId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $act['expenses'] = array_values(array_filter(
                    is_array($act['expenses'] ?? null) ? $act['expenses'] : [],
                    fn ($e) => (string) ($e['id'] ?? '') !== $expenseId
                ));
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    /**
     * Upload an event photo to public storage for communication & archive gallery.
     */
    public function uploadPhoto(Request $request, string $activityId): JsonResponse
    {
        $request->validate([
            'photo' => 'required|image|mimes:jpeg,jpg,png,webp|max:5120',
            'caption' => 'nullable|string|max:160',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $photoItem = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $file = $request->file('photo');
                $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
                $path = "clubs/events/{$activityId}/".Str::uuid().'.'.$ext;
                Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));

                $photoItem = [
                    'id' => 'ph-'.bin2hex(random_bytes(5)),
                    'path' => $path,
                    'url' => '/storage/'.$path,
                    'caption' => trim((string) ($request->input('caption') ?? '')),
                    'uploaded_at' => now()->toIso8601String(),
                ];
                $act['photos'] = is_array($act['photos'] ?? null) ? $act['photos'] : [];
                $act['photos'][] = $photoItem;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        if (! $photoItem) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'data' => $photoItem], 201);
    }

    public function deletePhoto(Request $request, string $activityId, string $photoId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $remaining = [];
                foreach (is_array($act['photos'] ?? null) ? $act['photos'] : [] as $ph) {
                    if ((string) ($ph['id'] ?? '') === $photoId) {
                        if (! empty($ph['path'])) {
                            Storage::disk('public')->delete($ph['path']);
                        }
                        continue;
                    }
                    $remaining[] = $ph;
                }
                $act['photos'] = $remaining;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    /**
     * Update a club's annual allocated budget & sponsoring.
     */
    public function updateClubBudget(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'allocated_budget_dh' => 'required|numeric|min:0|max:5000000',
            'sponsoring_dh' => 'nullable|numeric|min:0|max:5000000',
            'notes' => 'nullable|string|max:500',
        ]);

        Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $store['budgets'][(string) $clubId] = [
            'allocated_budget_dh' => round((float) $validated['allocated_budget_dh'], 2),
            'sponsoring_dh' => round((float) ($validated['sponsoring_dh'] ?? 0), 2),
            'notes' => trim((string) ($validated['notes'] ?? '')),
            'updated_at' => now()->toIso8601String(),
        ];

        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Budget du club mis à jour.',
            'data' => $store['budgets'][(string) $clubId],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // PUBLIC QR CHECK-IN (Zero-Login Attendance at the Amphitheater Door)
    // ──────────────────────────────────────────────────────────────────────────

    private function findActivityByToken(string $token): ?array
    {
        foreach (Institution::all() as $institution) {
            $store = $this->getStore($institution);
            foreach ($store['activities'] as $idx => $act) {
                if ((string) ($act['checkin_token'] ?? '') === $token) {
                    return [$institution, $store, $idx, $act];
                }
            }
        }

        return null;
    }

    public function publicEventInfo(string $token): JsonResponse
    {
        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable ou lien expiré.'], 404);
        }

        [$institution, $store, , $act] = $found;
        $club = Club::find((int) ($act['club_id'] ?? 0));
        $prof = is_array($store['profiles'][(string) ($act['club_id'] ?? 0)] ?? null)
            ? $store['profiles'][(string) ($act['club_id'] ?? 0)]
            : [];

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $act['id'],
                'title' => $act['title'],
                'type' => $act['type'] ?? 'conference',
                'event_date' => $act['event_date'],
                'start_time' => $act['start_time'] ?? '14:00',
                'end_time' => $act['end_time'] ?? '18:00',
                'location' => $act['location'],
                'status' => $act['status'],
                'club_name' => $club?->name ?? ($act['club_name'] ?? 'Club ENCG Fès'),
                'club_slogan' => $prof['slogan'] ?? '',
                'club_logo_url' => $prof['logo_url'] ?? ($club?->logo_url ?? null),
                'checked_in_count' => count(is_array($act['attendees'] ?? null) ? $act['attendees'] : []),
                'is_open' => in_array($act['status'] ?? '', ['approved', 'completed'], true),
            ],
        ]);
    }

    public function publicEventCheckin(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne_or_cin' => 'required|string|max:40',
            'email' => 'nullable|email|max:140',
            'filiere_or_org' => 'nullable|string|max:140',
            'attendee_type' => 'required|in:student,external',
        ]);

        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable.'], 404);
        }

        [$institution, $store, $idx, $act] = $found;
        if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
            return response()->json(['success' => false, 'message' => 'Le pointage n’est pas encore ouvert pour cet événement.'], 422);
        }

        $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
        $normId = strtoupper(preg_replace('/\s+/', '', trim($validated['cne_or_cin'])));

        foreach ($attendees as $existing) {
            if (strtoupper(preg_replace('/\s+/', '', (string) ($existing['cne_or_cin'] ?? ''))) === $normId) {
                return response()->json([
                    'success' => true,
                    'already_checked_in' => true,
                    'message' => 'Votre présence est déjà enregistrée.',
                    'data' => $existing,
                ]);
            }
        }

        $ref = 'ATT-'.strtoupper(substr(md5($token.$normId.microtime(true)), 0, 8));
        $entry = [
            'ref' => $ref,
            'full_name' => trim($validated['full_name']),
            'cne_or_cin' => $normId,
            'email' => trim((string) ($validated['email'] ?? '')),
            'filiere_or_org' => trim((string) ($validated['filiere_or_org'] ?? 'ENCG Fès')),
            'attendee_type' => $validated['attendee_type'],
            'checked_in_at' => now()->toIso8601String(),
        ];

        $attendees[] = $entry;
        $act['attendees'] = $attendees;

        // Auto-sync real attendance counts (keep max of manual vs scanned so we never lose data)
        $studentCount = count(array_filter($attendees, fn ($x) => ($x['attendee_type'] ?? 'student') === 'student'));
        $extCount = count(array_filter($attendees, fn ($x) => ($x['attendee_type'] ?? '') === 'external'));
        $act['participants_count'] = max((int) ($act['participants_count'] ?? 0), $studentCount);
        $act['external_guests_count'] = max((int) ($act['external_guests_count'] ?? 0), $extCount);
        $act['updated_at'] = now()->toIso8601String();

        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'already_checked_in' => false,
            'message' => 'Présence enregistrée avec succès ! Votre attestation est prête.',
            'data' => $entry,
        ], 201);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // OFFICIAL PDF EXPORTS (Authorization, Certificates, Annual Report)
    // ──────────────────────────────────────────────────────────────────────────

    public function downloadAuthorizationPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $ref = 'AUTH-CLUB-'.date('Y').'-'.strtoupper(substr(md5($activityId), 0, 6));
        $verifyUrl = $activity['checkin_url'] ?: (config('app.frontend_url') ?: 'https://erp.irsale.fr');

        $pdf = Pdf::loadView('pdf.club_event_authorization', [
            'activity' => $activity,
            'club' => $club,
            'ref' => $ref,
            'dateIssued' => now()->format('d/m/Y'),
            'qrBase64' => $this->makeQrDataUri($verifyUrl, 110),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
            'ministryLogoBase64' => $this->localAssetToBase64('images/royaume-maroc-mesrsi.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Autorisation_Evenement_'.Str::slug($activity['title']).'.pdf');
    }

    public function downloadCertificatePdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $type = $request->query('type', 'participant') === 'speaker' ? 'speaker' : 'participant';
        $recipientName = trim((string) $request->query('name', 'Participant ENCG Fès'));
        $recipientRole = trim((string) $request->query('role', $type === 'speaker' ? 'Intervenant(e) Invité(e)' : 'Étudiant(e) Participant(e)'));
        $recipientOrg = trim((string) $request->query('org', 'ENCG Fès — USMBA'));
        $certRef = 'CERT-'.strtoupper(substr(md5($activityId.$recipientName.$type), 0, 8));

        return $this->renderCertificatePdf($activity, $club, $type, $recipientName, $recipientRole, $recipientOrg, $certRef);
    }

    public function publicCertificatePdf(Request $request, string $token)
    {
        $found = $this->findActivityByToken($token);
        abort_if(! $found, 404, 'Événement introuvable.');

        [$institution, $store, , $act] = $found;
        $ref = trim((string) $request->query('ref', ''));
        $attendee = collect($act['attendees'] ?? [])->firstWhere('ref', $ref);
        abort_if(! $attendee, 404, 'Présence introuvable pour cette référence.');

        $clubModel = Club::find((int) ($act['club_id'] ?? 0));
        $prof = is_array($store['profiles'][(string) ($act['club_id'] ?? 0)] ?? null)
            ? $store['profiles'][(string) ($act['club_id'] ?? 0)]
            : [];
        $club = [
            'name' => $clubModel?->name ?? ($act['club_name'] ?? 'Club ENCG Fès'),
            'slogan' => $prof['slogan'] ?? '',
            'logo_url' => $prof['logo_url'] ?? ($clubModel?->logo_url ?? null),
            'president_name' => $prof['president_name'] ?? ($clubModel?->president_name ?? 'Président du Club'),
        ];

        return $this->renderCertificatePdf(
            $act,
            $club,
            'participant',
            (string) $attendee['full_name'],
            ($attendee['attendee_type'] ?? 'student') === 'student' ? 'Étudiant(e) Participant(e)' : 'Invité(e) Participant(e)',
            (string) ($attendee['filiere_or_org'] ?? 'ENCG Fès'),
            $ref
        );
    }

    private function renderCertificatePdf(
        array $activity,
        ?array $club,
        string $type,
        string $recipientName,
        string $recipientRole,
        string $recipientOrg,
        string $certRef
    ) {
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
        $verifyUrl = $frontendUrl.'/evenement/presence/'.($activity['checkin_token'] ?? '');

        $pdf = Pdf::loadView('pdf.club_event_certificate', [
            'activity' => $activity,
            'club' => $club,
            'type' => $type,
            'recipientName' => $recipientName,
            'recipientRole' => $recipientRole,
            'recipientOrg' => $recipientOrg,
            'certRef' => $certRef,
            'dateIssued' => now()->format('d/m/Y'),
            'qrBase64' => $this->makeQrDataUri($verifyUrl, 96),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'landscape')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Attestation_'.Str::slug($recipientName).'_'.Str::slug($activity['title'] ?? 'event').'.pdf');
    }

    public function downloadAnnualReportPdf(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $academicYear = date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y');

        // Collect up to 6 recent event photos as base64 for the report gallery
        $featuredPhotos = [];
        foreach ($overview['activities'] as $act) {
            foreach ($act['photos'] ?? [] as $ph) {
                $b64 = $this->publicImageToBase64($ph['url'] ?? null);
                if ($b64) {
                    $featuredPhotos[] = [
                        'src' => $b64,
                        'caption' => $ph['caption'] ?: $act['title'],
                        'club' => $act['club_name'],
                    ];
                }
                if (count($featuredPhotos) >= 6) {
                    break 2;
                }
            }
        }

        $pdf = Pdf::loadView('pdf.club_annual_report', [
            'academicYear' => $academicYear,
            'dateIssued' => now()->format('d/m/Y'),
            'kpis' => $overview['kpis'],
            'clubs' => $overview['clubs'],
            'activities' => $overview['activities'],
            'featuredPhotos' => $featuredPhotos,
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
            'ministryLogoBase64' => $this->localAssetToBase64('images/royaume-maroc-mesrsi.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Rapport_Annuel_Vie_Associative_ENCG_Fes_'.$academicYear.'.pdf');
    }

    // ──────────────────────────────────────────────────────────────────────────
    // PUBLIC SHOWCASE, RECRUITMENT, SPONSOR CRM, PASSATION & 5★ FEEDBACK
    // ──────────────────────────────────────────────────────────────────────────

    public function publicClubsShowcase(): JsonResponse
    {
        $institution = Institution::first();
        if (! $institution) {
            return response()->json(['success' => true, 'data' => ['clubs' => [], 'upcoming_events' => []]]);
        }

        $overview = $this->buildOverviewData($institution);
        $publicClubs = array_values(array_map(function (array $c) use ($overview) {
            $clubPhotos = [];
            foreach ($overview['activities'] as $a) {
                if ((int) ($a['club_id'] ?? 0) === (int) $c['id']) {
                    foreach ($a['photos'] ?? [] as $ph) {
                        $clubPhotos[] = $ph;
                        if (count($clubPhotos) >= 4) {
                            break 2;
                        }
                    }
                }
            }

            return [
                'id' => $c['id'],
                'rank' => $c['rank'],
                'name' => $c['name'],
                'category' => $c['category'],
                'slogan' => $c['slogan'],
                'description' => $c['description'],
                'logo_url' => $c['logo_url'],
                'accent_color' => $c['accent_color'],
                'founded_year' => $c['founded_year'],
                'president_name' => $c['president_name'],
                'instagram_url' => $c['instagram_url'],
                'linkedin_url' => $c['linkedin_url'],
                'members_count' => $c['members_count'],
                'activities_completed' => $c['activities_completed'],
                'total_participants' => $c['total_participants'],
                'avg_rating' => $c['avg_rating'],
                'photos' => $clubPhotos,
            ];
        }, array_filter($overview['clubs'], fn ($c) => $c['is_active'])));

        $upcoming = array_values(array_map(fn ($a) => [
            'id' => $a['id'],
            'title' => $a['title'],
            'club_name' => $a['club_name'],
            'event_date' => $a['event_date'],
            'start_time' => $a['start_time'],
            'location' => $a['location'],
            'poster_url' => $a['poster_status'] === 'approved' ? $a['poster_url'] : null,
            'checkin_url' => $a['checkin_url'],
        ], array_filter($overview['activities'], fn ($a) => in_array($a['status'] ?? '', ['approved', 'completed'], true))));

        return response()->json([
            'success' => true,
            'data' => [
                'clubs' => $publicClubs,
                'upcoming_events' => array_slice($upcoming, 0, 8),
            ],
        ]);
    }

    public function publicApplyClub(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne' => 'required|string|max:40',
            'email' => 'required|email|max:140',
            'phone' => 'required|string|max:30',
            'filiere' => 'required|string|max:120',
            'pole' => 'required|string|max:80',
            'motivation' => 'nullable|string|max:1000',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($club->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $normCne = strtoupper(preg_replace('/\s+/', '', trim($validated['cne'])));

        foreach ($store['applications'] as $app) {
            if ((int) ($app['club_id'] ?? 0) === $club->id && strtoupper((string) ($app['cne'] ?? '')) === $normCne) {
                return response()->json([
                    'success' => false,
                    'message' => 'Vous avez déjà soumis une candidature pour ce club avec ce CNE.',
                ], 422);
            }
        }

        $entry = [
            'id' => 'app-'.bin2hex(random_bytes(5)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'full_name' => trim($validated['full_name']),
            'cne' => $normCne,
            'email' => trim($validated['email']),
            'phone' => trim($validated['phone']),
            'filiere' => trim($validated['filiere']),
            'pole' => trim($validated['pole']),
            'motivation' => trim((string) ($validated['motivation'] ?? '')),
            'status' => 'pending',
            'created_at' => now()->toIso8601String(),
        ];

        array_unshift($store['applications'], $entry);
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => "Candidature envoyée au club « {$club->name} » ! Le bureau vous contactera bientôt.",
            'data' => $entry,
        ], 201);
    }

    public function reviewApplication(Request $request, string $appId): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:accepted,rejected,pending',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $found = false;

        foreach ($store['applications'] as &$app) {
            if ((string) ($app['id'] ?? '') === $appId) {
                $app['status'] = $validated['status'];
                $app['reviewed_by'] = $request->user()?->name ?? 'Agent Communication';
                $app['reviewed_at'] = now()->toIso8601String();
                $found = true;
                break;
            }
        }
        unset($app);

        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Candidature introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Statut de la candidature mis à jour.']);
    }

    public function addSponsor(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'company' => 'required|string|max:140',
            'contact_name' => 'required|string|max:140',
            'role' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:40',
            'email' => 'nullable|email|max:140',
            'status' => 'required|in:prospect,contacted,confirmed,partner',
            'amount_dh' => 'nullable|numeric|min:0|max:5000000',
            'notes' => 'nullable|string|max:500',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $item = [
            'id' => 'spn-'.bin2hex(random_bytes(5)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'company' => trim($validated['company']),
            'contact_name' => trim($validated['contact_name']),
            'role' => trim((string) ($validated['role'] ?? '')),
            'phone' => trim((string) ($validated['phone'] ?? '')),
            'email' => trim((string) ($validated['email'] ?? '')),
            'status' => $validated['status'],
            'amount_dh' => round((float) ($validated['amount_dh'] ?? 0), 2),
            'notes' => trim((string) ($validated['notes'] ?? '')),
            'created_at' => now()->toIso8601String(),
        ];

        array_unshift($store['sponsors'], $item);
        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'data' => $item], 201);
    }

    public function deleteSponsor(Request $request, int $clubId, string $sponsorId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $store['sponsors'] = array_values(array_filter(
            $store['sponsors'],
            fn ($s) => ! ((int) ($s['club_id'] ?? 0) === $clubId && (string) ($s['id'] ?? '') === $sponsorId)
        ));
        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    public function publicEventFeedback(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'organization_rating' => 'nullable|integer|min:1|max:5',
            'speakers_rating' => 'nullable|integer|min:1|max:5',
            'comment' => 'nullable|string|max:600',
            'attendee_ref' => 'nullable|string|max:40',
        ]);

        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable.'], 404);
        }

        [$institution, $store, $idx, $act] = $found;
        $feedbacks = is_array($act['feedbacks'] ?? null) ? $act['feedbacks'] : [];

        $entry = [
            'id' => 'fb-'.bin2hex(random_bytes(4)),
            'rating' => (int) $validated['rating'],
            'organization_rating' => (int) ($validated['organization_rating'] ?? $validated['rating']),
            'speakers_rating' => (int) ($validated['speakers_rating'] ?? $validated['rating']),
            'comment' => trim((string) ($validated['comment'] ?? '')),
            'attendee_ref' => trim((string) ($validated['attendee_ref'] ?? '')),
            'submitted_at' => now()->toIso8601String(),
        ];

        $feedbacks[] = $entry;
        $act['feedbacks'] = $feedbacks;
        $act['updated_at'] = now()->toIso8601String();
        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Merci pour votre évaluation ! Votre avis aide le club à s’améliorer.',
            'data' => $entry,
        ], 201);
    }

    public function downloadSponsoringDossierPdf(Request $request, int $clubId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);
        abort_if(! $club, 404, 'Club introuvable.');

        $clubActivities = array_values(array_filter($overview['activities'], fn ($a) => (int) ($a['club_id'] ?? 0) === $clubId));
        $clubPhotos = [];
        foreach ($clubActivities as $a) {
            foreach ($a['photos'] ?? [] as $ph) {
                $b64 = $this->publicImageToBase64($ph['url'] ?? null);
                if ($b64) {
                    $clubPhotos[] = ['src' => $b64, 'caption' => $ph['caption'] ?: $a['title']];
                }
                if (count($clubPhotos) >= 3) {
                    break 2;
                }
            }
        }

        $academicYear = date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y');
        $pdf = Pdf::loadView('pdf.club_sponsoring_dossier', [
            'club' => $club,
            'activities' => array_slice($clubActivities, 0, 6),
            'clubPhotos' => $clubPhotos,
            'academicYear' => $academicYear,
            'dateIssued' => now()->format('d/m/Y'),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Dossier_Sponsoring_'.Str::slug($club['name']).'_'.$academicYear.'.pdf');
    }

    public function downloadPassationPdf(Request $request, int $clubId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);
        abort_if(! $club, 404, 'Club introuvable.');

        $clubSponsors = array_values(array_filter($overview['sponsors'], fn ($s) => (int) ($s['club_id'] ?? 0) === $clubId));
        $oldPresident = trim((string) $request->query('old_president', $club['president_name'] ?? 'Président Sortant'));
        $newPresident = trim((string) $request->query('new_president', 'Président Entrant'));
        $academicYear = date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y');

        $pdf = Pdf::loadView('pdf.club_passation_pv', [
            'club' => $club,
            'sponsors' => $clubSponsors,
            'oldPresident' => $oldPresident,
            'newPresident' => $newPresident,
            'academicYear' => $academicYear,
            'dateIssued' => now()->format('d/m/Y'),
            'ref' => 'PV-PASS-'.date('Y').'-'.str_pad((string) $clubId, 3, '0', STR_PAD_LEFT),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('PV_Passation_'.Str::slug($club['name']).'_'.$academicYear.'.pdf');
    }
}
