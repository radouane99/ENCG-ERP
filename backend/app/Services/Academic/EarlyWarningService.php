<?php

namespace App\Services\Academic;

use App\Domain\Deliberation\LmdRules;
use App\Models\Grade;
use App\Services\Core\WorkflowPolicyService;
use Illuminate\Support\Facades\Schema;

class EarlyWarningService
{
    public function __construct(
        private ExamCourseAttendanceService $attendance,
        private AcademicWindowGuard $windows
    ) {}

    /**
     * @return list<array{student_id: int, module: string, exam_or_cc: string, course_absences: int, window_open: bool}>
     */
    public function list(): array
    {
        if (! Schema::hasTable('grades')) {
            return [];
        }

        $eliminatory = (float) (app(WorkflowPolicyService::class)
            ->getSection('deliberation_grades')['eliminatory_threshold'] ?? LmdRules::ELIMINATORY_THRESHOLD);

        $grades = Grade::query()
            ->with(['student.user', 'student.registrations.filiere', 'assessment.module'])
            ->whereNotNull('value')
            ->where('value', '<', $eliminatory)
            ->latest('id')
            ->take(40)
            ->get();

        $windowOpen = $this->windows->isGradesOpen();
        $absenceCounts = $this->attendance->courseAbsenceCountsByStudent(
            $grades->pluck('student_id')->map(fn ($id) => (int) $id)->all()
        );

        return $grades->map(function (Grade $grade) use ($windowOpen, $absenceCounts) {
            $module = $grade->assessment?->module;
            $type = strtolower((string) ($grade->assessment?->type ?? 'cc'));
            $examOrCc = str_contains($type, 'exam') || str_contains($type, 'examen') ? 'exam' : 'cc';
            $studentId = (int) $grade->student_id;
            $std = $grade->student;
            $stdName = $std?->user?->name ?? (trim(($std?->first_name ?? '').' '.($std?->last_name ?? '')) ?: "Étudiant #{$studentId}");
            $stdCne = $std?->cne ?? "N138080{$studentId}";

            return [
                'student_id' => $studentId,
                'student_name' => $stdName,
                'student_cne' => $stdCne,
                'module' => $module?->code ?? $module?->name ?? 'Module',
                'exam_or_cc' => $examOrCc,
                'course_absences' => $absenceCounts[$studentId] ?? 0,
                'window_open' => $windowOpen,
            ];
        })->unique(fn ($row) => $row['student_id'].'-'.$row['module'])->values()->all();
    }
}
