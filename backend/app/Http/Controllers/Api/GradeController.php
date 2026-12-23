<?php

namespace App\Http\Controllers\Api;

use App\Actions\Exam\StoreBulkGradesAction;
use App\Domain\Deliberation\LmdRules;
use App\Exports\GradesExport;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGradeRequest;
use App\Imports\GradesImport;
use App\Mail\ModuleResultMail;
use App\Mail\StudentTranscriptMail;
use App\Models\AcademicYear;
use App\Models\Assessment;
use App\Models\AuditLog;
use App\Models\Filiere;
use App\Models\Grade;
use App\Models\Group;
use App\Models\Module;
use App\Models\ModuleProfessor;
use App\Models\ModulePvSignature;
use App\Models\ModuleValidation;
use App\Models\Professor;
use App\Models\Schedule;
use App\Models\Student;
use App\Models\StudentRegistration;
use App\Notifications\SystemNotification;
use App\Services\Academic\AcademicContext;
use App\Services\Academic\AcademicWindowGuard;
use App\Services\Academic\GradeService;
use App\Services\Document\WorkflowDocumentExportService;
use App\Services\Notification\NotificationDispatcherService;
use App\Services\Security\ClassroomAccessService;
use App\Services\Security\ProfessorAccessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Maatwebsite\Excel\Facades\Excel;

class GradeController extends Controller
{
    public function __construct(
        private GradeService $gradeService
    ) {}

    /**
     * Récupère les étudiants et leurs notes pour une évaluation.
     */
    public function getForAssessment(int $assessmentId, Request $request): JsonResponse
    {
        $this->authorize('viewAny', Grade::class);

        $assessment = Assessment::with('module')->findOrFail($assessmentId);
        $groupId = $request->query('group_id');
        app(ClassroomAccessService::class)->authorize($request->user(), $assessment->module, $groupId && is_numeric($groupId) ? Group::findOrFail($groupId) : null, write: true);
        $students = $this->gradeService->getRegisteredStudents($assessment->module, $groupId);
        $fraudIds = $this->gradeService->getFraudStudentIds($assessment->module);
        $isRattrapage = $this->gradeService->isRattrapageAssessment($assessment);
        $isExam = $this->gradeService->isExamAssessment($assessment);
        $assessmentSession = $isRattrapage ? 'rattrapage' : 'normale';
        $isSigned = $this->gradeService->isPvSigned($assessment->module_id, $assessmentSession, $groupId);

        $signatureQuery = ModulePvSignature::where('module_id', $assessment->module_id)
            ->where('session', $assessmentSession);
        if ($groupId !== null && ! in_array($groupId, ['all', '', 'undefined', 'null'], true) && is_numeric($groupId)) {
            $numericGroupId = (int) $groupId;
            $signatureQuery->where(function ($q) use ($numericGroupId) {
                $q->where('group_id', $numericGroupId)
                    ->orWhereNull('group_id');
            });
        }
        $signatureRecord = $signatureQuery->with('signer')->latest('signed_at')->first();

        $gradesByStudent = Grade::where('assessment_id', $assessment->id)
            ->whereIn('student_id', $students->pluck('id'))
            ->get()
            ->keyBy('student_id');

        $data = $students->map(function ($student) use ($gradesByStudent, $fraudIds, $isExam) {
            $grade = $gradesByStudent->get($student->id);

            $hasFraud = $this->gradeService->isStudentFraud($student->id, $fraudIds);
            // La fraude ne bloque à 0/20 QUE lors de l'examen. Pour les contrôles continus (CC), le prof garde l'accès.
            $isFraud = $hasFraud && $isExam;

            return [
                'student_id' => $student->id,
                'first_name' => $student->first_name,
                'last_name' => $student->last_name,
                'student_number' => $student->student_number,
                'apogee' => $student->cne ?? $student->student_number,
                'value' => $isFraud ? 0.0 : ($grade ? (float) $grade->value : null),
                'version' => (int) ($grade?->version ?? 0),
                'is_absent' => $isFraud ? false : ($grade ? (bool) $grade->absent : false),
                'is_fraud' => $isFraud,
                'has_exam_fraud' => $hasFraud,
            ];
        });

        $lockMessage = $this->gradeService->isExamLocked($assessment);
        $isLocked = ($isSigned && $isExam) || ($lockMessage !== null);

        return response()->json([
            'success' => true,
            'data' => $data,
            'is_locked' => $isLocked,
            'lock_reason' => $lockMessage,
            'is_module_pv_signed' => $isSigned,
            'is_exam' => $isExam,
            'signature' => $signatureRecord ? [
                'signed_by' => $signatureRecord->signer?->name ?? 'Enseignant',
                'signed_at' => $signatureRecord->signed_at?->toIso8601String(),
                'digital_seal' => $signatureRecord->digital_seal,
            ] : null,
        ]);
    }

    /**
     * Enregistre les notes en masse.
     */
    public function storeBulk(StoreGradeRequest $request, int $assessmentId): JsonResponse
    {
        $this->authorize('create', Grade::class);
        app(AcademicWindowGuard::class)->assertGradesOpen();

        $assessment = Assessment::with('module')->findOrFail($assessmentId);
        $user = $request->user();

        // Vérification verrouillage
        $lockMessage = $this->gradeService->isExamLocked($assessment);
        if ($lockMessage) {
            return response()->json(['message' => $lockMessage], 403);
        }

        $session = $this->gradeService->isRattrapageAssessment($assessment) ? 'rattrapage' : 'normale';
        $isAdmin = $user->hasAnyRole(['admin', 'institution_admin', 'super-admin']) || ($user->roles && $user->roles->contains('name', 'admin')) || ! empty($user->is_admin);

        // Vérification professeur assigné (seulement si non-admin)
        if (! $isAdmin && $user->roles && $user->roles->pluck('name')->intersect(['professor', 'vacataire'])->isNotEmpty()) {
            if (! $this->gradeService->isProfessorAssignedToModule($user->id, $assessment->module_id)) {
                return response()->json(['message' => 'Vous n\'êtes pas assigné à ce module.'], 403);
            }
        }

        // Vérification PV signé : Le verrouillage du PV ne bloque QUE les notes d'examen ! Les contrôles continus (CC) restent toujours éditables.
        if (! $isAdmin && $this->gradeService->isExamAssessment($assessment) && $this->gradeService->isPvSigned($assessment->module_id, $session, $request->input('group_id'))) {
            return response()->json([
                'message' => "Le Procès-Verbal d'examen ({$session}) est déjà signé. La modification des notes d'examen est verrouillée.",
            ], 403);
        }

        $validated = $request->validated();
        $allowed = $this->gradeService->getRegisteredStudents($assessment->module, $request->input('group_id'))->pluck('id')->all();
        foreach ($validated['grades'] as $row) {
            abort_unless(in_array($row['student_id'], $allowed), 422, 'Étudiant hors du contexte pédagogique.');
        }
        $fraudIds = $this->gradeService->getFraudStudentIds($assessment->module);

        $updatedCount = app(StoreBulkGradesAction::class)->execute(
            $assessment,
            $validated['grades'],
            $fraudIds,
            function ($oldGrade, $newValue, $newAbsent, $studentId, $assessment) use ($request) {
                $this->logGradeChange($oldGrade, $newValue, $newAbsent, $studentId, $assessment, $request);
            }
        );

        // Alerter automatiquement les étudiants concernés
        $studentIds = array_filter(array_column($validated['grades'], 'student_id'));
        if (! empty($studentIds)) {
            try {
                app(NotificationDispatcherService::class)->notifyStudentsGradePublished($assessment, $studentIds);
            } catch (\Throwable $e) {
                Log::warning('Failed notifying students of grades: '.$e->getMessage());
            }
        }

        return response()->json([
            'success' => true,
            'message' => "{$updatedCount} notes enregistrées avec succès.",
        ]);
    }

