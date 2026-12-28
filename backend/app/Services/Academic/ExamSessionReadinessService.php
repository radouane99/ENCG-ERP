<?php

namespace App\Services\Academic;

use App\Models\ExamIncident;
use App\Models\ExamSeating;
use App\Models\ExamSession;
use App\Models\ExamSurveillance;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ExamSessionReadinessService
{
    public function inspect(ExamSession $session): array
    {
        app(ExamWorkflowGuard::class)->session($session);
        $exams = $session->exams()->with('room')->withCount(['seatings', 'surveillances'])->get();
        $ids = $exams->pluck('id');
        $moduleIds = $exams->pluck('module_id')->filter()->unique()->values();

        $openAppeals = 0;
        if (Schema::hasTable('grade_appeals')) {
            $appealsQuery = DB::table('grade_appeals')
                ->whereIn('status', ['submitted', 'pending', 'under_review']);

            if (Schema::hasColumn('grade_appeals', 'deleted_at')) {
                $appealsQuery->whereNull('deleted_at');
            }

            if (Schema::hasColumn('grade_appeals', 'exam_id') && $ids->isNotEmpty()) {
                $appealsQuery->whereIn('exam_id', $ids);
                $openAppeals = $appealsQuery->count();
            } elseif (Schema::hasColumn('grade_appeals', 'module_id') && $moduleIds->isNotEmpty()) {
                $appealsQuery->whereIn('module_id', $moduleIds);
                $openAppeals = $appealsQuery->count();
            } elseif ($ids->isNotEmpty()) {
                $openAppeals = $appealsQuery->count();
            }
        }

        $pendingRetakes = 0;
        if (Schema::hasTable('resit_eligibilities')) {
            $pendingRetakes = DB::table('resit_eligibilities')
                ->where('academic_year_id', $session->academic_year_id)
                ->whereIn('status', ['En attente', 'eligible', 'pending'])
                ->when($moduleIds->isNotEmpty(), fn ($q) => $q->whereIn('module_id', $moduleIds))
                ->count();
        } elseif (Schema::hasTable('retake_requests')) {
            $pendingRetakes = DB::table('retake_requests')
                ->whereIn('status', ['En attente', 'pending'])
                ->count();
        }

        return [
            'session_id' => $session->id,
            'name' => $session->name,
            'is_active' => $session->is_active,
            'is_locked' => $session->is_locked,
            'exams' => $exams->count(),
            'without_room' => $exams->filter(fn ($exam) => ! $exam->room || ! $exam->room->is_available)->count(),
            'without_candidates' => $exams->where('seatings_count', 0)->count(),
            'without_proctors' => $exams->where('surveillances_count', 0)->count(),
            'candidates' => ExamSeating::whereIn('exam_id', $ids)->count(),
            'emails_sent' => ExamSeating::whereIn('exam_id', $ids)->whereNotNull('sent_at')->count(),
            'attendance_recorded' => ExamSeating::whereIn('exam_id', $ids)->whereIn('status', ['present', 'absent', 'late'])->count(),
            'confirmed_proctors' => ExamSurveillance::whereIn('exam_id', $ids)->whereNotNull('confirmed_at')->count(),
            'signed_proctors' => ExamSurveillance::whereIn('exam_id', $ids)->whereNotNull('signed_at')->count(),
            'total_proctors' => ExamSurveillance::whereIn('exam_id', $ids)->count(),
            'pending_incidents' => ExamIncident::whereIn('exam_id', $ids)->whereNotIn('status', ['resolved', 'dismissed'])->count(),
            'published_grades_exams' => $exams->where('grades_published', true)->count(),
            'open_appeals' => $openAppeals,
            'pending_retakes' => $pendingRetakes,
            'locked_exams' => $exams->where('is_locked', true)->count(),
        ];
    }
}
