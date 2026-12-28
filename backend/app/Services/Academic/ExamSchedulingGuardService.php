<?php

namespace App\Services\Academic;

use App\Models\Exam;
use App\Models\ExamSeating;
use App\Models\ExamSurveillance;
use App\Models\Room;
use App\Models\Schedule;
use App\Models\Student;
use App\Models\StudentRegistration;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Operational guardrails for normal and exam timetables (ENCG Fès):
 * - Moroccan national holidays & academic calendar vacations
 * - Student double-booking detection (rattrapages / cross-semester dettes)
 * - Daily overload & minimum turnaround gap checks (>2 exams/day, <30 min gap, >6h prof/day)
 * - Room exam capacity check (50% exam spacing rule)
 * - Targeted change-diff notifications when an exam is rescheduled/moved
 */
class ExamSchedulingGuardService
{
    /**
     * Official fixed Moroccan national holidays (MM-DD => Label).
     * Movable religious holidays & university breaks are read dynamically from academic_calendar_events.
     */
    private const MOROCCAN_FIXED_HOLIDAYS = [
        '01-01' => 'Nouvel An',
        '01-11' => 'Manifeste de l’Indépendance',
        '01-14' => 'Nouvel An Amazigh (Yennayer)',
        '05-01' => 'Fête du Travail',
        '07-30' => 'Fête du Trône',
        '08-14' => 'Allégeance Oued Eddahab',
        '08-20' => 'Révolution du Roi et du Peuple',
        '08-21' => 'Fête de la Jeunesse',
        '11-06' => 'Marche Verte',
        '11-18' => 'Fête de l’Indépendance',
    ];

    public const MAX_EXAMS_PER_DAY = 2;

    public const MIN_EXAM_GAP_MINUTES = 30;

    public const MAX_PROFESSOR_DAILY_MINUTES = 360; // 6 hours

    /**
     * Returns the holiday/vacation label if the date falls on a Moroccan holiday or configured academic break.
     */
    public function holidayOn(Carbon $date, ?int $institutionId = null): ?string
    {
        $mmdd = $date->format('m-d');
        if (isset(self::MOROCCAN_FIXED_HOLIDAYS[$mmdd])) {
            return self::MOROCCAN_FIXED_HOLIDAYS[$mmdd];
        }

        if (Schema::hasTable('academic_calendar_events')) {
            $event = DB::table('academic_calendar_events')
                ->when($institutionId && Schema::hasColumn('academic_calendar_events', 'institution_id'), fn ($q) => $q->where('institution_id', $institutionId))
                ->whereIn('type', ['holiday', 'vacation', 'ferie', 'vacances'])
                ->whereDate('start_date', '<=', $date->toDateString())
                ->whereDate('end_date', '>=', $date->toDateString())
                ->first();

            if ($event) {
                return (string) ($event->title ?? $event->name ?? 'Vacances / Jour férié académique');
            }
        }

        return null;
    }

    /**
     * Full scheduling diagnostics for a proposed exam slot.
     *
     * @return array{
     *   holiday: string|null,
     *   student_conflicts: array<int, array<string, mixed>>,
     *   overload_warnings: array<int, string>,
     *   capacity_warning: string|null,
     *   effective_exam_capacity: int,
     *   expected_students: int
     * }
     */
    public function evaluateExamSlot(
        Room $room,
        Carbon $start,
        Carbon $end,
        ?int $groupId = null,
        ?int $institutionId = null,
        ?int $excludeExamId = null,
    ): array {
        $holiday = $this->holidayOn($start, $institutionId);
        $studentConflicts = $this->detectStudentConflicts($start, $end, $groupId, $institutionId, $excludeExamId);
        $overloadWarnings = $this->detectDailyOverload($start, $end, $groupId, $institutionId, $excludeExamId);

        $expectedStudents = $groupId
            ? StudentRegistration::where('group_id', $groupId)->distinct('student_id')->count('student_id')
            : 0;
        $effectiveCapacity = $room->effectiveExamCapacity();
        $capacityWarning = null;
        if ($expectedStudents > 0 && $effectiveCapacity > 0 && $expectedStudents > $effectiveCapacity) {
            $capacityWarning = sprintf(
                'Salle sous-capacitaire en mode examen : %s offre %d places examen (règle 1 place sur 2) pour %d étudiants inscrits.',
                $room->name,
                $effectiveCapacity,
                $expectedStudents
            );
        }

        return [
            'holiday' => $holiday,
            'student_conflicts' => $studentConflicts,
            'overload_warnings' => $overloadWarnings,
            'capacity_warning' => $capacityWarning,
            'effective_exam_capacity' => $effectiveCapacity,
            'expected_students' => $expectedStudents,
        ];
    }