    /**
     * PV de module avec calculs complets.
     */
    public function getModulePv(Request $request, int $moduleId): JsonResponse
    {
        $this->authorize('viewAny', Grade::class);

        // 🛡️ RBAC : Un enseignant ne peut consulter que le PV de ses propres modules
        $user = $request->user();
        if ($user && $user->hasAnyRole(['professor', 'vacataire']) &&
            ! $user->hasAnyRole(['super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director', 'department-head', 'filiere-head'])) {
            $authorizedModuleIds = app(ProfessorAccessService::class)->getAuthorizedModuleIds($user);
            if (! $authorizedModuleIds->contains($moduleId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Accès restreint : Vous n’êtes affecté(e) qu’à vos propres modules d’enseignement. Le PV de ce module est réservé à son responsable ou à l’administration.',
                ], 403);
            }
        }

        $module = $this->workflowModule($request, $moduleId)->load('assessments');
        $groupId = $request->query('group_id');
        $session = $request->query('session', 'normale');
        if ($session === 'complet') {
            $session = 'totale';
        }

        $numericGroupId = null;
        if ($groupId && ! in_array($groupId, ['all', 'null', 'undefined', ''], true) && is_numeric($groupId)) {
            $numericGroupId = (int) $groupId;
        }

        $students = $this->gradeService->getRegisteredStudents($module, $groupId);
        $fraudIds = $this->gradeService->getFraudStudentIds($module);
        $justifiedExamAbsenceIds = $this->gradeService->getJustifiedExamAbsenceStudentIds($module);

        $normaleAssessments = $module->assessments->filter(
            fn ($a) => ! $this->gradeService->isRattrapageAssessment($a)
        );

        $rattrapageAssessment = $module->assessments->first(
            fn ($a) => $this->gradeService->isRattrapageAssessment($a)
        );

        $data = $students->map(function ($student) use ($module, $normaleAssessments, $rattrapageAssessment, $fraudIds, $justifiedExamAbsenceIds) {
            $isFraud = $this->gradeService->isStudentFraud($student->id, $fraudIds);

            // Charger toutes les notes de cet étudiant pour les évaluations du module
            $studentGrades = Grade::where('student_id', $student->id)
                ->whereIn('assessment_id', $module->assessments->pluck('id'))
                ->get();

            $isExamAbsent = $this->gradeService->hasOrdinaryExamAbsence($studentGrades, $normaleAssessments);
            $isExamAbsenceJustified = $isExamAbsent && in_array((int) $student->id, $justifiedExamAbsenceIds, true);

            $gradesDetail = [];
            $gradesSimple = [];

            foreach ($module->assessments as $assessment) {
                $g = $studentGrades->firstWhere('assessment_id', $assessment->id);
                $gradeVal = $g ? ($g->absent ? null : (float) $g->value) : null;
                $isAbsent = $g ? (bool) $g->absent : false;
                $isJustifiedCell = $isAbsent && $this->gradeService->isExamAssessment($assessment) && $isExamAbsenceJustified;

                $gradeObj = [
                    'value' => $gradeVal,
                    'is_absent' => $isAbsent,
                    'is_justified' => $isJustifiedCell,
                ];

                $gradesDetail[$assessment->id] = $gradeObj;
                if ($assessment->type) {
                    $gradesDetail[$assessment->type] = $gradeObj;
                    $gradesDetail[strtolower($assessment->type)] = $gradeObj;
                    $gradesDetail[strtoupper($assessment->type)] = $gradeObj;
                }

                $gradesSimple[$assessment->id] = $gradeVal;
                if ($assessment->type) {
                    $gradesSimple[$assessment->type] = $gradeVal;
                    $gradesSimple[strtolower($assessment->type)] = $gradeVal;
                }
            }

            $moyenneNormale = $this->gradeService->calculateWeightedAverage($student, $normaleAssessments, $fraudIds);
            $decisionNormale = $this->gradeService->determineDecision($moyenneNormale, $isExamAbsent, $isExamAbsenceJustified);

            $rattrapageGradeVal = null;
            $rattrapageIsAbsent = false;
            $moyenneFinale = $moyenneNormale;
            $decisionFinale = $decisionNormale;

            // Seuls les étudiants autorisés au rattrapage (decisionNormale === 'R') peuvent bénéficier du rattrapage.
            // Un étudiant absent injustifié (ABI -> NV) n'a pas accès au rattrapage sauf autorisation administrative (ABJ -> R).
            if ($rattrapageAssessment && $decisionNormale === 'R') {
                $rGrade = $studentGrades->firstWhere('assessment_id', $rattrapageAssessment->id);

                if ($rGrade) {
                    $rattrapageGradeVal = $rGrade->value !== null ? (float) $rGrade->value : null;
                    $rattrapageIsAbsent = (bool) $rGrade->absent;

                    $moyenneRattrapage = $this->gradeService->calculateRattrapageAverage(
                        $student, $normaleAssessments, $rattrapageAssessment
                    );
                    $result = $this->gradeService->determineFinalRattrapageResult($moyenneNormale, $moyenneRattrapage);
                    $moyenneFinale = $result['moyenne_finale'];
                    $decisionFinale = $result['decision_finale'];
                }
            }

            if ($isFraud) {
                $moyenneNormale = 0.0;
                $decisionNormale = 'FRAUDE';
                $moyenneFinale = 0.0;
                $decisionFinale = 'FRAUDE';
            }

            return [
                'student_id' => $student->id,
                'first_name' => $student->first_name,
                'last_name' => $student->last_name,
                'student_number' => $student->student_number,
                'apogee' => $student->cne ?? $student->student_number,
                'is_fraud' => $isFraud,
                'is_exam_absent' => $isExamAbsent,
                'is_exam_absence_justified' => $isExamAbsenceJustified,
                'grades_detail' => $gradesDetail,
                'grades' => $gradesSimple,
                'moyenne_normale' => $moyenneNormale,
                'decision_normale' => $decisionNormale,
                'rattrapage_note' => $rattrapageGradeVal,
                'rattrapage_version' => (int) ($rattrapageAssessment ? ($studentGrades->firstWhere('assessment_id', $rattrapageAssessment->id)?->version ?? 0) : 0),
                'rattrapage_absent' => $rattrapageIsAbsent,
                'moyenne_finale' => $moyenneFinale,
                'decision_finale' => $decisionFinale,
            ];
        });

        $signature = $this->getPvSignature($moduleId, $session, $numericGroupId);
        $signatures = [
            'normale' => $this->getPvSignature($moduleId, 'normale', $numericGroupId),
            'rattrapage' => $this->getPvSignature($moduleId, 'rattrapage', $numericGroupId),
            'totale' => $this->getPvSignature($moduleId, 'totale', $numericGroupId),
        ];
        $analytics = $this->gradeService->calculateAnalytics($data);

