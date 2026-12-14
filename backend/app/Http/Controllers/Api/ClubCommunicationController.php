<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\Institution;
use App\Models\User;
use App\Notifications\NewClubActivityAdminNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ClubCommunicationController extends Controller
{
    private const SETTINGS_KEY = 'clubs_communication_hub_v1';

    private function getStore(Institution $institution): array
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $store = is_array($settings[self::SETTINGS_KEY] ?? null) ? $settings[self::SETTINGS_KEY] : [];

        return [
            'budgets' => is_array($store['budgets'] ?? null) ? $store['budgets'] : [],
            'activities' => is_array($store['activities'] ?? null) ? $store['activities'] : [],
        ];
    }

    private function saveStore(Institution $institution, array $store): void
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $settings[self::SETTINGS_KEY] = $store;
        $institution->settings = $settings;
        $institution->save();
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

    /**
     * Full overview for the Agent Communication & Vie Associative Hub:
     * clubs with real budgets/expenses, activity scoring & ranking, and all activities.
     */
    public function overview(Request $request): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $institution ? $this->getStore($institution) : ['budgets' => [], 'activities' => []];
        $budgetsMap = $store['budgets'];
        $activities = array_values($store['activities']);

        $clubs = Club::withCount(['members', 'events'])->orderBy('name')->get();
        $clubsById = $clubs->keyBy('id');

        // Enrich activities with club name & total expenses
        $enrichedActivities = array_map(function (array $act) use ($clubsById) {
            $club = $clubsById->get((int) ($act['club_id'] ?? 0));
            $expenses = is_array($act['expenses'] ?? null) ? $act['expenses'] : [];
            $totalSpent = array_reduce($expenses, fn (float $sum, $e) => $sum + (float) ($e['amount_dh'] ?? 0), 0.0);
            $photos = is_array($act['photos'] ?? null) ? $act['photos'] : [];

            return array_merge($act, [
                'club_name' => $club?->name ?? ($act['club_name'] ?? 'Club ENCG'),
                'club_category' => $club?->category ?? 'Associatif',
                'expenses' => $expenses,
                'total_spent_dh' => round($totalSpent, 2),
                'photos' => $photos,
                'photos_count' => count($photos),
            ]);
        }, $activities);

        // Sort newest / upcoming first
        usort($enrichedActivities, fn ($a, $b) => strcmp((string) ($b['event_date'] ?? ''), (string) ($a['event_date'] ?? '')));

        // Compute per-club metrics, budget consumption, and Moroccan university activity score
        $clubStats = $clubs->map(function (Club $club) use ($budgetsMap, $enrichedActivities) {
            $b = is_array($budgetsMap[(string) $club->id] ?? null) ? $budgetsMap[(string) $club->id] : [];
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

            foreach ($clubActs as $a) {
                if (in_array($a['status'] ?? '', ['approved', 'completed'], true)) {
                    $totalParticipants += (int) ($a['participants_count'] ?? 0) + (int) ($a['external_guests_count'] ?? 0);
                    $speakers = is_array($a['speakers'] ?? null) ? $a['speakers'] : [];
                    $totalSpeakers += count($speakers);
                    $totalPhotos += (int) ($a['photos_count'] ?? 0);
                    $totalSpent += (float) ($a['total_spent_dh'] ?? 0);
                }
            }

            // Activity Score: completed*30 + approved*15 + participants/10 + speakers*6 + photos*2 + members/5
            $score = (int) round(
                count($completedActs) * 30
                + (count($approvedOrDone) - count($completedActs)) * 15
                + ($totalParticipants / 10)
                + ($totalSpeakers * 6)
                + ($totalPhotos * 2)
                + (($club->members_count ?? 0) / 5)
            );

            $remaining = max(0, $totalBudget - $totalSpent);
            $burnPct = $totalBudget > 0 ? round(($totalSpent / $totalBudget) * 100, 1) : 0;

            return [
                'id' => $club->id,
                'name' => $club->name,
                'category' => $club->category ?? 'Général',
                'president_name' => $club->president_name ?? 'Bureau Exécutif',
                'is_active' => (bool) $club->is_active,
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
                'activity_score' => $score,
            ];
        })->sortByDesc('activity_score')->values();

        // Assign rank
        $rankedClubs = $clubStats->map(fn ($row, $idx) => array_merge($row, ['rank' => $idx + 1]))->all();

        $kpiTotalBudget = array_reduce($rankedClubs, fn (float $s, $c) => $s + $c['total_budget_dh'], 0.0);
        $kpiTotalSpent = array_reduce($rankedClubs, fn (float $s, $c) => $s + $c['total_spent_dh'], 0.0);
        $kpiTotalParticipants = array_reduce($rankedClubs, fn (int $s, $c) => $s + $c['total_participants'], 0);
        $kpiPending = count(array_filter($enrichedActivities, fn ($a) => ($a['status'] ?? '') === 'pending'));
        $kpiCompleted = count(array_filter($enrichedActivities, fn ($a) => ($a['status'] ?? '') === 'completed'));

        return response()->json([
            'success' => true,
            'data' => [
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
                ],
                'clubs' => $rankedClubs,
                'activities' => $enrichedActivities,
            ],
        ]);
    }

    /**
     * Create a new club activity / event request (by Agent Communication or Club President).
     */
    public function storeActivity(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'club_id' => 'required|integer|exists:clubs,id',
            'title' => 'required|string|max:200',
            'type' => 'required|string|max:60',
            'event_date' => 'required|date',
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
            'club_id' => $club->id,
            'club_name' => $club->name,
            'title' => trim($validated['title']),
            'type' => trim($validated['type']),
            'event_date' => $validated['event_date'],
            'location' => trim($validated['location']),
            'description' => trim((string) ($validated['description'] ?? '')),
            'estimated_budget_dh' => (float) ($validated['estimated_budget_dh'] ?? 0),
            'expected_participants' => (int) ($validated['expected_participants'] ?? 0),
            'participants_count' => (int) ($validated['participants_count'] ?? 0),
            'external_guests_count' => (int) ($validated['external_guests_count'] ?? 0),
            'speakers' => array_values($validated['speakers'] ?? []),
            'sponsors' => trim((string) ($validated['sponsors'] ?? '')),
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
     * Update an activity: approve/reject/complete, update actual participants, speakers, sponsors, report.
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
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                foreach ($validated as $k => $v) {
                    $act[$k] = $v;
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
}