    /**
     * Detects students who would be double-booked across overlapping exams (e.g. rattrapages / dettes).
     *
     * @return array<int, array{student_id: int, exam_id: int, module: string, start_time: string}>
     */
    public function detectStudentConflicts(
        Carbon $start,
        Carbon $end,
        ?int $groupId,
        ?int $institutionId = null,
        ?int $excludeExamId = null,
    ): array {
        if (! $groupId) {
            return [];
        }

        $studentIds = StudentRegistration::where('group_id', $groupId)
            ->pluck('student_id')
            ->unique()
            ->values();

        if ($studentIds->isEmpty()) {
            return [];
        }

        $sameDayExams = Exam::with('module')
            ->whereDate('exam_date', $start->toDateString())
            ->when($excludeExamId, fn ($q) => $q->whereKeyNot($excludeExamId))
            ->when($institutionId, fn ($q) => $q->whereHas('examSession', fn ($sq) => $sq->where('institution_id', $institutionId)))
            ->get();

        $overlappingExamIds = [];
        $examMeta = [];
        foreach ($sameDayExams as $other) {
            if (! $other->start_time) {
                continue;
            }
            $otherStart = Carbon::parse($start->toDateString().' '.$other->start_time);
            $otherEnd = $otherStart->copy()->addMinutes((int) ($other->duration_minutes ?: 120));
            if ($start->lt($otherEnd) && $end->gt($otherStart)) {
                $overlappingExamIds[] = $other->id;
                $examMeta[$other->id] = [
                    'module' => $other->module?->name ?? 'Épreuve #'.$other->id,
                    'start_time' => substr((string) $other->start_time, 0, 5),
                    'group_id' => $other->group_id,
                ];
            }
        }

        if (empty($overlappingExamIds)) {
            return [];
        }

        // Check both explicit ExamSeating and students registered in another overlapping exam's group
        $seatedConflicts = ExamSeating::whereIn('exam_id', $overlappingExamIds)
            ->whereIn('student_id', $studentIds)
            ->get(['student_id', 'exam_id']);

        $conflicts = [];
        $seen = [];
        foreach ($seatedConflicts as $seat) {
            $key = $seat->student_id.'-'.$seat->exam_id;
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $conflicts[] = [
                'student_id' => (int) $seat->student_id,
                'exam_id' => (int) $seat->exam_id,
                'module' => $examMeta[$seat->exam_id]['module'] ?? 'Épreuve',
                'start_time' => $examMeta[$seat->exam_id]['start_time'] ?? '',
            ];
        }

        $otherGroupIds = collect($examMeta)->pluck('group_id')->filter()->unique()->values();
        if ($otherGroupIds->isNotEmpty()) {
            $crossGroupStudents = StudentRegistration::whereIn('group_id', $otherGroupIds)
                ->whereIn('student_id', $studentIds)
                ->get(['student_id', 'group_id']);

            foreach ($crossGroupStudents as $reg) {
                foreach ($examMeta as $examId => $meta) {
                    if ((int) ($meta['group_id'] ?? 0) !== (int) $reg->group_id) {
                        continue;
                    }
                    $key = $reg->student_id.'-'.$examId;
                    if (isset($seen[$key])) {
                        continue;
                    }
                    $seen[$key] = true;
                    $conflicts[] = [
                        'student_id' => (int) $reg->student_id,
                        'exam_id' => (int) $examId,
                        'module' => $meta['module'],
                        'start_time' => $meta['start_time'],
                    ];
                }
            }
        }

        return $conflicts;
    }

