<?php

namespace App\Services\Core;

use App\Models\Institution;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Targeted official announcements with mandatory read-acknowledgment tracking.
 * Stored inside `institutions.settings['targeted_announcements']` (zero migration).
 */
class TargetedAnnouncementService
{
    public const AUDIENCE_TYPES = [
        'all_students',
        'filiere',
        'group',
        'semester',
        'role',
    ];

    /**
     * @return list<array<string, mixed>>
     */
    public function listForAdmin(int $institutionId): array
    {
        $institution = Institution::findOrFail($institutionId);
        $raw = is_array($institution->settings['targeted_announcements'] ?? null)
            ? $institution->settings['targeted_announcements']
            : [];

        $today = Carbon::today('Africa/Casablanca')->toDateString();

        return collect($raw)
            ->filter(fn ($row) => is_array($row) && ! empty($row['id']))
            ->map(function (array $row) use ($institutionId, $today): array {
                $targets = $this->resolveTargetUsers($institutionId, $row);
                $targetIds = $targets->pluck('id')->map(fn ($id) => (string) $id)->all();
                $acks = is_array($row['acknowledgments'] ?? null) ? $row['acknowledgments'] : [];
                $ackCount = count(array_intersect($targetIds, array_keys($acks)));
                $targetCount = count($targetIds);
                $unreadCount = max(0, $targetCount - $ackCount);
                $expiresAt = $row['expires_at'] ?? null;

                return [
                    'id' => (string) $row['id'],
                    'title' => (string) ($row['title'] ?? ''),
                    'body' => (string) ($row['body'] ?? ''),
                    'priority' => (string) ($row['priority'] ?? 'info'),
                    'audience_type' => (string) ($row['audience_type'] ?? 'all_students'),
                    'filiere_id' => $row['filiere_id'] ?? null,
                    'group_id' => $row['group_id'] ?? null,
                    'semester_number' => $row['semester_number'] ?? null,
                    'role_name' => $row['role_name'] ?? null,
                    'require_acknowledgment' => (bool) ($row['require_acknowledgment'] ?? true),
                    'expires_at' => $expiresAt,
                    'is_expired' => ! empty($expiresAt) && $today > (string) $expiresAt,
                    'created_by_name' => (string) ($row['created_by_name'] ?? 'Direction'),
                    'created_at' => (string) ($row['created_at'] ?? ''),
                    'target_count' => $targetCount,
                    'acknowledged_count' => $ackCount,
                    'unread_count' => $unreadCount,
                    'read_rate_percent' => $targetCount > 0 ? (int) round(($ackCount / $targetCount) * 100) : 0,
                ];
            })
            ->sortByDesc('created_at')
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function create(int $institutionId, array $data, User $actor): array
    {
        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['targeted_announcements'] ?? null)
            ? $settings['targeted_announcements']
            : [];

        $record = [
            'id' => (string) Str::uuid(),
            'title' => trim((string) $data['title']),
            'body' => trim((string) $data['body']),
            'priority' => in_array($data['priority'] ?? 'info', ['info', 'warning', 'urgent'], true)
                ? (string) $data['priority']
                : 'info',
            'audience_type' => in_array($data['audience_type'] ?? 'all_students', self::AUDIENCE_TYPES, true)
                ? (string) $data['audience_type']
                : 'all_students',
            'filiere_id' => ! empty($data['filiere_id']) ? (int) $data['filiere_id'] : null,
            'group_id' => ! empty($data['group_id']) ? (int) $data['group_id'] : null,
            'semester_number' => ! empty($data['semester_number']) ? (int) $data['semester_number'] : null,
            'role_name' => ! empty($data['role_name']) ? trim((string) $data['role_name']) : null,
            'require_acknowledgment' => (bool) ($data['require_acknowledgment'] ?? true),
            'expires_at' => ! empty($data['expires_at']) ? (string) $data['expires_at'] : null,
            'created_by' => (int) $actor->id,
            'created_by_name' => (string) $actor->name,
            'created_at' => now()->toIso8601String(),
            'acknowledgments' => [],
        ];

        array_unshift($list, $record);
        $settings['targeted_announcements'] = $list;
        $institution->settings = $settings;
        $institution->save();

        activity()
            ->causedBy($actor)
            ->performedOn($institution)
            ->withProperties(['announcement_id' => $record['id'], 'audience_type' => $record['audience_type']])
            ->log('targeted_announcement_created');

        return collect($this->listForAdmin($institutionId))->firstWhere('id', $record['id']) ?? $record;
    }

