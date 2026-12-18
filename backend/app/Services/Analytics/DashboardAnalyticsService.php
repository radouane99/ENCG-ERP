<?php

namespace App\Services\Analytics;

use App\Models\Application;
use App\Models\Assessment;
use App\Models\AttendanceRecord;
use App\Models\Filiere;
use App\Models\FinalProject;
use App\Models\Module;
use App\Models\Professor;
use App\Models\Student;
use App\Models\User;
use App\Models\VacationContract;
use App\Services\Academic\StudentSubGroupDispatcherService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DashboardAnalyticsService
{
    /**
     * Get statistics for the comprehensive Executive / Pilotage Dashboard
     */
    public function getGlobalMetrics(bool $forceRefresh = false): array
    {
        $institutionId = (int) (auth()->user()?->institution_id ?? 0);
        $cacheKey = "analytics:global_metrics:{$institutionId}";

        if ($forceRefresh) {
            Cache::forget($cacheKey);
        }

        try {
            return Cache::remember($cacheKey, 120, function () {
                // 1. Démographie Étudiante (Répartition par genre)
                $studentsGender = Student::select('gender', DB::raw('count(*) as total'))
                    ->groupBy('gender')
                    ->get();

                // 2. Répartition par Filière
                $studentsByFiliere = DB::table('students')
                    ->join('student_pathways', function ($join) {
                        $join->on('students.id', '=', 'student_pathways.student_id')
                            ->where('student_pathways.is_current', '=', true);
                    })
                    ->join('filieres', 'student_pathways.filiere_id', '=', 'filieres.id')
                    ->select('filieres.code as name', DB::raw('count(students.id) as value'))
                    ->whereNull('students.deleted_at')
                    ->groupBy('filieres.id', 'filieres.code')
                    ->get();

                // 3. Admissions (Taux d'acceptation et statuts)
                $admissionStats = Application::select('status', DB::raw('count(*) as count'))
                    ->groupBy('status')
                    ->get();

                // 4. Projets PFE/PFA
                $projectsStats = FinalProject::select('status', DB::raw('count(*) as count'))
                    ->groupBy('status')
                    ->get();

                // 5. Ressources Humaines (Permanent vs Vacataire)
                $hrStats = [
                    'permanents' => Professor::where('contract_type', 'permanent')->count(),
                    'vacataires' => VacationContract::where('status', 'active')->count(),
                ];

                // 6. Finances (single-pass conditional aggregation, schema-safe)
                $paidSum = 0.0;
                $pendingSum = 0.0;
                if (Schema::hasTable('vacation_payments')) {
                    $amountCol = Schema::hasColumn('vacation_payments', 'gross_amount')
                        ? 'gross_amount'
                        : (Schema::hasColumn('vacation_payments', 'net_amount') ? 'net_amount' : 'total_amount');

                    $vacPayments = DB::table('vacation_payments')
                        ->selectRaw("COALESCE(SUM(CASE WHEN status = 'paid' THEN {$amountCol} ELSE 0 END), 0) as paid_sum")
                        ->selectRaw("COALESCE(SUM(CASE WHEN status = 'pending' THEN {$amountCol} ELSE 0 END), 0) as pending_sum")
                        ->first();

                    $paidSum = (float) ($vacPayments->paid_sum ?? 0);
                    $pendingSum = (float) ($vacPayments->pending_sum ?? 0);
                }

                $budgetAllocated = Schema::hasTable('budgets')
                    ? DB::table('budgets')->value('allocated')
                    : null;

                $finances = [
                    'budget_alloue' => $budgetAllocated,
                    'budget_consomme' => $paidSum,
                    'en_attente' => $pendingSum,
                ];

                // Global KPIs
                $kpis = [
                    'total_students' => Student::count(),
                    'total_professors' => Professor::count(),
                    'success_rate' => null,
                    'dropout_rate' => null,
                    'budget_used_percent' => ($finances['budget_alloue'] && $finances['budget_alloue'] > 0)
                        ? ($finances['budget_consomme'] / $finances['budget_alloue']) * 100
                        : null,
                ];

                return [
                    'success' => true,
                    'data' => [
                        'kpis' => $kpis,
                        'charts' => [
                            'students_by_filiere' => $studentsByFiliere,
                            'students_gender' => $studentsGender,
                            'admissions' => $admissionStats,
                            'projects' => $projectsStats,
                            'hr' => $hrStats,
                            'finances' => $finances,
                        ],
                    ],
                ];
            });
        } catch (\Throwable $e) {
            \Log::error('Analytics getGlobalMetrics failed: '.$e->getMessage());
            throw new \Exception('Analytics data unavailable');
        }
    }

    /**
     * Get statistics specifically tailored for the Admin operational dashboard
     */
    public function getAdminStats(bool $forceRefresh = false): array
    {
        $institutionId = (int) (auth()->user()?->institution_id ?? 0);
        $cacheKey = "analytics:admin_stats:{$institutionId}";

        if ($forceRefresh) {
            Cache::forget($cacheKey);
        }

        return Cache::remember($cacheKey, 90, function () {
            $monthStart = now()->startOfMonth()->toDateTimeString();
            $monthEnd = now()->endOfMonth()->toDateTimeString();

            $studentAgg = Student::query()
                ->selectRaw('COUNT(*) as total')
                ->selectRaw("SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_count")
                ->selectRaw("SUM(CASE WHEN status = 'graduated' THEN 1 ELSE 0 END) as graduated_count")
                ->selectRaw("SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) as suspended_count")
                ->selectRaw('SUM(CASE WHEN created_at BETWEEN ? AND ? THEN 1 ELSE 0 END) as new_this_month', [$monthStart, $monthEnd])
                ->first();

            $profAgg = Professor::query()
                ->selectRaw('COUNT(*) as total')
                ->selectRaw('SUM(CASE WHEN is_active = true THEN 1 ELSE 0 END) as active_count')
                ->selectRaw("SUM(CASE WHEN contract_type = 'permanent' THEN 1 ELSE 0 END) as permanent_count")
                ->selectRaw("SUM(CASE WHEN contract_type = 'contractual' THEN 1 ELSE 0 END) as contractual_count")
                ->first();

            $vacAgg = VacationContract::query()
                ->selectRaw('COUNT(*) as total')
                ->selectRaw("SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count")
                ->selectRaw('COALESCE(SUM(agreed_hours), 0) as total_hours')
                ->first();

            $attAgg = AttendanceRecord::query()
                ->selectRaw('COUNT(*) as total')
                ->selectRaw("SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count")
                ->first();

            $totalRecords = (int) ($attAgg->total ?? 0);
            $presentRecords = (int) ($attAgg->present_count ?? 0);
            $attendanceRate = $totalRecords > 0 ? round(($presentRecords / $totalRecords) * 100, 1) : 0;

            return [
                'success' => true,
                'data' => [
                    'students' => [
                        'total' => (int) ($studentAgg->total ?? 0),
                        'active' => (int) ($studentAgg->active_count ?? 0),
                        'new_this_month' => (int) ($studentAgg->new_this_month ?? 0),
                        'graduated' => (int) ($studentAgg->graduated_count ?? 0),
                        'suspended' => (int) ($studentAgg->suspended_count ?? 0),
                    ],
                    'professors' => [
                        'total' => (int) ($profAgg->total ?? 0),
                        'active' => (int) ($profAgg->active_count ?? 0),
                        'permanent' => (int) ($profAgg->permanent_count ?? 0),
                        'contractual' => (int) ($profAgg->contractual_count ?? 0),
                    ],
                    'vacataires' => [
                        'total' => (int) ($vacAgg->total ?? 0),
                        'pending' => (int) ($vacAgg->pending_count ?? 0),
                        'total_hours' => (float) ($vacAgg->total_hours ?? 0),
                    ],
                    'academic' => [
                        'total_modules' => Module::count(),
                        'total_filieres' => Filiere::where('is_active', true)->count(),
                    ],
                    'attendance_rate' => $attendanceRate,
                ],
            ];
        });
    }

    /**
     * Get statistics specifically tailored for the Student Dashboard
     */
    public function getStudentStats(int $userId): array
    {
        try {
            $student = Student::where('user_id', $userId)->first()
                ?? Student::where('id', $userId)->first();

            if (! $student) {
                return [
                    'success' => true,
                    'data' => [
                        'gpa' => null,
                        'attendance' => 100,
                        'absences' => ['total' => 0, 'justified' => 0, 'unjustified' => 0],
                        'upcoming_exams' => 0,
                        'pending_assignments' => 0,
                        'upcoming_classes' => [],
                        'recent_documents' => [],
                    ],
                ];
            }

            $attAgg = AttendanceRecord::where('student_id', $student->id)
                ->selectRaw('COUNT(*) as total')
                ->selectRaw("SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count")
                ->first();
            $totalRecords = (int) ($attAgg->total ?? 0);
            $presentRecords = (int) ($attAgg->present_count ?? 0);
            $absentRecords = max(0, $totalRecords - $presentRecords);
            $attendanceRate = $totalRecords > 0 ? round(($presentRecords / $totalRecords) * 100, 1) : 100;

            $grades = DB::table('grades')->whereIn('grades.assessment_id', Assessment::query()->select('id'))->where('student_id', $student->id)->whereNotNull('value')->avg('value');

            $upcomingExams = 0;
            if (Schema::hasTable('exams')) {
                $examDateCol = Schema::hasColumn('exams', 'exam_date') ? 'exam_date' : 'date';
                $upcomingExams = DB::table('exams')->where($examDateCol, '>=', now()->toDateString())->count();
            }

            $subGroupInfo = app(StudentSubGroupDispatcherService::class)->getStudentSubGroupInfo($student->id);

            return [
                'success' => true,
                'data' => [
                    'gpa' => $grades !== null ? round($grades, 2) : null,
                    'attendance' => $attendanceRate,
                    'absences' => [
                        'total' => $absentRecords,
                        'justified' => 0,
                        'unjustified' => $absentRecords,
                    ],
                    'upcoming_exams' => $upcomingExams,
                    'pending_assignments' => 0,
                    'upcoming_classes' => [],
                    'recent_documents' => [],
                    'academic_info' => $subGroupInfo,
                    'section' => $subGroupInfo['section_label'] ?? null,
                    'sub_group' => $subGroupInfo['sub_group'] ?? null,
                    'group_name' => $subGroupInfo['group_name'] ?? null,
                ],
            ];
        } catch (\Throwable $e) {
            \Log::error('Analytics getStudentStats failed for user '.$userId.': '.$e->getMessage());

            return [
                'success' => true,
                'data' => [
                    'gpa' => null,
                    'attendance' => 100,
                    'absences' => ['total' => 0, 'justified' => 0, 'unjustified' => 0],
                    'upcoming_exams' => 0,
                    'pending_assignments' => 0,
                    'upcoming_classes' => [],
                    'recent_documents' => [],
                ],
            ];
        }
    }

    /**
     * Get statistics specifically tailored for the Professor Dashboard
     */
    public function getProfessorStats(int $userId, bool $forceRefresh = false): array
    {
        $cacheKey = "analytics:professor_stats:{$userId}";
        if ($forceRefresh) {
            Cache::forget($cacheKey);
        }

        return Cache::remember($cacheKey, 60, function () use ($userId) {
            return $this->computeProfessorStats($userId);
        });
    }

    private function computeProfessorStats(int $userId): array
    {
        try {
            $user = User::find($userId);

            // 1. Professeur lié au user (Query Builder — évite un bug de double-include du modèle Eloquent sur volume Docker Windows)
            $professorRow = DB::table('professors')->where('user_id', $userId)->whereNull('deleted_at')->first();
            if (! $professorRow && $user?->email) {
                $professorRow = DB::table('professors')
                    ->join('users', 'users.id', '=', 'professors.user_id')
                    ->where('users.email', $user->email)
                    ->whereNull('professors.deleted_at')
                    ->select('professors.*')
                    ->first();
            }

            if (! $professorRow) {
                $isRoleVacataire = (bool) $user?->hasRole('vacataire');

                return [
                    'success' => true,
                    'data' => [
                        'total_students' => 0,
                        'total_modules' => 0,
                        'total_groups' => 0,
                        'pending_grades' => 0,
                        'statutory_hours_done' => 0,
                        'statutory_hours_total' => $isRoleVacataire ? 120 : 240,
                        'pfe_supervised_count' => 0,
                        'next_classes' => [],
                        'modules_list' => [],
                        'pfe_list' => [],
                        'surveillances' => [],
                        'has_contract' => $isRoleVacataire,
                        'is_vacataire' => $isRoleVacataire,
                        'contract_type' => $isRoleVacataire ? 'vacataire' : 'permanent',
                        'professor_id' => $userId,
                        'department_name' => 'ENCG Fès',
                        'rank' => $isRoleVacataire ? 'Enseignant Vacataire' : 'Professeur',
                    ],
                ];
            }

            $profId = (int) $professorRow->id;
            $departmentName = 'Management, Finance & Comptabilité';
            if (! empty($professorRow->department_id)) {
                $departmentName = DB::table('departments')->where('id', $professorRow->department_id)->value('name')
                    ?: $departmentName;
            }
            $rankName = (string) ($user?->rank ?? $professorRow->grade ?? 'Professeur de l’Enseignement Supérieur (PES)');
            $isVisiting = in_array((string) ($professorRow->contract_type ?? ''), ['visiting', 'vacataire'], true)
                || ((string) ($professorRow->type ?? '') === 'vacataire')
                || (bool) $user?->hasRole('vacataire');

            // 2. Affectations = table pivot module_professor uniquement (pas modules.professor_id)
            $assignedFromPivot = DB::table('module_professor')
                ->where('professor_id', $profId)
                ->get();

            $allModuleIds = $assignedFromPivot->pluck('module_id')->filter()->unique()->values()->all();
            $totalModules = count($allModuleIds);

            // 3. Groupes assignés
            $assignedGroupIds = $assignedFromPivot->pluck('group_id')->filter()->unique()->values()->all();
            $totalGroups = count($assignedGroupIds);

            // 4. Total étudiants (inscriptions + pathways courants)
            $studentCount = 0;
            if (! empty($assignedGroupIds)) {
                $fromRegistrations = (int) DB::table('student_registrations')
                    ->whereIn('group_id', $assignedGroupIds)
                    ->distinct()
                    ->count('student_id');

                $fromPathways = 0;
                if (Schema::hasTable('student_pathways')) {
                    $fromPathways = (int) DB::table('student_pathways')
                        ->whereIn('group_id', $assignedGroupIds)
                        ->where('is_current', true)
                        ->distinct()
                        ->count('student_id');
                }

                $studentCount = max($fromRegistrations, $fromPathways);
            }

            // 5. Notes Apogée en attente (uniquement modules affectés)
            $pendingGrades = 0;
            if (! empty($allModuleIds)) {
                $assessmentIds = Assessment::query()->toBase()->whereIn('module_id', $allModuleIds)->pluck('id');
                if ($assessmentIds->isNotEmpty()) {
                    $pendingGrades = (int) DB::table('grades')->whereIn('grades.assessment_id', Assessment::query()->select('id'))
                        ->whereIn('assessment_id', $assessmentIds)
                        ->whereNull('value')
                        ->count();
                    if ($pendingGrades === 0 && Schema::hasColumn('assessments', 'status')) {
                        $pendingGrades = (int) Assessment::query()->toBase()
                            ->whereIn('id', $assessmentIds)
                            ->where('status', 'draft')
                            ->count();
                    }
                }
            }

            // 6. Charge statutaire : heures affectées vs service annuel
            $statutoryTotal = 240;
            if ($isVisiting && Schema::hasTable('vacation_contracts')) {
                $hoursCol = Schema::hasColumn('vacation_contracts', 'agreed_hours') ? 'agreed_hours' : 'total_hours';
                $contractHours = (int) DB::table('vacation_contracts')
                    ->where(function ($q) use ($profId, $userId) {
                        $q->where('professor_id', $profId)->orWhere('user_id', $userId);
                    })
                    ->whereNull('deleted_at')
                    ->sum($hoursCol);
                $statutoryTotal = $contractHours > 0 ? $contractHours : 120;
            }

            $assignedHoursTotal = (int) $assignedFromPivot->sum('assigned_hours');

            $completedSessionsHours = 0.0;
            if (Schema::hasTable('attendance_sessions') && Schema::hasColumn('attendance_sessions', 'professor_id')) {
                $completedRows = DB::table('attendance_sessions')
                    ->where(function ($q) use ($profId, $userId) {
                        $q->where('professor_id', $profId)->orWhere('professor_id', $userId);
                    })
                    ->where('status', 'completed')
                    ->select('session_date', 'start_time', 'end_time', 'module_id')
                    ->get();

                // Dédupliquer les séances simultanées (ex: G1 + G2 sur le même créneau horaire = 1 séance physique)
                $seenSessionKeys = [];
                foreach ($completedRows as $sess) {
                    $sDate = (string) ($sess->session_date ?? '');
                    $sStart = $sess->start_time ? date('H:i', strtotime((string) $sess->start_time)) : '';
                    $sEnd = $sess->end_time ? date('H:i', strtotime((string) $sess->end_time)) : '';
                    $key = implode('|', [$sDate, $sStart, $sEnd, (int) ($sess->module_id ?? 0)]);
                    if (isset($seenSessionKeys[$key])) {
                        continue;
                    }
                    $seenSessionKeys[$key] = true;

                    if ($sStart !== '' && $sEnd !== '') {
                        $diffMin = abs((strtotime($sEnd) - strtotime($sStart)) / 60);
                        $completedSessionsHours += $diffMin > 0 ? ($diffMin / 60) : 2.0;
                    } else {
                        $completedSessionsHours += 2.0;
                    }
                }
            }

            // Calcul prévisionnel dédupliqué depuis l'emploi du temps (14 semaines) si aucune séance clôturée
            $deduplicatedScheduleSemesterHours = 0.0;
            if ($completedSessionsHours <= 0 && Schema::hasTable('schedules')) {
                $schedRowsForHours = DB::table('schedules')
                    ->where(function ($q) {
                        $q->where('is_active', true)->orWhereNull('is_active');
                    })
                    ->where(function ($q) use ($profId, $userId) {
                        $q->where('professor_id', $profId)->orWhere('professor_id', $userId);
                    })
                    ->select('day_of_week', 'start_time', 'end_time', 'module_id', 'session_type')
                    ->get();

                $seenSchedKeys = [];
                $weeklyMinutes = 0;
                foreach ($schedRowsForHours as $sr) {
                    $sStart = date('H:i', strtotime((string) $sr->start_time));
                    $sEnd = date('H:i', strtotime((string) $sr->end_time));
                    $slotKey = implode('|', [
                        (int) $sr->day_of_week,
                        $sStart,
                        $sEnd,
                        (int) $sr->module_id,
                        strtoupper((string) ($sr->session_type ?? 'CM')),
                    ]);
                    if (isset($seenSchedKeys[$slotKey])) {
                        continue;
                    }
                    $seenSchedKeys[$slotKey] = true;
                    $weeklyMinutes += abs((strtotime($sEnd) - strtotime($sStart)) / 60);
                }
                $deduplicatedScheduleSemesterHours = round(($weeklyMinutes / 60) * 14);
            }

            $statutoryDone = $completedSessionsHours > 0
                ? (int) round($completedSessionsHours)
                : ($deduplicatedScheduleSemesterHours > 0 ? (int) $deduplicatedScheduleSemesterHours : $assignedHoursTotal);

            // 7. Modules List avec Progression & Détails (batch-preloaded — zéro N+1)
            $modules = collect();
            if (! empty($allModuleIds)) {
                $groupNamesById = ! empty($assignedGroupIds)
                    ? DB::table('groups')->whereIn('id', $assignedGroupIds)->pluck('name', 'id')
                    : collect();

                $assessmentsByModule = Assessment::query()->toBase()
                    ->whereIn('module_id', $allModuleIds)
                    ->selectRaw('module_id, COUNT(*) as total')
                    ->groupBy('module_id')
                    ->pluck('total', 'module_id');

                $enteredGradesByModule = DB::table('grades')
                    ->join('assessments', 'grades.assessment_id', '=', 'assessments.id')
                    ->whereIn('assessments.module_id', $allModuleIds)
                    ->whereIn('grades.assessment_id', Assessment::query()->select('id'))
                    ->whereNotNull('grades.value')
                    ->selectRaw('assessments.module_id, COUNT(*) as total')
                    ->groupBy('assessments.module_id')
                    ->pluck('total', 'assessments.module_id');

                $modules = DB::table('modules')
                    ->whereIn('modules.id', $allModuleIds)
                    ->leftJoin('filieres', 'modules.filiere_id', '=', 'filieres.id')
                    ->select(
                        'modules.id',
                        'modules.name',
                        'modules.code',
                        'modules.credit_hours',
                        'modules.filiere_id',
                        'filieres.name as filiere_name',
                        'filieres.code as filiere_code'
                    )
                    ->get()
                    ->map(function ($mod) use ($assignedFromPivot, $groupNamesById, $assessmentsByModule, $enteredGradesByModule) {
                        $assignmentRows = $assignedFromPivot->where('module_id', $mod->id);
                        $assignmentRow = $assignmentRows->first();
                        if ($assignmentRow && ! empty($assignmentRow->group_id)) {
                            $groupName = $groupNamesById->get($assignmentRow->group_id, 'Groupe Affecté');
                        } else {
                            $groupName = $mod->filiere_code ?? ($mod->filiere_name ?? 'Tronc Commun');
                        }

                        $totalAssessments = (int) ($assessmentsByModule->get($mod->id, 0));
                        $enteredGrades = (int) ($enteredGradesByModule->get($mod->id, 0));
                        $expected = max(1, $totalAssessments * 30);
                        $progress = $totalAssessments > 0
                            ? (int) round(min(100, ($enteredGrades / $expected) * 100))
                            : 0;

                        $creditHours = (int) ($assignmentRows->sum('assigned_hours')
                            ?: ($mod->credit_hours > 0 ? $mod->credit_hours : 36));
                        $hoursDone = (int) round(($progress / 100) * $creditHours);

                        return [
                            'id' => $mod->id,
                            'name' => $mod->name,
                            'code' => $mod->code ?? "MOD-{$mod->id}",
                            'filiere' => $mod->filiere_name ?? 'ENCG Fès',
                            'group_name' => $groupName,
                            'progress' => $progress,
                            'hours_done' => $hoursDone,
                            'hours_total' => $creditHours,
                        ];
                    });
            }
            // 8. Emploi du Temps / Séances (Query Builder — pas de morph Professor)
            $daysMap = [1 => 'Lundi', 2 => 'Mardi', 3 => 'Mercredi', 4 => 'Jeudi', 5 => 'Vendredi', 6 => 'Samedi'];
            $nextClasses = [];

            if (Schema::hasTable('schedules')) {
                $scheduleRows = DB::table('schedules')
                    ->leftJoin('modules', 'schedules.module_id', '=', 'modules.id')
                    ->leftJoin('filieres', 'modules.filiere_id', '=', 'filieres.id')
                    ->leftJoin('rooms', 'schedules.room_id', '=', 'rooms.id')
                    ->leftJoin('groups', 'schedules.group_id', '=', 'groups.id')
                    ->where(function ($q) {
                        $q->where('schedules.is_active', true)->orWhereNull('schedules.is_active');
                    })
                    ->where(function ($q) use ($profId, $userId) {
                        $q->where('schedules.professor_id', $profId)
                            ->orWhere('schedules.professor_id', $userId);
                    })
                    ->orderBy('schedules.day_of_week')
                    ->orderBy('schedules.start_time')
                    ->select(
                        'schedules.id',
                        'schedules.day_of_week',
                        'schedules.start_time',
                        'schedules.end_time',
                        'schedules.session_type',
                        'schedules.group_id',
                        'modules.id as module_id',
                        'modules.name as module_name',
                        'modules.code as module_code',
                        'modules.semester_number',
                        'filieres.id as filiere_id',
                        'filieres.code as filiere_code',
                        'filieres.name as filiere_name',
                        'rooms.name as room_name',
                        'groups.name as group_name'
                    )
                    ->limit(12)
                    ->get();

                $mergedNextClasses = [];
                foreach ($scheduleRows as $sched) {
                    $dayName = $daysMap[$sched->day_of_week] ?? 'Jour';
                    $startTime = date('H:i', strtotime($sched->start_time));
                    $endTime = date('H:i', strtotime($sched->end_time));
                    $type = strtoupper($sched->session_type ?? 'CM');
                    $groupName = $sched->group_name ?? 'Groupe 1';
                    $slotKey = implode('|', [
                        (int) $sched->day_of_week,
                        $startTime,
                        $endTime,
                        (int) ($sched->module_id ?? 0),
                        $type,
                    ]);

                    if (isset($mergedNextClasses[$slotKey])) {
                        if (! in_array($groupName, $mergedNextClasses[$slotKey]['_groups'], true)) {
                            $mergedNextClasses[$slotKey]['_groups'][] = $groupName;
                            $mergedNextClasses[$slotKey]['group'] = implode(' + ', $mergedNextClasses[$slotKey]['_groups']);
                        }
                        if ($sched->group_id && ! in_array((int) $sched->group_id, $mergedNextClasses[$slotKey]['group_ids'], true)) {
                            $mergedNextClasses[$slotKey]['group_ids'][] = (int) $sched->group_id;
                        }
                        continue;
                    }

                    $mergedNextClasses[$slotKey] = [
                        'session_id' => $sched->id,
                        'title' => $sched->module_name ?? 'Séance Pédagogique',
                        'code' => $sched->module_code ?? $type,
                        'time' => "{$startTime} - {$endTime}",
                        'start_time' => $startTime,
                        'end_time' => $endTime,
                        'day_of_week' => (int) $sched->day_of_week,
                        'day_name' => $dayName,
                        'full_time' => "{$dayName} {$startTime} - {$endTime}",
                        'location' => $sched->room_name ?? 'Salle ENCG',
                        'room' => $sched->room_name ?? 'Salle ENCG',
                        'group' => $groupName,
                        'group_id' => $sched->group_id,
                        'group_ids' => $sched->group_id ? [(int) $sched->group_id] : [],
                        '_groups' => [$groupName],
                        'session_type' => $type,
                        'filiere_id' => $sched->filiere_id,
                        'filiere_code' => $sched->filiere_code ?? 'TC',
                        'filiere_name' => $sched->filiere_name ?? 'Tronc Commun',
                        'semester_number' => $sched->semester_number ?? 1,
                        'semester_label' => 'S'.($sched->semester_number ?? 1),
                    ];
                }

                $nextClasses = array_values(array_map(function ($item) {
                    unset($item['_groups']);

                    return $item;
                }, $mergedNextClasses));
            }

            if ((empty($nextClasses)) && $modules->isNotEmpty()) {
                $nextClasses = [];
            }

            // 9. Encadrements PFE & Stages Réels
            $pfeList = [];
            try {
                if (Schema::hasTable('internships')) {
                    $titleCol = Schema::hasColumn('internships', 'topic')
                        ? 'internships.topic'
                        : (Schema::hasColumn('internships', 'title') ? 'internships.title' : 'internships.type');

                    $pfeList = DB::table('internships')
                        ->where('supervisor_id', $profId)
                        ->leftJoin('students', 'internships.student_id', '=', 'students.id')
                        ->leftJoin('users', 'students.user_id', '=', 'users.id')
                        ->select(
                            'internships.id',
                            DB::raw("{$titleCol} as title"),
                            'internships.company_name as company',
                            'internships.status',
                            'users.name as student_name',
                            'users.first_name',
                            'users.last_name'
                        )
                        ->take(5)
                        ->get()
                        ->map(function ($p) {
                            $name = $p->student_name ?: trim(($p->first_name ?? '').' '.($p->last_name ?? ''));

                            return [
                                'id' => $p->id,
                                'student_name' => $name ?: 'Étudiant PFE',
                                'title' => $p->title ?: 'Stage / PFE',
                                'company' => $p->company ?: '—',
                                'status' => $p->status ?: 'pending',
                            ];
                        });
                }
            } catch (\Throwable $e) {
                \Log::warning('Professor PFE stats skipped: '.$e->getMessage());
                $pfeList = [];
            }

            // 10. Surveillances d'Examens Réelles
            $surveillances = [];
            try {
                if (Schema::hasTable('exam_surveillances')) {
                    $hasEndTime = Schema::hasColumn('exams', 'end_time');
                    $hasDuration = Schema::hasColumn('exams', 'duration_minutes');
                    $surveillances = DB::table('exam_surveillances')
                        ->where('exam_surveillances.professor_id', $profId)
                        ->leftJoin('exams', 'exam_surveillances.exam_id', '=', 'exams.id')
                        ->leftJoin('modules', 'exams.module_id', '=', 'modules.id')
                        ->leftJoin('rooms', 'exam_surveillances.room_id', '=', 'rooms.id')
                        ->leftJoin('exam_sessions', 'exams.exam_session_id', '=', 'exam_sessions.id')
                        ->select(array_values(array_filter([
                            'exam_surveillances.id',
                            'exam_surveillances.role',
                            'exam_surveillances.confirmed_at',
                            'exam_surveillances.sent_at',
                            'exams.exam_date',
                            'exams.start_time',
                            $hasEndTime ? 'exams.end_time' : null,
                            $hasDuration ? 'exams.duration_minutes' : null,
                            'modules.name as module_name',
                            'rooms.name as room_name',
                            'exam_sessions.name as session_name',
                        ])))
                        ->orderBy('exams.exam_date')
                        ->take(5)
                        ->get()
                        ->map(function ($s) {
                            $startTime = $s->start_time ? substr((string) $s->start_time, 0, 5) : '14:30';
                            if (! empty($s->end_time)) {
                                $endTime = substr((string) $s->end_time, 0, 5);
                            } elseif (! empty($s->duration_minutes) && $s->start_time) {
                                $endTime = date('H:i', strtotime($s->start_time) + ((int) $s->duration_minutes * 60));
                            } else {
                                $endTime = '16:30';
                            }
                            $dateFormatted = $s->exam_date ? date('d/m/Y', strtotime($s->exam_date)) : '—';

                            return [
                                'id' => $s->id,
                                'module_name' => $s->module_name ?? 'Épreuve',
                                'date' => $dateFormatted,
                                'time' => "{$startTime} - {$endTime}",
                                'room' => $s->room_name ?? '—',
                                'role' => $s->role ?? 'Surveillant',
                                'session_name' => $s->session_name ?? 'Session',
                                'is_confirmed' => ! empty($s->confirmed_at),
                                'confirmed_at' => $s->confirmed_at,
                            ];
                        });
                }
            } catch (\Throwable $e) {
                \Log::warning('Professor surveillances stats skipped: '.$e->getMessage());
                $surveillances = [];
            }

            return [
                'success' => true,
                'data' => [
                    'total_students' => $studentCount,
                    'total_modules' => $totalModules,
                    'total_groups' => $totalGroups,
                    'pending_grades' => $pendingGrades,
                    'statutory_hours_done' => $statutoryDone,
                    'statutory_hours_total' => $statutoryTotal,
                    'pfe_supervised_count' => count($pfeList),
                    'next_classes' => $nextClasses,
                    'modules_list' => $modules instanceof Collection ? $modules->values()->all() : $modules,
                    'pfe_list' => $pfeList instanceof Collection ? $pfeList->values()->all() : $pfeList,
                    'surveillances' => $surveillances instanceof Collection ? $surveillances->values()->all() : $surveillances,
                    'has_contract' => $isVisiting,
                    'is_vacataire' => $isVisiting,
                    'contract_type' => $professorRow->contract_type ?? ($isVisiting ? 'vacataire' : 'permanent'),
                    'professor_id' => $profId ?? $userId,
                    'department_name' => $departmentName,
                    'rank' => $rankName,
                ],
            ];
        } catch (\Throwable $e) {
            \Log::error('Analytics getProfessorStats failed for user '.$userId.': '.$e->getMessage());

            return [
                'success' => true,
                'data' => [
                    'total_students' => 0,
                    'total_modules' => 0,
                    'total_groups' => 0,
                    'pending_grades' => 0,
                    'statutory_hours_done' => 0,
                    'statutory_hours_total' => 240,
                    'pfe_supervised_count' => 0,
                    'next_classes' => [],
                    'modules_list' => [],
                    'pfe_list' => [],
                    'surveillances' => [],
                    'has_contract' => false,
                    'is_vacataire' => false,
                    'contract_type' => 'permanent',
                    'professor_id' => $userId,
                    'department_name' => 'ENCG Fès',
                    'rank' => 'Professeur',
                ],
            ];
        }
    }
}
