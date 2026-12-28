<?php

namespace App\Http\Controllers\Api;

use App\Actions\Exam\CreatePlannedExamAction;
use App\Actions\Exam\ReschedulePublishedExamAction;
use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Exam;
use App\Models\ExamSeating;
use App\Models\ExamSession;
use App\Models\ExamSurveillance;
use App\Models\Filiere;
use App\Models\Room;
use App\Models\Student;
use App\Services\Academic\AcademicContext;
use App\Services\Academic\ExamConvocationService;
use App\Services\Academic\ExamIcsExporter;
use App\Services\Academic\ExamKitZipService;
use App\Services\Academic\ExamPlanningEngine;
use App\Services\Academic\ExamPolicyService;
use App\Services\Academic\ExamSchedulingGuardService;
use App\Services\Academic\ExamSlotCatalog;
use App\Services\Academic\ExamWorkflowGuard;
use App\Services\Academic\TimetableRoomGuard;
use App\Services\Documents\PdfDiskCacheService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ExamPlanningController extends Controller
{
    public function __construct(
        private ExamPlanningEngine $engine,
        private ExamConvocationService $convocationService
    ) {}

    /**
     * Générer un plan d'examen (placements + surveillance).
     */
    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'exam_id' => 'required|integer',
            'room_ids' => 'required|array',
            'room_ids.*' => 'integer',
            'professor_ids' => 'required|array',
            'professor_ids.*' => 'integer',
            'secondary_group_id' => 'nullable|integer',
        ]);

        $result = $this->engine->generatePlan(
            $validated['exam_id'],
            $validated['room_ids'],
            $validated['professor_ids'],
            $validated['secondary_group_id'] ?? null
        );

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Détails d'un examen (placements + surveillance).
     */
    public function getDetails(int $examId): JsonResponse
    {
        return response()->json($this->convocationService->getExamDetails($examId));
    }

    /**
     * Liste des examens filtrés par filière et session.
     */
    public function index(Request $request): JsonResponse
    {
        $filiereId = $request->query('filiere_id');
        $sessionId = $request->query('session_id');

        $query = Exam::with(['module.filiere', 'group', 'room', 'examSession', 'surveillances.professor.user'])
            ->withCount('seatings');

        if ($sessionId) {
            $query->where('exam_session_id', $sessionId);
        }

        if ($filiereId) {
            $query->whereHas('module', fn ($q) => $q->where('filiere_id', $filiereId));
        }

        $exams = $query->orderBy('exam_date')->get()->map(function ($e) {
            $proctors = $e->surveillances->map(function ($s) {
                if ($s->professor && $s->professor->user) {
                    $fn = trim(($s->professor->user->first_name ?? '').' '.($s->professor->user->last_name ?? ''));
                    if (! empty($fn)) {
                        return $fn;
                    }
                }
                if ($s->professor) {
                    $fn = trim(($s->professor->first_name ?? '').' '.($s->professor->last_name ?? ''));
                    if (! empty($fn)) {
                        return $fn;
                    }
                }

                return 'Professeur';
            })->filter()->values()->toArray();

            return [
                'id' => $e->id,
                'module' => $e->module->name ?? 'N/A',
                'group' => $e->group->name ?? 'N/A',
                'date' => $e->exam_date?->format('d/m/Y'),
                'dayLabel' => $e->exam_date?->format('d') ?? '--',
                'monthLabel' => $e->exam_date?->translatedFormat('M') ?? '---',
                'dayName' => $e->exam_date?->translatedFormat('D') ?? '--',
                'sessionLabel' => $e->examSession->name ?? 'Session',
                'time' => $e->start_time ? substr($e->start_time, 0, 5) : null,
                'duration' => $e->duration_minutes.' min',
                'room' => $e->room->name ?? 'À affecter',
                'convocations_generated' => $e->seatings_count ?? 0,
                'proctors' => $proctors,
            ];
        });

        return response()->json(['data' => $exams]);
    }

    /**
     * Supprimer les examens d'une session / filière.
     */
    public function resetExams(Request $request): JsonResponse
    {
        app(ExamWorkflowGuard::class)->manage();
        $validated = $request->validate([
            'filiere_id' => 'nullable|integer',
            'session_id' => 'nullable|integer',
            'exam_session_id' => 'nullable|integer',
            'semester_number' => 'nullable|integer',
        ]);

        $sessionId = $validated['session_id'] ?? $validated['exam_session_id'] ?? null;
        abort_unless($sessionId, 422, 'Session obligatoire pour une réinitialisation.');
        $query = Exam::query();

        if ($sessionId) {
            $query->where('exam_session_id', $sessionId);
        }

        if (! empty($validated['filiere_id']) || ! empty($validated['semester_number'])) {
            $query->whereHas('module', function ($q) use ($validated) {
                if (! empty($validated['filiere_id'])) {
                    $q->where('filiere_id', $validated['filiere_id']);
                }
                if (! empty($validated['semester_number'])) {
                    $q->where('semester_number', $validated['semester_number']);
                }
            });
        }

        $count = DB::transaction(function () use ($query, $sessionId) {
            $session = ExamSession::whereKey($sessionId)->lockForUpdate()->firstOrFail();
            $guard = app(ExamWorkflowGuard::class);
            $guard->mutableSession($session);
            $exams = $query->lockForUpdate()->get();
            foreach ($exams as $exam) {
                $guard->mutablePlan($exam);
            }
            foreach ($exams as $exam) {
                ExamSeating::where('exam_id', $exam->id)->delete();
                ExamSurveillance::where('exam_id', $exam->id)->delete();
                $exam->delete();
            }

            return $exams->count();
        });

        return response()->json([
            'success' => true,
            'message' => $count > 0
                ? "{$count} examen(s) et leurs convocations ont été réinitialisés avec succès."
                : 'Aucun examen à réinitialiser pour les critères sélectionnés.',
            'deleted_count' => $count,
        ]);
    }

    /**
     * Auto-génération intelligente des examens.
     */
    public function autoGenerateBatch(Request $request): JsonResponse
    {
        app(ExamWorkflowGuard::class)->manage();
        $validated = $request->validate([
            'filiere_id' => 'nullable|integer',
            'session_id' => 'nullable|integer',
            'exam_session_id' => 'nullable|integer',
            'semester_number' => 'nullable|integer',
            'modules_per_day' => 'nullable|integer|in:1,2,3',
            'day_slot_mode' => 'nullable|string|in:matin,pm,split,balanced',
            'module_ids' => 'nullable|array',
            'module_ids.*' => 'integer',
            'ordered_module_ids' => 'nullable|array',
            'ordered_module_ids.*' => 'integer',
            'start_date' => 'nullable|date',
        ]);

        $sessionId = $validated['session_id'] ?? $validated['exam_session_id'] ?? null;
        if (! $sessionId) {
            return response()->json(['success' => false, 'message' => "Session d'examen obligatoire."], 422);
        }

        $filiereId = ! empty($validated['filiere_id']) ? (int) $validated['filiere_id'] : null;

        $result = $this->engine->autoGenerateIntelligentBatch(
            $filiereId,
            $sessionId,
            $validated['semester_number'] ?? null,
            $validated['modules_per_day'] ?? 2,
            $validated['day_slot_mode'] ?? ($filiereId ? 'matin' : 'balanced'),
            $validated['module_ids'] ?? $validated['ordered_module_ids'] ?? null,
            $validated['start_date'] ?? null
        );

        return response()->json($result, $result['success'] ? 200 : 400);
    }

    /**
     * Créer un examen manuellement.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'exam_session_id' => 'required|integer|exists:exam_sessions,id',
            'module_id' => 'required|integer',
            'group_id' => 'required|integer',
            'room_id' => 'required|integer',
            'exam_date' => 'required|date',
            'start_time' => 'required|string',
            'duration_minutes' => 'required|integer|min:1|max:480',
            'session_type' => 'nullable|string',
        ]);

        $guardService = app(ExamSchedulingGuardService::class);
        $holiday = $guardService->holidayOn(Carbon::parse($validated['exam_date']), $request->user()?->institution_id);
        if ($holiday && $request->boolean('block_holidays', true)) {
            return response()->json([
                'success' => false,
                'holiday' => $holiday,
                'message' => "Date bloquée : {$holiday} (jour férié / vacances académiques). Passez block_holidays=false pour forcer.",
            ], 422);
        }

        $exam = app(CreatePlannedExamAction::class)->execute($validated);
        $room = Room::find($validated['room_id']);
        $start = Carbon::parse($validated['exam_date'].' '.substr($validated['start_time'], 0, 5));
        $diagnostics = $room ? $guardService->evaluateExamSlot(
            $room,
            $start,
            $start->copy()->addMinutes((int) $validated['duration_minutes']),
            (int) $validated['group_id'],
            $request->user()?->institution_id,
            $exam->id
        ) : [];

        return response()->json([
            'success' => true,
            'message' => 'Examen créé avec succès.',
            'exam' => $exam->load(['module', 'group', 'room']),
            'diagnostics' => $diagnostics,
        ]);
    }

    public function reschedule(Request $request, Exam $exam): JsonResponse
    {
        $data = $request->validate([
            'exam_date' => 'required|date', 'start_time' => 'required|date_format:H:i',
            'room_id' => 'required|integer', 'duration_minutes' => 'required|integer|min:1|max:480',
            'planning_revision' => 'required|string|size:64', 'reason' => 'required|string|min:10|max:2000',
        ]);

        $exam = app(ReschedulePublishedExamAction::class)->execute($exam, $data);
        $exam->load('room');
        $studentUsers = Student::whereIn('id', $exam->seatings()->pluck('student_id'))->pluck('user_id');
        $notified = $studentUsers->merge($exam->surveillances()->pluck('professor_id'))->unique()->count();

        return response()->json([
            'success' => true,
            'message' => 'Épreuve reprogrammée, QR renouvelés et notifications portail enregistrées. Les emails doivent être renvoyés séparément.',
            'notified_count' => $notified,
            'exam' => $exam,
        ]);
    }

    public function updatePlanning(Request $request, Exam $exam): JsonResponse
    {
        $data = $request->validate([
            'exam_date' => 'required|date', 'start_time' => 'required|date_format:H:i',
            'room_id' => 'required|integer', 'duration_minutes' => 'required|integer|min:1|max:480',
            'planning_revision' => 'required|string|size:64',
        ]);
        $exam->loadMissing('room');
        $before = [
            'date' => $exam->exam_date?->format('d/m/Y'),
            'start_time' => $exam->start_time ? substr((string) $exam->start_time, 0, 5) : null,
            'room' => $exam->room?->name,
        ];

        $exam = app(CreatePlannedExamAction::class)->execute($data + $exam->only(['exam_session_id', 'module_id', 'group_id']), $exam);
        $exam->load('room');
        $notified = app(ExamSchedulingGuardService::class)->notifyExamChange($exam, $before, [
            'date' => $exam->exam_date?->format('d/m/Y'),
            'start_time' => $exam->start_time ? substr((string) $exam->start_time, 0, 5) : null,
            'room' => $exam->room?->name,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Planning enregistré.',
            'notified_count' => $notified,
            'exam' => $exam,
        ]);
    }

    /**
     * Vérifier les conflits de salle, de groupe, d'étudiants (rattrapage/dettes), jours fériés, surcharge et capacité examen 50%.
     */
    public function checkRoomConflict(Request $request): JsonResponse
    {
        $data = $request->validate([
            'room_id' => 'required|integer', 'group_id' => 'nullable|integer',
            'exam_date' => 'required|date', 'start_time' => 'required|date_format:H:i',
            'duration_minutes' => 'required|integer|min:1|max:480', 'exclude_exam_id' => 'nullable|integer',
        ]);
        $room = Room::where('institution_id', $request->user()->institution_id)->findOrFail($data['room_id']);
        $slot = ExamSlotCatalog::normalizeForStorage($data['start_time']);
        $start = Carbon::parse($data['exam_date'].' '.$slot['start_time']);
        $end = $start->copy()->addMinutes($slot['duration_minutes']);
        $busy = app(TimetableRoomGuard::class)->isRoomBusyAt((string) $room->id, $start, $end);
        $query = Exam::whereDate('exam_date', $data['exam_date'])->whereHas('examSession', fn ($q) => $q->where('institution_id', $request->user()->institution_id))
            ->when($data['exclude_exam_id'] ?? null, fn ($q, $id) => $q->whereKeyNot($id))
            ->where(fn ($q) => $q->where('room_id', $room->id)->orWhereHas('seatings', fn ($q) => $q->where('room_id', $room->id))->when($data['group_id'] ?? null, fn ($q, $id) => $q->orWhere('group_id', $id)));
        $conflict = $query->get()->contains(function ($exam) use ($start, $end, $data) {
            $other = Carbon::parse($data['exam_date'].' '.$exam->start_time);

            return $start->lt($other->copy()->addMinutes($exam->duration_minutes)) && $end->gt($other);
        });

        $diagnostics = app(ExamSchedulingGuardService::class)->evaluateExamSlot(
            $room,
            $start,
            $end,
            $data['group_id'] ?? null,
            $request->user()->institution_id,
            $data['exclude_exam_id'] ?? null
        );
        $hasStudentConflicts = ! empty($diagnostics['student_conflicts']);
        $hasConflict = $busy || $conflict || $hasStudentConflicts || $diagnostics['holiday'] !== null;

        $message = 'Aucun conflit détecté sur cet intervalle.';
        if ($diagnostics['holiday']) {
            $message = "Jour férié / vacances académiques détecté : {$diagnostics['holiday']}.";
        } elseif ($busy || $conflict) {
            $message = 'Chevauchement de salle, de groupe ou de réservation.';
        } elseif ($hasStudentConflicts) {
            $count = count($diagnostics['student_conflicts']);
            $message = "{$count} conflit(s) d'étudiant(s) déjà convoqué(s) sur un autre examen à ce créneau.";
        }

        return response()->json([
            'success' => true,
            'has_conflict' => $hasConflict,
            'message' => $message,
            'holiday' => $diagnostics['holiday'],
            'student_conflicts_count' => count($diagnostics['student_conflicts']),
            'student_conflicts' => array_slice($diagnostics['student_conflicts'], 0, 20),
            'overload_warnings' => $diagnostics['overload_warnings'],
            'capacity_warning' => $diagnostics['capacity_warning'],
            'effective_exam_capacity' => $diagnostics['effective_exam_capacity'],
            'expected_students' => $diagnostics['expected_students'],
        ]);
    }

    /**
     * Télécharger le planning des examens en PDF.
     */
    public function downloadExamTimetablePdf(Request $request)
    {
        $sessionType = strtoupper($request->query('session_type', 'NORMALE'));
        $filiereId = $request->query('filiere_id');

        $examsQuery = Exam::with(['module.filiere', 'room']);

        if (Schema::hasColumn('exams', 'session_type')) {
            if ($sessionType === 'RATTRAPAGE') {
                $examsQuery->whereRaw('LOWER(session_type) IN (?, ?)', ['rattrapage', 'resit']);
            } else {
                $examsQuery->where(fn ($q) => $q->whereRaw('LOWER(session_type) IN (?, ?, ?)', ['normale', 'normal', 'ordinaire'])->orWhereNull('session_type'));
            }
        } else {
            $examsQuery->whereHas('examSession', function ($q) use ($sessionType) {
                if ($sessionType === 'RATTRAPAGE') {
                    $q->whereRaw('LOWER(type) IN (?, ?)', ['rattrapage', 'resit']);
                } else {
                    $q->whereRaw('LOWER(type) IN (?, ?, ?)', ['normale', 'normal', 'ordinaire']);
                }
            });
        }

        if ($filiereId) {
            $examsQuery->whereHas('module', fn ($m) => $m->where('filiere_id', $filiereId));
        }

        $examsList = $examsQuery->orderBy('exam_date')->get()->map(fn ($e) => [
            'date' => $e->exam_date?->format('d/m/Y') ?? 'À fixer',
            'time' => $e->start_time ? substr($e->start_time, 0, 5).' ('.($e->duration_minutes ?? 120).'m)' : '—',
            'module' => $e->module->name ?? '—',
            'filiere' => $e->module->filiere->name ?? '—',
            'rooms' => $e->room->name ?? 'À affecter',
        ])->toArray();

        // Si vide, retourne un message au lieu de données mockées
        if (empty($examsList)) {
            return response()->json([
                'success' => false,
                'message' => 'Aucun examen trouvé pour cette session.',
            ], 404);
        }

        $filiere = $filiereId ? Filiere::find($filiereId) : null;
        $academicYear = AcademicYear::where('is_current', true)->first()?->displayLabel() ?? now()->format('Y').'/'.(now()->year + 1);
        $cacheSeed = implode('|', [
            'exam_timetable',
            $sessionType,
            (string) ($filiereId ?? 'all'),
            count($examsList),
            hash('sha256', json_encode($examsList) ?: ''),
            now()->toDateString(),
        ]);

        $pdfCache = app(PdfDiskCacheService::class);
        $cached = $pdfCache->remember('exam_timetable', $cacheSeed, function () use ($sessionType, $academicYear, $filiere, $examsList): string {
            return Pdf::loadView('pdf.timetable', [
                'session_name' => 'SESSION '.$sessionType,
                'session_type' => $sessionType,
                'academic_year' => $academicYear,
                'filiere_name' => $filiere?->name ?? 'Toutes les Filières',
                'exams' => $examsList,
                'date' => now()->format('d/m/Y'),
            ])->setPaper('a4', 'landscape')->output();
        }, $request->boolean('refresh'));

        return $pdfCache->respond($cached['path'], "Planning_Examens_{$sessionType}_".now()->year.'.pdf', false, $cached['hit']);
    }

    public function getSlots(Request $request): JsonResponse
    {
        app(ExamWorkflowGuard::class)->manage();

        return response()->json([
            'success' => true,
            'data' => ExamSlotCatalog::slotsFor($request->user()?->institution_id),
        ]);
    }

    public function getPolicy(Request $request): JsonResponse
    {
        app(ExamWorkflowGuard::class)->adminOnly();
        $service = app(ExamPolicyService::class);
        $instId = $request->user()?->institution_id;

        return response()->json([
            'success' => true,
            'data' => $service->get($instId),
            'defaults' => ExamPolicyService::defaults(),
        ]);
    }

    public function updatePolicy(Request $request): JsonResponse
    {
        app(ExamWorkflowGuard::class)->adminOnly();
        $validated = $request->validate([
            'slots' => 'sometimes|array|min:1|max:8',
            'slots.*.start' => 'required_with:slots|date_format:H:i',
            'slots.*.duration' => 'required_with:slots|integer|min:30|max:240',
            'slots.*.label' => 'nullable|string|max:60',
            'break_minutes' => 'sometimes|integer|min:0|max:60',
            'room_capacity_ratio' => 'sometimes|integer|min:20|max:100',
            'seating_order_mode' => 'sometimes|in:alphabetical,cne,anti_cheat_mixed',
            'auto_split_strategy' => 'sometimes|in:balanced,fill_first',
            'proctors_per_room' => 'sometimes|integer|min:1|max:6',
            'max_proctor_duties_per_day' => 'sometimes|integer|min:1|max:5',
            'max_proctor_hours_per_day' => 'sometimes|integer|min:2|max:12',
            'equity_overload_delta_hours' => 'sometimes|numeric|min:0.5|max:6',
            'max_exams_per_day' => 'sometimes|integer|min:1|max:4',
            'min_gap_minutes' => 'sometimes|integer|min:0|max:180',
            'absence_justification_hours' => 'sometimes|integer|min:12|max:168',
            'reminder_students_days_before' => 'sometimes|integer|min:0|max:7',
            'reminder_proctors_days_before' => 'sometimes|integer|min:0|max:7',
            'require_copies_discrepancy_reason' => 'sometimes|boolean',
        ]);

        $instId = (int) ($request->user()?->institution_id ?: 1);
        $policy = app(ExamPolicyService::class)->update($instId, $validated);

        return response()->json([
            'success' => true,
            'message' => 'Paramètres généraux des examens enregistrés.',
            'data' => $policy,
        ]);
    }

    public function resetPolicy(Request $request): JsonResponse
    {
        app(ExamWorkflowGuard::class)->adminOnly();
        $instId = (int) ($request->user()?->institution_id ?: 1);
        $policy = app(ExamPolicyService::class)->reset($instId);

        return response()->json([
            'success' => true,
            'message' => 'Paramètres réinitialisés aux valeurs officielles ENCG Fès.',
            'data' => $policy,
        ]);
    }

    public function getRepartition(int $exam): JsonResponse
    {
        return response()->json(app(ExamConvocationService::class)->getRepartitionData($exam));
    }

    public function moveStudentSeating(Request $request, int $exam): JsonResponse
    {
        $validated = $request->validate([
            'seating_id' => 'required|integer',
            'target_room_id' => 'required|integer',
            'target_seat_number' => 'nullable|integer|min:1|max:5000',
        ]);

        return response()->json(app(ExamConvocationService::class)->moveStudentSeating(
            $exam,
            (int) $validated['seating_id'],
            (int) $validated['target_room_id'],
            isset($validated['target_seat_number']) ? (int) $validated['target_seat_number'] : null
        ));
    }

    public function bulkMoveSeatings(Request $request, int $exam): JsonResponse
    {
        $validated = $request->validate([
            'seating_ids' => 'required|array|min:1',
            'seating_ids.*' => 'integer|distinct',
            'target_room_id' => 'required|integer',
        ]);

        return response()->json(app(ExamConvocationService::class)->bulkMoveSeatings(
            $exam,
            $validated['seating_ids'],
            (int) $validated['target_room_id']
        ));
    }

    public function splitRooms(Request $request, Exam $exam): JsonResponse
    {
        $validated = $request->validate([
            'room_ids' => 'required|array|min:1',
            'room_ids.*' => 'integer|distinct',
            'order_mode' => 'nullable|in:alphabetical,cne,anti_cheat_mixed',
            'strategy' => 'nullable|in:balanced,fill_first',
        ]);

        $result = app(ExamConvocationService::class)->splitExamAcrossRooms(
            $exam->id,
            $validated['room_ids'],
            $validated['order_mode'] ?? null,
            $validated['strategy'] ?? null
        );

        return response()->json($result);
    }

    public function downloadRoomKitZip(Request $request, int $examId)
    {
        $roomId = $request->integer('room_id') ?: null;
        $kit = app(ExamKitZipService::class)->buildRoomKitZip($examId, $roomId);

        return response()->download($kit['path'], $kit['filename'], [
            'Content-Type' => 'application/zip',
        ])->deleteFileAfterSend(true);
    }

    public function recordCustodyTransition(Request $request, Exam $exam): JsonResponse
    {
        app(ExamWorkflowGuard::class)->manage();

        $validated = $request->validate([
            'step' => 'required|in:handed_to_scolarite,handed_to_grader,returned_graded',
            'recipient_name' => 'required|string|min:2|max:150',
            'copies_count' => 'required|integer|min:0|max:5000',
            'notes' => 'nullable|string|max:500',
        ]);

        $actor = $request->user();
        $log = is_array($exam->custody_log) ? $exam->custody_log : [];
        $entry = [
            'step' => $validated['step'],
            'actor_id' => $actor?->id,
            'actor_name' => $actor?->name ?? 'Administration',
            'recipient_name' => trim($validated['recipient_name']),
            'copies_count' => (int) $validated['copies_count'],
            'notes' => isset($validated['notes']) ? trim((string) $validated['notes']) : null,
            'at' => now()->toIso8601String(),
        ];
        $log[] = $entry;

        $exam->update([
            'custody_status' => $validated['step'],
            'custody_log' => $log,
        ]);

        activity()
            ->causedBy($actor)
            ->performedOn($exam)
            ->withProperties($entry)
            ->log('exam_copies_custody_updated');

        return response()->json([
            'success' => true,
            'message' => 'Passation des copies enregistrée et horodatée.',
            'custody_status' => $exam->custody_status,
            'custody_log' => $exam->custody_log,
        ]);
    }

    /**
     * Télécharger l'affiche de porte d'examen en PDF.
     */
    public function downloadDoorSignPdf(Request $request, int $examId, ?int $roomId = null)
    {
        $roomId = $roomId ?: ($request->integer('room_id') ?: null);
        $exam = Exam::with(['module.filiere', 'group', 'room', 'examSession', 'surveillances.professor.user'])->findOrFail($examId);

        $room = $roomId ? Room::find($roomId) : $exam->room;

        $seatingsQuery = ExamSeating::with(['student.user'])
            ->where('exam_id', $examId);

        if ($room && $roomId) {
            $seatingsQuery->where('room_id', $roomId);
        }

        $seatings = $seatingsQuery->orderBy('seat_number')->get();

        $startTime = $exam->start_time ? substr($exam->start_time, 0, 5) : '08:30';
        $durationMins = $exam->duration_minutes ?: 120;
        $startParts = explode(':', $startTime);
        $totalStartMins = ((int) ($startParts[0] ?? 8) * 60) + (int) ($startParts[1] ?? 30);
        $totalEndMins = $totalStartMins + $durationMins;
        $endTime = sprintf('%02d:%02d', floor($totalEndMins / 60) % 24, $totalEndMins % 60);

        $examDate = $exam->exam_date ? Carbon::parse($exam->exam_date) : Carbon::today();
        $dateFormatted = $examDate->translatedFormat('l d F Y');

        $presidentName = null;
        $surveillantNames = [];
        foreach ($exam->surveillances as $s) {
            $pUser = $s->professor?->user ?? null;
            $pName = trim(($pUser?->first_name ?? '').' '.($pUser?->last_name ?? ''));
            if (! $pName && $s->professor) {
                $pName = trim(($s->professor->first_name ?? '').' '.($s->professor->last_name ?? ''));
            }
            if (! $pName) {
                continue;
            }

            if (in_array(strtolower($s->role ?? ''), ['president_salle', 'principal', 'responsable', 'surveillant principal'])) {
                $presidentName = 'Pr. '.$pName;
            } else {
                $surveillantNames[] = 'Pr. '.$pName;
            }
        }

        $cacheSeed = implode('|', [
            'door_sign',
            $exam->id,
            (string) ($room?->id ?? 'none'),
            (string) $exam->updated_at,
            $seatings->count(),
            (string) $seatings->max('updated_at'),
            implode(',', $surveillantNames),
            (string) $presidentName,
        ]);

        $pdfCache = app(PdfDiskCacheService::class);
        $cached = $pdfCache->remember('exam_door_sign', $cacheSeed, function () use (
            $exam,
            $room,
            $seatings,
            $startTime,
            $endTime,
            $durationMins,
            $dateFormatted,
            $presidentName,
            $surveillantNames
        ): string {
            return Pdf::loadView('pdf.exam_door_sign', [
                'exam' => $exam,
                'room' => $room ?? (object) ['name' => 'Non assignée', 'code' => 'N/A'],
                'seatings' => $seatings,
                'startTime' => $startTime,
                'endTime' => $endTime,
                'durationMins' => $durationMins,
                'dateFormatted' => $dateFormatted,
                'presidentName' => $presidentName,
                'surveillantNames' => $surveillantNames,
            ])->setPaper('a4', 'portrait')->output();
        }, $request->boolean('refresh'));

        return $pdfCache->respond($cached['path'], "Affiche_Porte_Examen_{$examId}.pdf", false, $cached['hit']);
    }

    /**
     * Export calendrier ICS des examens (session / filière) avec rappel 1h avant chaque épreuve.
     */
    public function exportExamTimetableIcs(Request $request)
    {
        $sessionType = strtoupper($request->query('session_type', 'NORMALE'));
        $filiereId = $request->query('filiere_id');

        $examsQuery = Exam::with(['module.filiere', 'room'])
            ->whereHas('examSession', fn ($q) => $q->where('institution_id', $request->user()->institution_id));

        if (Schema::hasColumn('exams', 'session_type')) {
            if ($sessionType === 'RATTRAPAGE') {
                $examsQuery->whereRaw('LOWER(session_type) IN (?, ?)', ['rattrapage', 'resit']);
            } else {
                $examsQuery->where(fn ($q) => $q->whereRaw('LOWER(session_type) IN (?, ?, ?)', ['normale', 'normal', 'ordinaire'])->orWhereNull('session_type'));
            }
        } else {
            $examsQuery->whereHas('examSession', function ($q) use ($sessionType) {
                if ($sessionType === 'RATTRAPAGE') {
                    $q->whereRaw('LOWER(type) IN (?, ?)', ['rattrapage', 'resit']);
                } else {
                    $q->whereRaw('LOWER(type) IN (?, ?, ?)', ['normale', 'normal', 'ordinaire']);
                }
            });
        }
        if ($filiereId) {
            $examsQuery->whereHas('module', fn ($m) => $m->where('filiere_id', $filiereId));
        }

        $events = $examsQuery->orderBy('exam_date')->get()->map(fn (Exam $e) => [
            'uid' => "exam-{$e->id}",
            'summary' => 'Examen : '.($e->module?->name ?? 'Module'),
            'date' => $e->exam_date?->format('Y-m-d') ?? '',
            'start_time' => (string) ($e->start_time ?? '08:30'),
            'duration_minutes' => (int) ($e->duration_minutes ?: 120),
            'location' => $e->room?->name ?? 'ENCG Fès',
            'description' => 'Filière : '.($e->module?->filiere?->name ?? '—').' | Session : '.$sessionType,
        ]);

        $ics = app(ExamIcsExporter::class)->build("Examens ENCG Fès ({$sessionType})", $events);

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"Examens_ENCG_{$sessionType}.ics\"",
        ]);
    }

    /**
     * Export calendrier ICS personnel des examens publiés pour l'étudiant connecté (rappel 1h).
     */
    public function exportStudentExamsIcs(Request $request)
    {
        $student = Student::where('user_id', $request->user()->id)->firstOrFail();

        $yearId = AcademicContext::yearId();

        $seatings = ExamSeating::with(['exam.module', 'exam.examSession', 'room'])
            ->where('student_id', $student->id)
            ->when($yearId, fn ($q) => $q->whereHas('exam.examSession', fn ($sq) => $sq->where('academic_year_id', $yearId)))
            ->where(fn ($q) => $q->whereNotNull('sent_at')->orWhereIn('status', ['sent', 'present', 'absent', 'late']))
            ->get();

        $events = $seatings->map(fn (ExamSeating $s) => [
            'uid' => "student-exam-{$s->id}",
            'summary' => 'Examen : '.($s->exam?->module?->name ?? 'Épreuve'),
            'date' => $s->exam?->exam_date?->format('Y-m-d') ?? '',
            'start_time' => (string) ($s->exam?->start_time ?? '08:30'),
            'duration_minutes' => (int) ($s->exam?->duration_minutes ?: 120),
            'location' => ($s->room?->name ?? 'Salle').' · Table N° '.ExamConvocationService::seatNumberFor($s),
            'description' => 'Convocation officielle ENCG Fès — Présentez-vous 15 min avant avec votre carte étudiant.',
        ]);

        $ics = app(ExamIcsExporter::class)->build('Mes Examens — ENCG Fès', $events);

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="Mes_Examens_ENCG.ics"',
        ]);
    }

    /**
     * Export calendrier ICS des surveillances pour l'enseignant connecté (rappel 1h).
     */
    public function exportProfessorSurveillancesIcs(Request $request)
    {
        $surveillances = ExamSurveillance::with(['exam.module', 'exam.room', 'exam.examSession'])
            ->where('professor_id', $request->user()->id)
            ->whereHas('exam.examSession', fn ($q) => $q->where('institution_id', $request->user()->institution_id))
            ->get();

        $events = $surveillances->map(fn (ExamSurveillance $s) => [
            'uid' => "surveillance-{$s->id}",
            'summary' => 'Surveillance : '.($s->exam?->module?->name ?? 'Épreuve'),
            'date' => $s->exam?->exam_date?->format('Y-m-d') ?? '',
            'start_time' => (string) ($s->exam?->start_time ?? '08:30'),
            'duration_minutes' => (int) ($s->exam?->duration_minutes ?: 120),
            'location' => $s->exam?->room?->name ?? 'ENCG Fès',
            'description' => 'Rôle : '.($s->role ?: 'Surveillant').' — Convocation officielle ENCG Fès.',
        ]);

        $ics = app(ExamIcsExporter::class)->build('Mes Surveillances — ENCG Fès', $events);

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="Mes_Surveillances_ENCG.ics"',
        ]);
    }
}