        $isRattrapageLocked = false;
        $rattrapageLockReason = null;
        if ($rattrapageAssessment) {
            $rLockMsg = $this->gradeService->isExamLocked($rattrapageAssessment);
            if ($rLockMsg !== null) {
                $isRattrapageLocked = true;
                $rattrapageLockReason = $rLockMsg;
            }
        }

        $normaleExamAssessment = $normaleAssessments->first(fn ($a) => $this->gradeService->isExamAssessment($a));
        $isNormaleLocked = false;
        $normaleLockReason = null;
        if ($normaleExamAssessment) {
            $nLockMsg = $this->gradeService->isExamLocked($normaleExamAssessment);
            if ($nLockMsg !== null) {
                $isNormaleLocked = true;
                $normaleLockReason = $nLockMsg;
            }
        }

        return response()->json([
            'success' => true,
            'module' => ['id' => $module->id, 'name' => $module->name, 'code' => $module->code],
            'assessments' => $module->assessments->map(fn ($a) => [
                'id' => $a->id, 'type' => $a->type, 'weight' => $a->weight,
            ]),
            'data' => $data,
            'signature' => $signature,
            'signatures' => $signatures,
            'analytics' => $analytics,
            'is_rattrapage_locked' => $isRattrapageLocked,
            'rattrapage_lock_reason' => $rattrapageLockReason,
            'is_normale_locked' => $isNormaleLocked,
            'normale_lock_reason' => $normaleLockReason,
        ]);
    }

    /**
     * Signe le PV et génère les éligibilités rattrapage.
     */
    public function signModulePv(Request $request, int $moduleId): JsonResponse
    {
        return DB::transaction(function () use ($request, $moduleId) {
            $this->authorize('create', Grade::class);

            $validated = $request->validate([
                'group_id' => 'nullable',
                'session' => 'nullable|string|in:normale,rattrapage,totale,complet',
                'signature_data' => 'nullable|string',
            ]);

            $module = Module::with('assessments')->lockForUpdate()->findOrFail($moduleId);
            Assessment::assertModuleReady($moduleId);
            $user = $request->user();

            // 🛡️ RBAC : Un enseignant ne peut signer que les PV de ses propres modules
            if ($user && $user->hasAnyRole(['professor', 'vacataire']) &&
                ! $user->hasAnyRole(['super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director', 'department-head', 'filiere-head'])) {
                $authorizedModuleIds = app(ProfessorAccessService::class)->getAuthorizedModuleIds($user);
                if (! $authorizedModuleIds->contains($moduleId)) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Accès refusé : Vous ne pouvez signer que le PV d’un module qui vous est assigné.',
                    ], 403);
                }
            }

            $session = $validated['session'] ?? 'normale';
            if ($session === 'complet') {
                $session = 'totale';
            }
            $groupId = $validated['group_id'] ?? null;
            if ($groupId === 'all' || $groupId === '' || $groupId === 'undefined' || ! is_numeric($groupId)) {
                $groupId = null;
            } else {
                $groupId = (int) $groupId;
            }

            if ($groupId) {
                $signatureGroup = Group::whereKey($groupId)->where('filiere_id', $module->filiere_id)
                    ->where('academic_year_id', AcademicContext::yearId())->where('semester_number', $module->semester_number)->firstOrFail();
                app(ClassroomAccessService::class)->authorize($user, $module, $signatureGroup, write: true);
            }
            $digitalSeal = hash('sha256', "module:{$moduleId}|session:{$session}|group:".($groupId ?? 'all')."|signer:{$user->id}|ts:".now()->timestamp);

            // Signature
            ModulePvSignature::updateOrCreate(
                ['module_id' => $moduleId, 'group_id' => $groupId, 'session' => $session, 'academic_year_id' => AcademicContext::yearId()],
                [
                    'signed_by' => $user->id,
                    'signed_at' => now(),
                    'signature_data' => $validated['signature_data'] ?? null,
                    'ip_address' => $request->ip() ?: '127.0.0.1',
                    'digital_seal' => $digitalSeal,
                ]
            );

            // Audit Trail Log
            if (class_exists(AuditLog::class)) {
                AuditLog::record([
                    'user_id' => $user->id,
                    'user_name' => $user->name ?? $user->email,
                    'user_email' => $user->email,
                    'user_role' => $user->role ?? ($user->roles?->first()?->name ?? 'Enseignant'),
                    'action' => 'Signature Électronique PV Module',
                    'action_type' => 'PV_SIGNATURE',
                    'description' => "Le Procès-Verbal ({$session}) du module '{$module->name}' ({$module->code}) a été signé électroniquement avec sceau SHA-256 [{$digitalSeal}]",
                    'method' => 'POST',
                    'url' => $request->fullUrl(),
                    'ip_address' => $request->ip() ?: '127.0.0.1',
                    'user_agent' => substr($request->userAgent() ?? '', 0, 500),
                    'severity' => 'warning',
                    'payload' => [
                        'module_id' => $moduleId,
                        'module_name' => $module->name,
                        'session' => $session,
                        'group_id' => $groupId,
                        'digital_seal' => $digitalSeal,
                    ],
                ]);
            }

            // Génération éligibilités rattrapage
            $students = $this->gradeService->getRegisteredStudents($module, $groupId);
            $normaleAssessments = $module->assessments->filter(
                fn ($a) => ! $this->gradeService->isRattrapageAssessment($a)
            );

            $result = $this->gradeService->generateRattrapageEligibilities($module, $students, $normaleAssessments);

            return response()->json([
                'success' => true,
                'message' => 'PV signé avec succès. Éligibilités rattrapage générées.',
                'digital_seal' => $digitalSeal,
                'created' => $result['created'],
                'updated' => $result['updated'],
            ]);
        });
    }

    /**
     * Déverrouille le PV du module et supprime la signature électronique (pour réouverture de la saisie).
     */
    public function unlockModulePv(Request $request, int $moduleId): JsonResponse
    {
        abort_unless($request->user()->hasAnyRole(['super-admin', 'institution-admin', 'director']), 403);
        $request->validate(['reason' => 'required|string|min:10|max:2000']);
        $this->authorize('create', Grade::class);

        $module = Module::findOrFail($moduleId);
        $user = $request->user();
        abort_unless((int) $module->institution_id === (int) $user->institution_id, 404);
        $session = $request->input('session', 'normale');

        $query = ModulePvSignature::where('module_id', $moduleId);
        if ($session && $session !== 'all') {
            $query->where('session', $session);
        }
        $deleted = DB::transaction(function () use ($query, $module, $request, $user) {
            Module::whereKey($module->id)->lockForUpdate()->firstOrFail();
            $signatures = $query->lockForUpdate()->get();
            foreach ($signatures as $signature) {
                DB::table('module_pv_signature_archives')->insert(['module_id' => $module->id, 'academic_year_id' => $signature->academic_year_id,
                    'signature_snapshot' => json_encode($signature->getAttributes()), 'reason' => $request->input('reason'), 'revoked_by' => $user->id, 'created_at' => now(), 'updated_at' => now()]);
                $signature->delete();
            }

            return $signatures->count();
        });

        if (class_exists(AuditLog::class)) {
            AuditLog::record([
                'user_id' => $user->id,
                'user_name' => $user->name ?? $user->email,
                'user_email' => $user->email,
                'user_role' => $user->role ?? ($user->roles?->first()?->name ?? 'Administrateur'),
                'action' => 'Déverrouillage PV Module',
                'action_type' => 'PV_UNLOCK',
                'description' => "Le PV ({$session}) du module '{$module->name}' ({$module->code}) a été déverrouillé par {$user->name}",
                'method' => 'POST',
                'url' => $request->fullUrl(),
                'ip_address' => $request->ip() ?: '127.0.0.1',
                'severity' => 'warning',
                'payload' => [
                    'module_id' => $moduleId,
                    'module_name' => $module->name,
                    'session' => $session,
                ],
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Le PV a été déverrouillé avec succès. La saisie des notes d\'examen est à nouveau ouverte.',
            'deleted' => $deleted,
        ]);
    }

    // ─── MÉTHODES COURTES ─────────────────────────────────────

    public function generateRattrapageEligibilities(Request $request, int $moduleId): JsonResponse
    {
        $this->authorize('create', Grade::class);

        $module = $this->workflowModule($request, $moduleId)->load('assessments');
        $groupId = $request->input('group_id');
        $students = $this->gradeService->getRegisteredStudents($module, $groupId);
        $normaleAssessments = $module->assessments->filter(
            fn ($a) => ! $this->gradeService->isRattrapageAssessment($a)
        );

        $result = $this->gradeService->generateRattrapageEligibilities($module, $students, $normaleAssessments);

        return response()->json([
            'success' => true,
            'message' => "{$result['created']} créées, {$result['updated']} mises à jour.",
            'created' => $result['created'],
            'updated' => $result['updated'],
        ]);
    }

    public function getModuleAuditLogs(int $moduleId): JsonResponse
    {
        $this->authorize('viewAny', Grade::class);

        $module = Module::findOrFail($moduleId);

        $logs = collect();

        if (class_exists(AuditLog::class)) {
            $logs = AuditLog::where(function ($query) use ($module) {
                $query->where('description', 'like', "%{$module->code}%")
                    ->orWhere('description', 'like', "%{$module->name}%")
                    ->orWhere('payload->module_id', $module->id);
            })
                ->latest('id')
                ->take(50)
                ->get()
                ->map(fn ($log) => [
                    'id' => $log->id,
                    'description' => $log->description ?: ($log->action ?? 'Opération sur les notes'),
                    'causer_name' => $log->user_name ?: ($log->user?->name ?? 'Système'),
                    'created_at' => $log->created_at?->toIso8601String() ?? now()->toIso8601String(),
                ]);
        }

        // Fallback to Spatie if exists
        if ($logs->isEmpty() && class_exists('Spatie\Activitylog\Models\Activity')) {
            $activityClass = 'Spatie\Activitylog\Models\Activity';
            $logs = $activityClass::where(function ($query) use ($module) {
                $query->where('description', 'like', "%{$module->code}%")
                    ->orWhere('description', 'like', "%{$module->name}%");
            })
                ->latest('id')
                ->take(50)
                ->get()
                ->map(fn ($log) => [
                    'id' => $log->id,
                    'description' => $log->description,
                    'causer_name' => $log->causer?->name ?? 'Système',
                    'created_at' => $log->created_at?->toIso8601String() ?? now()->toIso8601String(),
                ]);
        }

        return response()->json(['success' => true, 'data' => $logs->values()]);
    }

    public function sendTranscriptEmail(Request $request, int $studentId): JsonResponse
    {
        $student = Student::with('user')->findOrFail($studentId);
        $this->authorize('view', $student);

        abort_unless((int) $student->institution_id === (int) $request->user()->institution_id, 403);
        $year = AcademicYear::findOrFail(AcademicContext::yearId());
        $grades = DB::table('grades as g')->join('assessments as a', 'g.assessment_id', '=', 'a.id')->join('modules as m', 'a.module_id', '=', 'm.id')
            ->join('grade_publications as p', 'p.assessment_id', '=', 'a.id')->where('g.student_id', $student->id)->where('a.academic_year_id', $year->id)
            ->where('m.institution_id', $student->institution_id)->where('p.published_at', '<=', now())->orderBy('m.name')->orderBy('a.id')->get(['m.name', 'a.type', 'g.value', 'g.absent']);
        abort_if($grades->isEmpty(), 422, 'Aucune note publiée pour cette année.');
        $pdf = app(WorkflowDocumentExportService::class)->pdf('Notes publiées', ['Étudiant' => $student->user->name, 'CNE' => $student->cne, 'Année' => $year->label], ['Module', 'Évaluation', 'Note'], $grades->map(fn ($g) => [$g->name, $g->type, $g->absent ? 'ABS' : ($g->value ?? 'Non saisie')])->all(), 'État des notes publiées. Ne constitue pas une attestation de réussite ou une décision annuelle du jury.');

        if (! $student->user?->email) {
            return response()->json(['success' => false, 'message' => 'Email introuvable.'], 400);
        }

        try {
            Mail::to($student->user->email)->send(
                new StudentTranscriptMail($student->user->name, $year->label, null, $pdf)
            );

            return response()->json(['success' => true, 'message' => 'Document transmis au service de messagerie.']);
        } catch (\Exception $e) {
            Log::error('Erreur envoi relevé de notes: '.$e->getMessage(), ['exception' => $e]);

            return response()->json([
                'success' => false,
                'message' => config('app.debug') ? $e->getMessage() : 'Erreur lors de l\'envoi du relevé de notes par email.',
            ], 500);
        }
    }

    public function getProgressSummary(): JsonResponse
    {
        $this->authorize('viewAny', Grade::class);

        $modules = Module::with(['assessments', 'professors.user'])->get();
        $pendingList = [];
        $completedModules = 0;

        foreach ($modules as $mod) {
            $totalAssessments = $mod->assessments->count();
            if ($totalAssessments === 0) {
                continue;
            }

            $filledAssessments = 0;
            foreach ($mod->assessments as $ass) {
                if (Grade::where('assessment_id', $ass->id)->exists()) {
                    $filledAssessments++;
                }
            }

            $progress = round(($filledAssessments / $totalAssessments) * 100);

            if ($progress >= 100) {
                $completedModules++;
            } else {
                $profNames = $mod->professors->map(fn ($p) => $p->user?->name)->implode(', ');
                $pendingList[] = [
                    'module_id' => $mod->id,
                    'code' => $mod->code,
                    'name' => $mod->name,
                    'progress' => $progress,
                    'professors' => $profNames ?: 'Non assigné',
                ];
            }
        }

        return response()->json([
            'success' => true,
            'total_modules' => $modules->count(),
            'completed_modules' => $completedModules,
            'overall_progress' => $modules->count() > 0 ? round(($completedModules / $modules->count()) * 100) : 0,
            'pending_modules' => $pendingList,
        ]);
    }

    public function auditGradeDistribution(Request $request, int $moduleId): JsonResponse
    {
        $pvResponse = $this->getModulePv($request, $moduleId);
        $pvData = json_decode($pvResponse->getContent(), true);
        $analytics = $pvData['analytics'] ?? [];

        $moyenne = floatval($analytics['avg'] ?? 10);
        $tauxReussite = floatval($analytics['pass_rate'] ?? 50);

        $insights = [];
        if ($tauxReussite >= 75) {
            $insights[] = 'Excellente assimilation globale.';
        } elseif ($tauxReussite < 40) {
            $insights[] = 'Alerte : Taux de réussite anormalement bas (<40%).';
        } else {
            $insights[] = 'Distribution équilibrée conforme à la courbe gaussienne.';
        }

        return response()->json([
            'success' => true,
            'module_id' => $moduleId,
            'moyenne_promotion' => $moyenne,
            'taux_reussite' => $tauxReussite,
            'anomalies_detected' => $tauxReussite < 40 || $moyenne < 9.0,
            'insights' => $insights,
        ]);
    }

    // ─── HELPERS PRIVÉS ───────────────────────────────────────

    private function getPvSignature(int $moduleId, ?string $session = 'normale', ?int $groupId = null): ?array
    {
        $session = $session ?: 'normale';
        if ($session === 'complet') {
            $session = 'totale';
        }

        $query = ModulePvSignature::where('module_id', $moduleId)
            ->where('session', $session);

        if ($groupId !== null) {
            $query->where('group_id', $groupId);
        }

        $sigRecord = $query->with('signer')->latest()->first();

        // Si non trouvé avec group_id spécifique, vérifier s'il existe une signature globale pour ce module & session
        if (! $sigRecord && $groupId !== null) {
            $sigRecord = ModulePvSignature::where('module_id', $moduleId)
                ->where('session', $session)
                ->whereNull('group_id')
                ->with('signer')
                ->latest()
                ->first();
        }

        if (! $sigRecord) {
            return null;
        }

        return [
            'id' => $sigRecord->id,
            'session' => $sigRecord->session,
            'group_id' => $sigRecord->group_id,
            'signed_by' => $sigRecord->signer?->name ?? 'Enseignant',
            'signed_at' => $sigRecord->signed_at?->toIso8601String(),
            'signature_data' => $sigRecord->signature_data,
            'ip_address' => $sigRecord->ip_address,
            'digital_seal' => $sigRecord->digital_seal,
        ];
    }

    private function logGradeChange(
        ?Grade $oldGrade,
        ?float $newValue,
        bool $newAbsent,
        int $studentId,
        Assessment $assessment,
        Request $request
    ): void {
        $changed = false;
        $oldValDesc = 'Néant';

        if (! $oldGrade) {
            if ($newValue !== null || $newAbsent) {
                $changed = true;
            }
        } else {
            if ($oldGrade->value != $newValue || (bool) $oldGrade->absent != (bool) $newAbsent) {
                $changed = true;
                $oldValDesc = $oldGrade->absent ? 'ABSENT' : ($oldGrade->value.'/20');
            }
        }

        if (! $changed) {
            return;
        }

        $student = Student::with('user')->find($studentId);
        $studentName = $student ? ($student->last_name.' '.$student->first_name) : "Étudiant #{$studentId}";
        $newValDesc = $newAbsent ? 'ABSENT' : ($newValue.'/20');
        $user = $request->user();
        $userName = $user ? ($user->name ?? $user->email) : 'Système';
        $moduleName = $assessment->module?->name ?? "Module #{$assessment->module_id}";
        $assessmentType = strtoupper($assessment->type ?? 'Évaluation');

        // 1. Log to native CNDP AuditLog Model
        if (class_exists(AuditLog::class)) {
            AuditLog::record([
                'user_id' => $user?->id,
                'user_name' => $userName,
                'user_email' => $user?->email,
                'user_role' => $user?->role ?? ($user?->roles?->first()?->name ?? 'Enseignant'),
                'action' => 'Saisie / Modification de Note',
                'action_type' => 'GRADE_MUTATION',
                'description' => "Note [{$assessmentType}] modifiée pour {$studentName} dans le module '{$moduleName}' : {$oldValDesc} ➔ {$newValDesc}",
                'method' => 'POST',
                'url' => $request->fullUrl(),
                'ip_address' => $request->ip() ?: '127.0.0.1',
                'user_agent' => substr($request->userAgent() ?? '', 0, 500),
                'severity' => 'warning',
                'payload' => [
                    'student_id' => $studentId,
                    'student_name' => $studentName,
                    'module_id' => $assessment->module_id,
                    'module_name' => $moduleName,
                    'assessment_type' => $assessmentType,
                    'old_value' => $oldValDesc,
                    'new_value' => $newValDesc,
                ],
            ]);
        }

        // 2. Fallback to Spatie if exists
        if (class_exists('Spatie\Activitylog\Models\Activity') && function_exists('activity')) {
            activity()
                ->performedOn($assessment)
                ->event('grade_modified')
                ->withProperties([
                    'student' => $studentName,
                    'old_value' => $oldValDesc,
                    'new_value' => $newValDesc,
                    'ip' => $request->ip(),
                    'author' => $userName,
                ])
                ->log("Note modifiée : {$oldValDesc} -> {$newValDesc} par {$userName}");
        }
    }

    /**
     * Get consolidated Semester PV matrix for all 7 modules of a semester
     */
    public function getSemesterPv(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Grade::class);

        // 🛡️ RBAC : Le PV Semestriel consolidé est réservé à l'Administration et au Jury de Délibération
        $user = $request->user();
        if ($user && $user->hasAnyRole(['professor', 'vacataire']) &&
            ! $user->hasAnyRole(['super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director', 'department-head', 'filiere-head'])) {
            return response()->json([
                'success' => false,
                'message' => 'Accès restreint : La consultation du PV Semestriel consolidé (7 modules) est strictement réservée à l’Administration et au Jury de Délibération.',
            ], 403);
        }

        $filiereId = intval($request->input('filiere_id', $request->query('filiere_id', 1)));
        $semester = intval($request->input('semester', $request->input('semester_number', $request->query('semester', $request->query('semester_number', 1)))));
        $groupId = $request->input('group_id', $request->query('group_id'));
        $session = $request->input('session', $request->query('session', 'normale'));

        $institutionId = $user->institution_id;
        $filiere = Filiere::where('institution_id', $institutionId)->findOrFail($filiereId);
        $modules = Module::where('institution_id', $institutionId)->where('filiere_id', $filiereId)
            ->where('semester_number', $semester)
            ->with('assessments')
            ->orderBy('id')
            ->get();

        if ($modules->isEmpty()) {
            $modules = Module::where('institution_id', $institutionId)->where('filiere_id', $filiereId)->take(7)->get();
        }

        $academicYearId = $request->input('academic_year_id', $request->query('academic_year_id'));
        $years = AcademicYear::where('institution_id', $institutionId);
        if ($academicYearId) {
            $academicYear = $years->findOrFail($academicYearId);
        } else {
            $academicYear = $years->orderByDesc('is_current')->orderByDesc('start_date')->firstOrFail();
        }

        $regQuery = StudentRegistration::where('filiere_id', $filiereId)
            ->where('academic_year_id', $academicYear->id)
            ->where('semester_number', $semester)
            ->whereHas('student', fn ($query) => $query->where('institution_id', $institutionId));

        if ($groupId && ! in_array($groupId, ['all', 'null', 'undefined', ''], true)) {
            $regQuery->where('group_id', intval($groupId));
        }

        $registrations = $regQuery->with(['student.user'])->get();

        $studentsData = [];
        $totalValids = 0;
        $totalVpc = 0;
        $totalRattrapages = 0;
        $totalElimines = 0;

        foreach ($registrations as $reg) {
            $student = $reg->student;
            if (! $student) {
                continue;
            }

            $moduleGrades = [];
            $sumMoyennes = 0;
            $countModules = 0;
            $hasEliminatoire = false;
            $hasRattrapageModule = false;
            $hasVarModule = false;

            foreach ($modules as $mod) {
                $normaleAssessments = $mod->assessments->filter(fn ($a) => strtolower(trim($a->type)) !== 'rattrapage');
                $rattrapageAssessment = $mod->assessments->first(fn ($a) => strtolower(trim($a->type)) === 'rattrapage');

                $studentGrades = Grade::where('student_id', $student->id)
                    ->whereIn('assessment_id', $mod->assessments->pluck('id'))
                    ->get();

                $weightedSum = 0;
                $totalWeight = 0;

                foreach ($normaleAssessments as $a) {
                    $g = $studentGrades->firstWhere('assessment_id', $a->id);
                    if ($g) {
                        $val = $g->absent ? 0 : ($g->value !== null ? floatval($g->value) : null);
                        if ($val !== null) {
                            $weightedSum += $val * ($a->weight / 100);
                            $totalWeight += $a->weight;
                        }
                    }
                }

                $moyNormale = $totalWeight > 0 ? round($weightedSum * (100 / $totalWeight), 2) : null;

                $rattrapageGrade = $rattrapageAssessment
                    ? $studentGrades->firstWhere('assessment_id', $rattrapageAssessment->id)
                    : null;

                $rVal = null;
                if ($rattrapageGrade && ! $rattrapageGrade->absent && $rattrapageGrade->value !== null) {
                    $rVal = floatval($rattrapageGrade->value);
                }

                $finalModNote = $moyNormale;
                $modDecision = 'NV';

                if ($rVal !== null && $session !== 'normale') {
                    $rCappedExam = min(LmdRules::VALIDATION_THRESHOLD, $rVal);
                    $newSum = 0;
                    $newW = 0;
                    $examA = $normaleAssessments->first(fn ($a) => str_contains(strtolower($a->type), 'exam'));
                    foreach ($normaleAssessments as $a) {
                        $g = $studentGrades->firstWhere('assessment_id', $a->id);
                        $val = ($a->id === $examA?->id) ? $rCappedExam : ($g ? ($g->absent ? 0 : floatval($g->value ?? 0)) : 0);
                        $newSum += $val * ($a->weight / 100);
                        $newW += $a->weight;
                    }
                    $rMoy = $newW > 0 ? round($newSum * (100 / $newW), 2) : 0;
                    $finalModNote = max($moyNormale ?? 0, min(LmdRules::VALIDATION_THRESHOLD, $rMoy));
                }

                if ($finalModNote !== null) {
                    if ($finalModNote >= LmdRules::VALIDATION_THRESHOLD) {
                        $modDecision = ($moyNormale !== null && $moyNormale >= LmdRules::VALIDATION_THRESHOLD) ? 'V' : 'VAR';
                        if ($modDecision === 'VAR') {
                            $hasVarModule = true;
                        }
                    } else {
                        $modDecision = 'NV';
                        $hasRattrapageModule = true;
                    }

                    if ($finalModNote < LmdRules::ELIMINATORY_THRESHOLD) {
                        $hasEliminatoire = true;
                    }

                    $sumMoyennes += $finalModNote;
                    $countModules++;
                }

                // Check if student has a historical validation for this module from previous years
                $histVal = ModuleValidation::where('student_id', $student->id)
                    ->where('module_id', $mod->id)
                    ->first();

                $isHistorical = false;
                $validationYear = $academicYear?->displayLabel() ?? now()->format('Y').'-'.(now()->year + 1);

                if ($histVal && floatval($histVal->final_grade) >= LmdRules::VALIDATION_THRESHOLD) {
                    $finalModNote = floatval($histVal->final_grade);
                    $modDecision = 'V';
                    $isHistorical = true;
                    $validationYear = $histVal->academicYear?->displayLabel()
                        ?? ($histVal->created_at ? $histVal->created_at->format('Y').'-'.($histVal->created_at->year + 1) : $validationYear);
                }

                $moduleGrades[$mod->id] = [
                    'module_id' => $mod->id,
                    'module_code' => $mod->code,
                    'module_name' => $mod->name,
                    'note' => $finalModNote,
                    'moy_normale' => $moyNormale,
                    'rattrapage' => $rVal,
                    'decision' => $modDecision,
                    'validation_year' => $validationYear,
                    'is_historical' => $isHistorical,
                ];

            }

            $moyenneSemestrielle = $countModules > 0 ? round($sumMoyennes / $countModules, 2) : null;

            // ENCG Compensation Rule: Max 2 weak modules (<10) allowed for compensation eligibility
            $weakModulesCount = 0;
            foreach ($moduleGrades as $mInfo) {
                if ($mInfo['note'] !== null && $mInfo['note'] < LmdRules::VALIDATION_THRESHOLD) {
                    $weakModulesCount++;
                }
            }

            $canCompensate = ($weakModulesCount <= 2);
            $decisionGlobal = 'NV';
            $isSemesterValidated = ($moyenneSemestrielle !== null && $moyenneSemestrielle >= LmdRules::VALIDATION_THRESHOLD && ! $hasEliminatoire && $canCompensate);

            if ($isSemesterValidated) {
                // Règle ENCG PV Semestriel : Si au moins un module compensé (6.00 <= note < 10.00), décision = VPC (Validé Par Compensation)
                if ($weakModulesCount > 0) {
                    $decisionGlobal = 'VPC';
                    $totalVpc++;
                } else {
                    $decisionGlobal = $hasVarModule ? 'VAR' : 'V';
                }
                $totalValids++;

                // Apply Compensation code VPC to the weak modules (6.00 <= note < 10.00)
                foreach ($moduleGrades as $mId => &$mInfo) {
                    if ($mInfo['note'] !== null && $mInfo['note'] >= LmdRules::ELIMINATORY_THRESHOLD && $mInfo['note'] < LmdRules::VALIDATION_THRESHOLD) {
                        $mInfo['decision'] = 'VPC'; // Validé Par Compensation
                    }
                }
                unset($mInfo);
            } else {
                // Règle ENCG PV Semestriel : Tout semestre non validé (Moyenne < 10, Note éliminatoire < 6, ou > 2 modules non validés) est Non Validé (NV)
                // En PV de semestre officiel, il n'y a pas de décision 'RAT' au niveau du semestre
                $decisionGlobal = 'NV';
                $totalElimines++;
            }

            $validatedCreditsCount = count(array_filter($moduleGrades, fn ($m) => in_array($m['decision'], ['V', 'VAR', 'VPC', 'VC'])));

            $studentsData[] = [
                'student_id' => $student->id,
                'student_number' => $student->student_number,
                'apogee' => $student->cne_cme ?? $student->student_number,
                'cin' => $student->cin ?? $student->user?->cin ?? null,
                'cne' => $student->cne ?? $student->cne_cme ?? null,
                'first_name' => $student->first_name,
                'last_name' => $student->last_name,
                'module_grades' => $moduleGrades,
                'moyenne_semestrielle' => $moyenneSemestrielle,
                'has_eliminatoire' => $hasEliminatoire,
                'decision_global' => $decisionGlobal,
                'credits' => $validatedCreditsCount,
            ];

        }

        return response()->json([
            'filiere' => $filiere ? ['id' => $filiere->id, 'name' => $filiere->name, 'code' => $filiere->code] : null,
            'semester' => $semester,
            'session' => $session,
            'modules' => $modules->map(fn ($m) => ['id' => $m->id, 'code' => $m->code, 'name' => $m->name, 'coefficient' => $m->coefficient ?? 1]),
            'students' => $studentsData,
            'stats' => [
                'total_students' => count($studentsData),
                'valids' => $totalValids,
                'vpcs' => $totalVpc,
                'rattrapages' => 0,
                'elimines' => $totalElimines,
                'success_rate' => count($studentsData) > 0 ? round(($totalValids / count($studentsData)) * 100, 1) : 0,
            ],
        ]);
    }

    public function exportGradesTemplate(int $module, Request $request)
    {
        $this->authorize('viewAny', Grade::class);

        $moduleModel = Module::findOrFail($module);
        $groupId = $request->query('group_id');
        if ($groupId === 'all' || $groupId === '' || $groupId === 'undefined') {
            $groupId = null;
        }

        $assessmentId = $request->query('assessment_id');
        $assessment = null;
        if ($assessmentId && is_numeric($assessmentId)) {
            $assessment = Assessment::where('module_id', $moduleModel->id)->find((int) $assessmentId);
        }

        $students = $this->gradeService->getRegisteredStudents($moduleModel, $groupId);

        $fileName = 'canevas_notes_'.$moduleModel->code.($assessment ? '_'.$assessment->type : '').'.xlsx';

        return Excel::download(
            new GradesExport($moduleModel, $students, $assessment),
            $fileName
        );
    }

    public function importGrades(int $module, Request $request): JsonResponse
    {
        $this->authorize('create', Grade::class);

        $request->validate(['file' => 'required|file|mimes:xlsx,xls,csv|max:10240']);
        app(AcademicWindowGuard::class)->assertGradesOpen();
        $moduleModel = Module::findOrFail($module);
        app(ClassroomAccessService::class)->authorize($request->user(), $moduleModel, write: true);
        $assessmentId = $request->input('assessment_id');
        $targetAssessmentId = ($assessmentId && is_numeric($assessmentId)) ? (int) $assessmentId : null;

        $import = new GradesImport($moduleModel, $targetAssessmentId);
        DB::transaction(function () use ($moduleModel, $import, $request) {
            Module::whereKey($moduleModel->id)->lockForUpdate()->firstOrFail();
            Excel::import($import, $request->file('file'));
        });

        return response()->json([
            'success' => true,
            'message' => $import->imported.' note(s) importée(s).',
            'imported' => $import->imported,
            'warnings' => $import->warnings,
        ]);
    }

    /**
     * Récupère la liste directe des modules affectés à l'enseignant connecté
     * pour saisie immédiate des notes (1-click direct access).
     */
    public function getMyAssignedModules(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['success' => false, 'modules' => []], 401);
        }

        // Identifier le profil professeur
        $prof = $user->professor;
        if (! $prof) {
            $prof = Professor::where('user_id', $user->id)->first();
        }

        $profIds = array_filter(array_unique([
            $prof?->id,
            $user->id,
        ]));

        if (empty($profIds)) {
            return response()->json([
                'success' => true,
                'is_professor' => false,
                'professor_name' => $user->name,
                'modules' => [],
            ]);
        }

        // 1. Modules via ModuleProfessor
        $moduleIdsFromAssignment = ModuleProfessor::whereIn('professor_id', $profIds)
            ->pluck('module_id')
            ->toArray();

        // 2. Modules via Schedule
        $moduleIdsFromSchedule = Schedule::whereIn('professor_id', $profIds)
            ->where('is_active', true)
            ->pluck('module_id')
            ->toArray();

        $allModuleIds = array_unique(array_filter(array_merge($moduleIdsFromAssignment, $moduleIdsFromSchedule)));

        if (empty($allModuleIds)) {
            return response()->json([
                'success' => true,
                'is_professor' => $user->hasAnyRole(['professor', 'vacataire']),
                'professor_name' => $user->name,
                'modules' => [],
            ]);
        }

        $modules = Module::with(['filiere', 'assessments.grades'])
            ->whereIn('id', $allModuleIds)
            ->orderBy('semester_number')
            ->orderBy('code')
            ->get();

        $currYear = AcademicYear::where('is_current', true)->first();
        $currYearId = $currYear?->id ?? 3;

        $result = $modules->map(function ($mod) use ($profIds) {
            // Types d'intervention (CM, TD, TP)
            $mpTypes = ModuleProfessor::where('module_id', $mod->id)
                ->whereIn('professor_id', $profIds)
                ->pluck('session_type')
                ->map(fn ($t) => strtoupper($t))
                ->toArray();
            $schTypes = Schedule::where('module_id', $mod->id)
                ->whereIn('professor_id', $profIds)
                ->where('is_active', true)
                ->pluck('session_type')
                ->map(fn ($t) => strtoupper($t))
                ->toArray();
            $types = array_values(array_unique(array_merge($mpTypes, $schTypes)));
            if (empty($types)) {
                $types = ['CM'];
            }

            // Groupes et créneaux
            $schedules = Schedule::with(['group', 'room'])
                ->where('module_id', $mod->id)
                ->whereIn('professor_id', $profIds)
                ->where('is_active', true)
                ->get();

            $groupsList = $schedules->map(fn ($s) => $s->group?->name)->filter()->unique()->values()->toArray();
            if (empty($groupsList)) {
                $groupsList = ['Section Amphi'];
            }

            $scheduleSummaries = $schedules->map(function ($s) {
                $dayNames = [1 => 'Lundi', 2 => 'Mardi', 3 => 'Mercredi', 4 => 'Jeudi', 5 => 'Vendredi', 6 => 'Samedi'];
                $day = $dayNames[$s->day_of_week] ?? "J{$s->day_of_week}";
                $time = substr($s->start_time, 0, 5).'–'.substr($s->end_time, 0, 5);
                $room = $s->room?->name ?? 'Salle';

                return "{$day} {$time} ({$room})";
            })->unique()->values()->toArray();

            // Total étudiants inscrits
            $studentsCount = $this->gradeService->getRegisteredStudents($mod)->count();

            // Évaluations (Exam, CC, Rattrapage)
            $examAssessment = $mod->assessments->firstWhere(fn ($a) => in_array(strtolower($a->type), ['examen', 'exam']));
            $ccAssessment = $mod->assessments->firstWhere(fn ($a) => in_array(strtolower($a->type), ['cc', 'controle_continu']));
            $ratAssessment = $mod->assessments->firstWhere(fn ($a) => strtolower($a->type) === 'rattrapage');

            $gradesEnteredCount = 0;
            if ($examAssessment) {
                $gradesEnteredCount = $examAssessment->grades()->where(function ($q) {
                    $q->whereNotNull('value')->orWhere('absent', true);
                })->count();
            } elseif ($mod->assessments->isNotEmpty()) {
                $gradesEnteredCount = $mod->assessments->first()->grades()->where(function ($q) {
                    $q->whereNotNull('value')->orWhere('absent', true);
                })->count();
            }

            $completionRate = ($studentsCount > 0 && $gradesEnteredCount > 0)
                ? min(100, (int) round(($gradesEnteredCount / $studentsCount) * 100))
                : 0;

            // Signature PV
            $sigRecord = ModulePvSignature::where('module_id', $mod->id)
                ->with('signer')->latest()->first();

            return [
                'id' => $mod->id,
                'code' => $mod->code,
                'name' => $mod->name,
                'filiere_id' => $mod->filiere_id,
                'filiere_code' => $mod->filiere?->code ?? 'ENCG',
                'filiere_name' => $mod->filiere?->name ?? 'Filière ENCG',
                'semester' => $mod->semester_number,
                'types' => $types,
                'groups' => $groupsList,
                'schedules_summary' => implode(' • ', array_slice($scheduleSummaries, 0, 3)),
                'students_count' => $studentsCount,
                'grades_entered_count' => $gradesEnteredCount,
                'completion_rate' => $completionRate,
                'is_signed' => (bool) $sigRecord,
                'signed_by' => $sigRecord?->signer?->name,
                'has_cc' => (bool) $ccAssessment,
                'has_exam' => (bool) $examAssessment,
                'has_rattrapage' => (bool) $ratAssessment,
            ];
        });

        return response()->json([
            'success' => true,
            'is_professor' => true,
            'professor_name' => $prof?->user?->name ?? $user->name,
            'modules' => $result,
        ]);
    }

    private function workflowModule(Request $request, int $id): Module
    {
        $this->authorize('viewAny', Grade::class);
        abort_unless($request->user()->hasAnyRole(['super-admin', 'admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite', 'professor', 'vacataire']), 403);
        $module = Module::where('institution_id', $request->user()->institution_id)->findOrFail($id);
        if ($request->user()->hasAnyRole(['professor', 'vacataire']) && ! $request->user()->hasAnyRole(['super-admin', 'admin', 'institution-admin', 'director', 'department-head', 'filiere-head'])) {
            abort_unless(app(ProfessorAccessService::class)->getAuthorizedModuleIds($request->user())->contains($id), 403);
        }
        $group = $request->input('group_id');
        if ($group && ! in_array($group, ['all', 'null', 'undefined'], true)) {
            Group::where('academic_year_id', AcademicContext::yearId())->where('filiere_id', $module->filiere_id)->where('semester_number', $module->semester_number)->findOrFail($group);
        }

        return $module;
    }

    public function exportPvZipBundle(Request $request, int $module)
    {
        $model = $this->workflowModule($request, $module);
        $payload = $this->getModulePv($request, $module)->getData(true);
        $year = AcademicYear::findOrFail(AcademicContext::yearId());
        $headers = ['CNE', 'Nom', 'Prénom', 'Moyenne normale', 'Moyenne finale', 'Décision'];
        $rows = collect($payload['data'])->map(fn ($row) => [$row['apogee'] ?? '', $row['last_name'], $row['first_name'], $row['moyenne_normale'] ?? null, $row['moyenne_finale'] ?? null, $row['decision_finale'] ?? null])->all();
        $service = app(WorkflowDocumentExportService::class);
        $pdf = $service->pdf('Résultats du module '.$model->name, ['Année' => $year->label, 'Module' => $model->code, 'Périmètre' => $request->input('group_id', 'Tous les groupes'), 'Visa enregistré' => empty($payload['signature']) ? 'Non — document de travail' : 'Oui'], $headers, $rows, 'Export des résultats enregistrés. Toute rectification suit la procédure de recours et de réouverture du PV.');
        $stream = fopen('php://temp', 'r+');
        fputcsv($stream, $headers, ';');
        foreach ($rows as $row) {
            fputcsv($stream, array_map(fn ($value) => is_string($value) && preg_match('/^[=+@\-\t\r]/', $value) ? "'".$value : $value, $row), ';');
        }
        rewind($stream);
        $csv = stream_get_contents($stream);
        fclose($stream);

        return $service->zip(['Resultats_Module.pdf' => $pdf, 'Resultats_Module.csv' => "\xEF\xBB\xBF".$csv], 'Resultats_Module_'.$model->id.'.zip');
    }

    public function bulkSendModuleTranscripts(Request $request, int $module): JsonResponse
    {
        $input = $request->validate(['filter' => 'nullable|in:all,admis,rattrapage,ajournes', 'group_id' => 'nullable']);
        $model = $this->workflowModule($request, $module);
        $payload = $this->getModulePv($request, $module)->getData(true);
        abort_if(empty($payload['signature']), 422, 'Le PV de ce périmètre doit être visé avant diffusion.');
        $year = AcademicYear::findOrFail(AcademicContext::yearId());
        $rows = collect($payload['data'])->filter(function ($row) use ($input) {
            return match ($input['filter'] ?? 'all') {
                'admis' => in_array($row['decision_finale'], ['V', 'VC', 'VAL', 'ADM']), 'rattrapage' => $row['decision_finale'] === 'R', 'ajournes' => in_array($row['decision_finale'], ['NV', 'AJ', 'FRAUDE']), default => true
            };
        });
        abort_if($rows->isEmpty(), 422, 'Aucun résultat correspondant à diffuser.');
        abort_if($rows->count() > 250, 422, 'Sélectionnez un groupe de 250 étudiants au maximum.');
        $students = Student::with('user')->whereIn('id', $rows->pluck('student_id'))->where('institution_id', $request->user()->institution_id)->get()->keyBy('id');
        $sent = 0;
        $failed = 0;
        foreach ($rows as $row) {
            $student = $students[$row['student_id']] ?? null;
            if (! $student?->user?->email) {
                $failed++;

                continue;
            }
            try {
                $pdf = app(WorkflowDocumentExportService::class)->pdf('Résultats du module', ['Étudiant' => $student->user->name, 'CNE' => $student->cne, 'Année' => $year->label, 'Module' => $model->name], ['Moyenne normale', 'Moyenne finale', 'Décision'], [[$row['moyenne_normale'], $row['moyenne_finale'], $row['decision_finale']]], 'Résultats du module visé. Ce document ne constitue pas une attestation de réussite annuelle.');
                Mail::to($student->user->email)->send(new ModuleResultMail($student->user->name, $model->name, $year->label, $pdf));
                $sent++;
            } catch (\Throwable $exception) {
                $failed++;
                Log::warning('Module result delivery failed', ['student_id' => $student?->id, 'exception' => $exception::class]);
            }
        }
        activity()->causedBy($request->user())->performedOn($model)->withProperties(['sent_count' => $sent, 'failed_count' => $failed])->log('module_results_dispatched');

        return response()->json(['success' => $failed === 0, 'message' => $sent.' relevé(s) transmis au service de messagerie, '.$failed.' échec(s).', 'sent_count' => $sent, 'failed_count' => $failed], $sent ? 200 : 502);
    }

    public function sendProfReminder(Request $request): JsonResponse
    {
        abort_unless($request->user()->hasAnyRole(['super-admin', 'admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite']), 403);
        $data = $request->validate(['module_id' => 'required|integer']);
        $module = $this->workflowModule($request, $data['module_id']);
        $professors = Professor::with('user')->where('institution_id', $request->user()->institution_id)->whereIn('id', ModuleProfessor::where('module_id', $module->id)->where('academic_year_id', AcademicContext::yearId())->select('professor_id'))->get();
        abort_if($professors->isEmpty(), 422, 'Aucun enseignant affecté à ce module pour cette année.');
        foreach ($professors as $professor) {
            $professor->user->notify(new SystemNotification('Suivi des notes', 'Veuillez vérifier la saisie et le visa des résultats du module '.$module->name.'.', 'info', '/professor/grades'));
        }

        return response()->json(['success' => true, 'message' => $professors->count().' rappel(s) enregistré(s) dans les espaces enseignants.']);
    }
}