    /**
     * Checks daily exam overload (>2 exams/day for a group) and insufficient turnaround gap (<30 min).
     *
     * @return array<int, string>
     */
    public function detectDailyOverload(
        Carbon $start,
        Carbon $end,
        ?int $groupId,
        ?int $institutionId = null,
        ?int $excludeExamId = null,
    ): array {
        if (! $groupId) {
            return [];
        }

        $sameDayGroupExams = Exam::with('module')
            ->where('group_id', $groupId)
            ->whereDate('exam_date', $start->toDateString())
            ->when($excludeExamId, fn ($q) => $q->whereKeyNot($excludeExamId))
            ->when($institutionId, fn ($q) => $q->whereHas('examSession', fn ($sq) => $sq->where('institution_id', $institutionId)))
            ->get();

        $policy = app(ExamPolicyService::class)->get($institutionId);
        $maxExamsPerDay = (int) ($policy['max_exams_per_day'] ?? self::MAX_EXAMS_PER_DAY);
        $minGapMinutes = (int) ($policy['min_gap_minutes'] ?? self::MIN_EXAM_GAP_MINUTES);

        $warnings = [];
        if ($sameDayGroupExams->count() >= $maxExamsPerDay) {
            $warnings[] = sprintf(
                'Surcharge journalière : ce groupe a déjà %d épreuves prévues le %s (maximum recommandé : %d/jour).',
                $sameDayGroupExams->count(),
                $start->format('d/m/Y'),
                $maxExamsPerDay
            );
        }

        foreach ($sameDayGroupExams as $other) {
            if (! $other->start_time) {
                continue;
            }
            $otherStart = Carbon::parse($start->toDateString().' '.$other->start_time);
            $otherEnd = $otherStart->copy()->addMinutes((int) ($other->duration_minutes ?: 120));

            // Non-overlapping but too close (< min gap turnaround)
            if ($end->lte($otherStart)) {
                $gap = $end->diffInMinutes($otherStart);
                if ($gap < $minGapMinutes) {
                    $warnings[] = sprintf(
                        'Battement insuffisant (%d min) avant %s (%s). Minimum recommandé : %d min.',
                        $gap,
                        $other->module?->name ?? 'l’épreuve suivante',
                        $otherStart->format('H:i'),
                        $minGapMinutes
                    );
                }
            } elseif ($otherEnd->lte($start)) {
                $gap = $otherEnd->diffInMinutes($start);
                if ($gap < $minGapMinutes) {
                    $warnings[] = sprintf(
                        'Battement insuffisant (%d min) après %s (fin %s). Minimum recommandé : %d min.',
                        $gap,
                        $other->module?->name ?? 'l’épreuve précédente',
                        $otherEnd->format('H:i'),
                        $minGapMinutes
                    );
                }
            }
        }

        return $warnings;
    }