    public function delete(int $institutionId, string $id, User $actor): void
    {
        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['targeted_announcements'] ?? null)
            ? $settings['targeted_announcements']
            : [];

        $next = array_values(array_filter($list, fn ($row) => ($row['id'] ?? null) !== $id));
        abort_if(count($next) === count($list), 404, 'Annonce introuvable.');

        $settings['targeted_announcements'] = $next;
        $institution->settings = $settings;
        $institution->save();

        activity()
            ->causedBy($actor)
            ->performedOn($institution)
            ->withProperties(['announcement_id' => $id])
            ->log('targeted_announcement_deleted');
    }

    /**
     * @return array{announcement: array<string, mixed>, read_users: list<array<string, mixed>>, unread_users: list<array<string, mixed>>}
     */
    public function tracking(int $institutionId, string $id): array
    {
        $institution = Institution::findOrFail($institutionId);
        $raw = collect($institution->settings['targeted_announcements'] ?? [])
            ->first(fn ($row) => is_array($row) && ($row['id'] ?? null) === $id);
        abort_unless(is_array($raw), 404, 'Annonce introuvable.');

        $acks = is_array($raw['acknowledgments'] ?? null) ? $raw['acknowledgments'] : [];
        $targets = $this->resolveTargetUsers($institutionId, $raw);

        $read = [];
        $unread = [];
        foreach ($targets as $user) {
            $item = [
                'id' => (int) $user->id,
                'name' => (string) $user->name,
                'email' => (string) $user->email,
                'cne' => (string) ($user->student?->cne ?? ''),
                'roles' => $user->getRoleNames()->values()->all(),
                'acknowledged_at' => $acks[(string) $user->id] ?? null,
            ];
            if (isset($acks[(string) $user->id])) {
                $read[] = $item;
            } else {
                $unread[] = $item;
            }
        }

        return [
            'announcement' => [
                'id' => (string) $raw['id'],
                'title' => (string) ($raw['title'] ?? ''),
                'target_count' => $targets->count(),
                'acknowledged_count' => count($read),
                'unread_count' => count($unread),
                'read_rate_percent' => $targets->count() > 0 ? (int) round((count($read) / $targets->count()) * 100) : 0,
            ],
            'read_users' => $read,
            'unread_users' => $unread,
        ];
    }

    /**
     * Returns unread, non-expired announcements targeting the authenticated user.
     *
     * @return list<array<string, mixed>>
     */
    public function pendingForUser(User $user): array
    {
        if (! $user->institution_id) {
            return [];
        }

        $institution = Institution::find($user->institution_id);
        $raw = is_array($institution?->settings['targeted_announcements'] ?? null)
            ? $institution->settings['targeted_announcements']
            : [];

        if (empty($raw)) {
            return [];
        }

        $today = Carbon::today('Africa/Casablanca')->toDateString();
        $userKey = (string) $user->id;
        $result = [];

        foreach ($raw as $row) {
            if (! is_array($row) || empty($row['id'])) {
                continue;
            }
            if (! empty($row['expires_at']) && $today > (string) $row['expires_at']) {
                continue;
            }
            $acks = is_array($row['acknowledgments'] ?? null) ? $row['acknowledgments'] : [];
            if (isset($acks[$userKey])) {
                continue;
            }
            if (! $this->userMatchesAudience($user, $row)) {
                continue;
            }

            $result[] = [
                'id' => (string) $row['id'],
                'title' => (string) ($row['title'] ?? ''),
                'body' => (string) ($row['body'] ?? ''),
                'priority' => (string) ($row['priority'] ?? 'info'),
                'require_acknowledgment' => (bool) ($row['require_acknowledgment'] ?? true),
                'created_by_name' => (string) ($row['created_by_name'] ?? 'Direction'),
                'created_at' => (string) ($row['created_at'] ?? ''),
                'expires_at' => $row['expires_at'] ?? null,
            ];
        }

        return $result;
    }

    /**
     * @return array<string, mixed>
     */
    public function acknowledge(User $user, string $id): array
    {
        $institution = Institution::findOrFail((int) $user->institution_id);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['targeted_announcements'] ?? null)
            ? $settings['targeted_announcements']
            : [];

        $found = false;
        $timestamp = now()->toIso8601String();
        foreach ($list as &$row) {
            if (($row['id'] ?? null) === $id) {
                abort_unless($this->userMatchesAudience($user, $row), 403, 'Cette annonce ne vous est pas destinée.');
                $acks = is_array($row['acknowledgments'] ?? null) ? $row['acknowledgments'] : [];
                if (! isset($acks[(string) $user->id])) {
                    $acks[(string) $user->id] = $timestamp;
                }
                $row['acknowledgments'] = $acks;
                $timestamp = $acks[(string) $user->id];
                $found = true;
                break;
            }
        }
        unset($row);

        abort_unless($found, 404, 'Annonce introuvable.');

        $settings['targeted_announcements'] = $list;
        $institution->settings = $settings;
        $institution->save();

        return [
            'id' => $id,
            'acknowledged_at' => $timestamp,
        ];
    }

    /**
     * @param  array<string, mixed>  $announcement
     * @return Collection<int, User>
     */
    public function resolveTargetUsers(int $institutionId, array $announcement): Collection
    {
        $type = (string) ($announcement['audience_type'] ?? 'all_students');
        $query = User::query()
            ->where('institution_id', $institutionId)
            ->with(['student', 'roles'])
            ->orderBy('name');

        return match ($type) {
            'all_students' => $query->whereHas('student')->get(),
            'filiere' => ! empty($announcement['filiere_id'])
                ? $query->whereHas('student.registrations', fn ($q) => $q->where('filiere_id', (int) $announcement['filiere_id']))->get()
                : collect(),
            'group' => ! empty($announcement['group_id'])
                ? $query->whereHas('student.registrations', fn ($q) => $q->where('group_id', (int) $announcement['group_id']))->get()
                : collect(),
            'semester' => ! empty($announcement['semester_number'])
                ? $query->whereHas('student.registrations', fn ($q) => $q->where('semester_number', (int) $announcement['semester_number']))->get()
                : collect(),
            'role' => ! empty($announcement['role_name'])
                ? $query->whereHas('roles', fn ($q) => $q->where('name', (string) $announcement['role_name']))->get()
                : collect(),
            default => collect(),
        };
    }

    /**
     * @param  array<string, mixed>  $announcement
     */
    private function userMatchesAudience(User $user, array $announcement): bool
    {
        $type = (string) ($announcement['audience_type'] ?? 'all_students');

        return match ($type) {
            'all_students' => $user->student()->exists(),
            'filiere' => ! empty($announcement['filiere_id']) && $user->student()
                ->whereHas('registrations', fn ($q) => $q->where('filiere_id', (int) $announcement['filiere_id']))
                ->exists(),
            'group' => ! empty($announcement['group_id']) && $user->student()
                ->whereHas('registrations', fn ($q) => $q->where('group_id', (int) $announcement['group_id']))
                ->exists(),
            'semester' => ! empty($announcement['semester_number']) && $user->student()
                ->whereHas('registrations', fn ($q) => $q->where('semester_number', (int) $announcement['semester_number']))
                ->exists(),
            'role' => ! empty($announcement['role_name']) && $user->hasRole((string) $announcement['role_name']),
            default => false,
        };
    }
}
