<?php

namespace App\Services\Academic;

use App\Models\Institution;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;

/**
 * Centralized, UI-configurable exam policy per institution.
 * Stored inside `institutions.settings['exam_policy']` (JSON column — zero migration required).
 * Falls back cleanly to official ENCG Fès defaults when not customized.
 */
class ExamPolicyService
{
    /** @var array<string, array<string, mixed>> */
    private static array $requestCache = [];

    /**
     * @return array<string, mixed>
     */
    public static function defaults(): array
    {
        return [
            'slots' => [
                ['start' => '08:30', 'end' => '10:30', 'duration' => 120, 'label' => 'Matin 1'],
                ['start' => '10:45', 'end' => '12:15', 'duration' => 90, 'label' => 'Matin 2'],
                ['start' => '14:30', 'end' => '16:30', 'duration' => 120, 'label' => 'Après-midi 1'],
                ['start' => '16:45', 'end' => '18:15', 'duration' => 90, 'label' => 'Après-midi 2'],
            ],
            'break_minutes' => 15,
            'room_capacity_ratio' => 50,
            'seating_order_mode' => 'alphabetical',
            'auto_split_strategy' => 'balanced',
            'proctors_per_room' => 3,
            'max_proctor_duties_per_day' => 2,
            'max_proctor_hours_per_day' => 6,
            'equity_overload_delta_hours' => 2.0,
            'max_exams_per_day' => 2,
            'min_gap_minutes' => 30,
            'absence_justification_hours' => 48,
            'reminder_students_days_before' => 2,
            'reminder_proctors_days_before' => 1,
            'require_copies_discrepancy_reason' => true,
        ];
    }

    public static function clearCache(): void
    {
        self::$requestCache = [];
    }

    /**
     * @return array<string, mixed>
     */
    public function get(?int $institutionId = null): array
    {
        $cacheKey = (string) ($institutionId ?? 'default');
        if (isset(self::$requestCache[$cacheKey])) {
            return self::$requestCache[$cacheKey];
        }

        $defaults = self::defaults();

        if (! Schema::hasTable('institutions')) {
            return self::$requestCache[$cacheKey] = $defaults;
        }

        $institution = $institutionId
            ? Institution::find($institutionId)
            : Institution::first();

        $raw = $institution?->settings['exam_policy'] ?? null;
        if (! is_array($raw)) {
            return self::$requestCache[$cacheKey] = $defaults;
        }

        $merged = array_merge($defaults, array_intersect_key($raw, $defaults));
        if (! empty($raw['slots']) && is_array($raw['slots'])) {
            $merged['slots'] = $this->normalizeSlots($raw['slots']);
        }

        return self::$requestCache[$cacheKey] = $merged;
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function update(int $institutionId, array $input): array
    {
        $institution = Institution::findOrFail($institutionId);
        $current = $this->get($institutionId);

        $next = array_merge($current, array_intersect_key($input, self::defaults()));

        if (isset($input['slots']) && is_array($input['slots'])) {
            $next['slots'] = $this->normalizeSlots($input['slots']);
        }

        $next['break_minutes'] = max(0, min(60, (int) $next['break_minutes']));
        $next['room_capacity_ratio'] = max(20, min(100, (int) $next['room_capacity_ratio']));
        $next['seating_order_mode'] = in_array($next['seating_order_mode'], ['alphabetical', 'cne', 'anti_cheat_mixed'], true)
            ? $next['seating_order_mode']
            : 'alphabetical';
        $next['auto_split_strategy'] = in_array($next['auto_split_strategy'], ['balanced', 'fill_first'], true)
            ? $next['auto_split_strategy']
            : 'balanced';
        $next['proctors_per_room'] = max(1, min(6, (int) $next['proctors_per_room']));
        $next['max_proctor_duties_per_day'] = max(1, min(5, (int) $next['max_proctor_duties_per_day']));
        $next['max_proctor_hours_per_day'] = max(2, min(12, (int) $next['max_proctor_hours_per_day']));
        $next['equity_overload_delta_hours'] = max(0.5, min(6.0, round((float) $next['equity_overload_delta_hours'], 1)));
        $next['max_exams_per_day'] = max(1, min(4, (int) $next['max_exams_per_day']));
        $next['min_gap_minutes'] = max(0, min(180, (int) $next['min_gap_minutes']));
        $next['absence_justification_hours'] = max(12, min(168, (int) $next['absence_justification_hours']));
        $next['reminder_students_days_before'] = max(0, min(7, (int) $next['reminder_students_days_before']));
        $next['reminder_proctors_days_before'] = max(0, min(7, (int) $next['reminder_proctors_days_before']));
        $next['require_copies_discrepancy_reason'] = (bool) $next['require_copies_discrepancy_reason'];

        $settings = is_array($institution->settings) ? $institution->settings : [];
        $settings['exam_policy'] = $next;
        $institution->update(['settings' => $settings]);

        self::clearCache();

        if (function_exists('activity')) {
            activity()
                ->causedBy(auth()->user())
                ->performedOn($institution)
                ->withProperties(['exam_policy' => $next])
                ->log('exam_policy_updated');
        }

        return $next;
    }

    /**
     * @return array<string, mixed>
     */
    public function reset(int $institutionId): array
    {
        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        unset($settings['exam_policy']);
        $institution->update(['settings' => $settings]);

        self::clearCache();

        return self::defaults();
    }

    /**
     * @param  array<int, array<string, mixed>>  $rawSlots
     * @return array<int, array{start: string, end: string, duration: int, label: string}>
     */
    private function normalizeSlots(array $rawSlots): array
    {
        $normalized = [];
        foreach ($rawSlots as $idx => $slot) {
            if (! is_array($slot)) {
                continue;
            }
            $start = substr(trim((string) ($slot['start'] ?? '')), 0, 5);
            if (! preg_match('/^\d{2}:\d{2}$/', $start)) {
                continue;
            }
            $duration = max(30, min(240, (int) ($slot['duration'] ?? 120)));
            $end = Carbon::createFromFormat('H:i', $start)->addMinutes($duration)->format('H:i');
            $label = trim((string) ($slot['label'] ?? ''));

            $normalized[] = [
                'start' => $start,
                'end' => $end,
                'duration' => $duration,
                'label' => $label !== '' ? $label : 'Créneau '.($idx + 1),
            ];
        }

        if (empty($normalized)) {
            return self::defaults()['slots'];
        }

        usort($normalized, fn ($a, $b) => strcmp($a['start'], $b['start']));

        return array_values($normalized);
    }
}