    /**
     * Checks if a professor exceeds 6 hours of normal teaching on a given day_of_week.
     */
    public function checkProfessorDailyLoad(int $professorId, int $dayOfWeek, string $startTime, string $endTime, ?int $excludeScheduleId = null): ?string
    {
        $newStart = Carbon::parse('2026-01-01 '.$startTime);
        $newEnd = Carbon::parse('2026-01-01 '.$endTime);
        $newMinutes = max(0, $newStart->diffInMinutes($newEnd, false));

        $existing = Schedule::where('professor_id', $professorId)
            ->where('day_of_week', $dayOfWeek)
            ->where('is_active', true)
            ->when($excludeScheduleId, fn ($q) => $q->whereKeyNot($excludeScheduleId))
            ->get(['start_time', 'end_time']);

        $totalMinutes = $newMinutes;
        foreach ($existing as $sched) {
            if ($sched->start_time && $sched->end_time) {
                $s = Carbon::parse('2026-01-01 '.$sched->start_time);
                $e = Carbon::parse('2026-01-01 '.$sched->end_time);
                $totalMinutes += max(0, $s->diffInMinutes($e, false));
            }
        }

        $maxProfHours = (float) (app(ExamPolicyService::class)->get()['max_proctor_hours_per_day'] ?? 6);
        $maxProfMinutes = (int) round($maxProfHours * 60);

        if ($totalMinutes > $maxProfMinutes) {
            $hours = round($totalMinutes / 60, 1);

            return "Charge journalière élevée : cet enseignant atteint {$hours}h de cours sur cette journée (seuil recommandé : {$maxProfHours}h/jour).";
        }

        return null;
    }

    /**
     * Broadcasts targeted In-App diff notifications to affected students & proctors when an exam changes.
     */
    public function notifyExamChange(Exam $exam, array $before, array $after): int
    {
        $changed = ($before['date'] ?? null) !== ($after['date'] ?? null)
            || ($before['start_time'] ?? null) !== ($after['start_time'] ?? null)
            || ($before['room'] ?? null) !== ($after['room'] ?? null);

        if (! $changed || ! Schema::hasTable('notifications')) {
            return 0;
        }

        $exam->loadMissing('module');
        $moduleName = $exam->module?->name ?? 'Examen';
        $oldSummary = trim(($before['date'] ?? '—').' à '.($before['start_time'] ?? '—').' · '.($before['room'] ?? 'Salle'));
        $newSummary = trim(($after['date'] ?? '—').' à '.($after['start_time'] ?? '—').' · '.($after['room'] ?? 'Salle'));

        // Gather affected student user IDs (seated or group-registered)
        $studentIds = ExamSeating::where('exam_id', $exam->id)->pluck('student_id');
        if ($studentIds->isEmpty() && $exam->group_id) {
            $studentIds = StudentRegistration::where('group_id', $exam->group_id)->pluck('student_id');
        }
        $studentUserIds = $studentIds->isNotEmpty()
            ? Student::whereIn('id', $studentIds->unique())->pluck('user_id')->filter()->unique()
            : collect();

        $proctorUserIds = ExamSurveillance::where('exam_id', $exam->id)->pluck('professor_id')->filter()->unique();

        $now = now();
        $rows = [];
        foreach ($studentUserIds as $uid) {
            $rows[] = [
                'id' => Str::uuid()->toString(),
                'type' => 'App\\Notifications\\SystemNotification',
                'notifiable_type' => 'App\\Models\\User',
                'notifiable_id' => (int) $uid,
                'data' => json_encode([
                    'title' => "Changement d'horaire/salle — {$moduleName}",
                    'message' => "{$oldSummary} ➔ {$newSummary}",
                    'type' => 'exam_rescheduled',
                    'action_url' => '/student/convocations',
                ]),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        foreach ($proctorUserIds as $uid) {
            $rows[] = [
                'id' => Str::uuid()->toString(),
                'type' => 'App\\Notifications\\SystemNotification',
                'notifiable_type' => 'App\\Models\\User',
                'notifiable_id' => (int) $uid,
                'data' => json_encode([
                    'title' => "Modification de surveillance — {$moduleName}",
                    'message' => "{$oldSummary} ➔ {$newSummary}",
                    'type' => 'exam_rescheduled',
                    'action_url' => '/professor/proctoring',
                ]),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (empty($rows)) {
            return 0;
        }

        try {
            foreach (array_chunk($rows, 200) as $chunk) {
                DB::table('notifications')->insert($chunk);
            }
        } catch (\Throwable $e) {
            Log::warning('Exam change diff notification failed: '.$e->getMessage());

            return 0;
        }

        return count($rows);
    }
}
