<?php

namespace App\Services\Academic;

use App\Mail\ConvocationEmail;
use App\Mail\ProfessorConvocationEmail;
use App\Models\Exam;
use App\Models\ExamIncident;
use App\Models\ExamSeating;
use App\Models\ExamSession;
use App\Models\ExamSurveillance;
use App\Models\Room;
use App\Models\Student;
use App\Models\StudentRegistration;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class ExamConvocationService
{
    /**
     * Générer les convocations pour tous les examens d'une session.
     */
    public function generateSessionConvocations(int $sessionId): array
    {
        $session = ExamSession::with(['exams.group.students', 'exams.module'])->findOrFail($sessionId);

        $totalGenerated = 0;

        foreach ($session->exams as $exam) {
            $res = $this->generateConvocations($exam->id);
            $totalGenerated += $res['generated_count'] ?? 0;
        }

        return [
            'success' => true,
            'message' => "{$totalGenerated} Convocations générées avec succès pour la session.",
            'generated_count' => $totalGenerated,
        ];
    }

    /**
     * Générer les convocations pour un examen spécifique.
     */
    public function generateConvocations(int $examId): array
    {
        app(ExamWorkflowGuard::class)->manage();
        $exam = Exam::with(['group.students', 'module', 'seatings', 'examSession'])->findOrFail($examId);
        app(ExamWorkflowGuard::class)->mutableSession($exam->examSession);
        abort_if($exam->is_locked, 409, 'PV verrouillé.');
        $defaultRoomId = $exam->room_id;

        $existingSeatings = ExamSeating::where('exam_id', $examId)->get();

        if ($existingSeatings->isNotEmpty()) {
            $students = Student::whereIn('id', $existingSeatings->pluck('student_id'))->get();
        } else {
            $students = $this->resolveStudentsForExam($exam);
        }

        abort_if($students->isEmpty(), 422, 'Aucun étudiant inscrit dans le groupe de cette épreuve.');
        if ($existingSeatings->isEmpty()) {
            $room = Room::where('institution_id', $exam->examSession->institution_id)->whereKey($defaultRoomId)->firstOrFail();
            abort_if(! $room->is_available || $students->count() > ($room->exam_capacity ?? floor($room->capacity / 2)), 422, 'Salle indisponible ou capacité d’examen insuffisante.');
        }
        // A retry must keep printed QR codes, room allocations and seat numbers stable.
        foreach ($students as $index => $student) {
            $seat = ExamSeating::firstOrNew(['exam_id' => $examId, 'student_id' => $student->id]);
            if (! $seat->exists) {
                $seat->fill(['room_id' => $defaultRoomId, 'seat_number' => $index + 1]);
            }
            if (! $seat->qr_token) {
                $seat->qr_token = Str::uuid()->toString();
            }
            if ($seat->isDirty()) {
                $seat->save();
            }
        }

        ExamSurveillance::where('exam_id', $examId)
            ->whereNull('qr_token')
            ->get()
            ->each(fn ($s) => $s->update(['qr_token' => Str::uuid()->toString()]));

        $finalCount = ExamSeating::where('exam_id', $examId)->count();

        return [
            'success' => true,
            'message' => "{$finalCount} Convocations générées avec succès (places anti-triche assignées).",
            'generated_count' => $finalCount,
        ];
    }

    /**
     * Liste des étudiants convoqués pour une épreuve.
     */
    private function resolveStudentsForExam(Exam $exam): Collection
    {
        $ids = StudentRegistration::where('group_id', $exam->group_id)->where('academic_year_id', $exam->examSession->academic_year_id)
            ->whereIn('status', ['academic_validated', 'admin_validated'])->pluck('student_id');
        $ids = app(ExamWorkflowGuard::class)->eligibleCandidates($exam->examSession, $exam->module_id, $ids);

        return $this->orderStudentsForExam($exam->id, Student::whereIn('id', $ids)->get());
    }

    /**
     * Mélange déterministe par épreuve : un même étudiant n'a jamais la même place N à chaque examen.
     */
    private function orderStudentsForExam(int $examId, Collection $students): Collection
    {
        return $students->unique('id')->sortBy(function ($student) use ($examId) {
            $studentKey = (string) ($student->id ?? $student);

            return sprintf('%08x', crc32($examId.'|'.$studentKey));
        })->values();
    }

    /**
     * Crée ou met à jour les places — numérotation 1..N selon l'ordre mélangé par épreuve.
     */
    private function assignAntiCheatSeatsForExam(int $examId, Collection $students, ?int $defaultRoomId): void
    {
        $ordered = $this->orderStudentsForExam($examId, $students);

        foreach ($ordered as $index => $student) {
            $seating = ExamSeating::firstOrNew([
                'exam_id' => $examId,
                'student_id' => $student->id,
            ]);

            if (empty($seating->room_id) && $defaultRoomId) {
                $seating->room_id = $defaultRoomId;
            }
            if (empty($seating->qr_token)) {
                $seating->qr_token = Str::uuid()->toString();
            }

            $seating->seat_number = $index + 1;
            $seating->save();
        }
    }

    /**
     * Carte exam_id → student_id → numéro de place (ordre anti-triche).
     */
    public static function buildSeatMapForExam(int $examId): array
    {
        $studentIds = ExamSeating::where('exam_id', $examId)->pluck('student_id');

        $ordered = $studentIds->sortBy(function ($studentId) use ($examId) {
            return sprintf('%08x', crc32($examId.'|'.$studentId));
        })->values();

        $map = [];
        foreach ($ordered as $index => $studentId) {
            $map[(string) $studentId] = $index + 1;
        }

        return $map;
    }

    public static function seatNumberFor(ExamSeating $seating): int
    {
        $map = self::buildSeatMapForExam((int) $seating->exam_id);
        $key = (string) $seating->student_id;

        return $map[$key] ?? (int) ($seating->seat_number ?: 1);
    }

    /**
     * Envoyer les emails pour un examen spécifique.
     */
    public function sendEmails(int $examId): array
    {
        $exam = Exam::findOrFail($examId);
        $seatingIds = ExamSeating::where('exam_id', $examId)->pluck('id')->toArray();

        if (empty($seatingIds)) {
            $this->generateConvocations($examId);
            $seatingIds = ExamSeating::where('exam_id', $examId)->pluck('id')->toArray();
        }

        if (empty($seatingIds)) {
            return ['success' => false, 'message' => 'Aucune convocation à envoyer pour cet examen.'];
        }

        $sessionId = $exam->exam_session_id ?? 1;

        return $this->sendBatchEmails($sessionId, $seatingIds);
    }

    /**
     * Envoyer les emails pour toutes les convocations non envoyées.
     */
    public function sendSessionEmails(int $sessionId): array
    {
        $examIds = Exam::where('exam_session_id', $sessionId)->pluck('id');

        $seatingIds = ExamSeating::whereIn('exam_id', $examIds)
            ->whereNull('sent_at')
            ->pluck('id')
            ->toArray();

        if (empty($seatingIds)) {
            $seatingIds = ExamSeating::whereIn('exam_id', $examIds)->pluck('id')->toArray();
        }

        if (empty($seatingIds)) {
            return ['success' => false, 'message' => 'Aucune convocation à envoyer.'];
        }

        return $this->sendBatchEmails($sessionId, $seatingIds);
    }

    /**
     * Envoyer les emails par lot — un email par étudiant avec tous ses examens.
     */
    public function sendBatchEmails(int $sessionId, array $seatingIds): array
    {
        app(ExamWorkflowGuard::class)->manage();
        app(ExamWorkflowGuard::class)->session(ExamSession::findOrFail($sessionId));
        $studentIds = ExamSeating::whereHas('exam', fn ($q) => $q->where('exam_session_id', $sessionId))->whereIn('id', $seatingIds)->pluck('student_id')->unique();

        if ($studentIds->isEmpty()) {
            return ['success' => false, 'message' => 'Aucun étudiant sélectionné.'];
        }

        $seatings = ExamSeating::with([
            'student.user',
            'exam.module.filiere',
            'exam.examSession',
            'exam.surveillances.professor.user',
            'room',
        ])
            ->whereIn('student_id', $studentIds)
            ->orderBy('exam_id')
            ->get()
            ->groupBy('student_id');

        $sentCount = 0;

        foreach ($seatings as $studentId => $studentSeatings) {
            $first = $studentSeatings->first();
            $email = $first->student->user->email ?? null;
            if (! $email) {
                continue;
            }

            $examsData = $studentSeatings->map(function ($s) {
                $profName = $s->exam->surveillances->first()?->professor?->user?->name
                    ?? $s->exam->surveillances->first()?->professor?->name
                    ?? '—';

                return [
                    'moduleName' => $s->exam->module->name ?? 'N/A',
                    'examDate' => $s->exam->exam_date?->format('d/m/Y') ?? 'N/A',
                    'examTime' => $s->exam->start_time ? substr($s->exam->start_time, 0, 5) : 'N/A',
                    'roomName' => $s->room->name ?? 'N/A',
                    'seatNumber' => $s->seat_number ? ('N° '.$s->seat_number) : '-',
                    'professorName' => $profName,
                    'qrToken' => $s->qr_token,
                ];
            })->values()->toArray();

            $qrToken = $first->qr_token ?? Str::uuid()->toString();
            $qrCodeBase64 = $this->generateQrBase64($qrToken);

            $semNum = (int) ($first->exam->module->semester_number ?? 1);
            $niveauName = match (true) {
                $semNum <= 2 => '1ère Année',
                $semNum <= 4 => '2ème Année',
                $semNum <= 6 => '3ème Année',
                $semNum <= 8 => '4ème Année',
                default => '5ème Année',
            };

            $pdfExamsData = $studentSeatings->map(function ($s) {
                $profName = $s->exam->surveillances->first()?->professor?->user?->name
                    ?? $s->exam->surveillances->first()?->professor?->name
                    ?? '—';

                return [
                    'date' => $s->exam->exam_date?->format('d/m/Y') ?? 'N/A',
                    'time' => $s->exam?->formattedTimeRange() ?? '--:--',
                    'module' => $s->exam->module->name ?? 'N/A',
                    'enseignant' => $profName,
                    'room' => $s->room->name ?? 'N/A',
                    'seat' => 'N° '.self::seatNumberFor($s),
                ];
            })->values()->toArray();

            $pdfData = [
                'session_name' => $first->exam->examSession->name ?? 'Session d\'Examens',
                'session_type' => 'ORDINAIRE',
                'person_id' => $first->student->cne ?? 'N/A',
                'person_name' => strtoupper($first->student->user->name ?? ''),
                'filiere_name' => $first->exam->module->filiere->name ?? 'N/A',
                'niveau_name' => $niveauName,
                'exams' => $pdfExamsData,
                'qr_token' => $qrToken,
                'qrCodeBase64' => $qrCodeBase64,
            ];

            $emailData = [
                'studentName' => $first->student->user->name ?? 'Étudiant',
                'sessionName' => $first->exam->examSession->name ?? 'Session',
                'exams' => $examsData,
            ];

            try {
                $pdf = Pdf::loadView('pdf.convocation', $pdfData);

                Mail::to($email)->send(new ConvocationEmail($emailData, $pdf->output()));

                ExamSeating::whereIn('id', $studentSeatings->pluck('id'))->update(['sent_at' => now()]);
                $sentCount++;
            } catch (\Throwable $e) {
                Log::error('Erreur email convocation: '.$email.' — '.$e->getMessage());

                return ['success' => false, 'message' => 'Erreur d\'envoi pour '.$email, 'sent_count' => $sentCount];
            }
        }

        return ['success' => true, 'message' => "{$sentCount} étudiant(s) notifié(s)."];
    }

    /**
     * Envoyer les emails aux surveillants.
     */
    public function sendBatchSurveillantsEmails(int $sessionId, array $surveillanceIds): array
    {
        app(ExamWorkflowGuard::class)->manage();
        app(ExamWorkflowGuard::class)->session(ExamSession::findOrFail($sessionId));
        $session = ExamSession::with(['exams.module', 'exams.room'])->findOrFail($sessionId);
        $examIds = $session->exams->pluck('id');

        $surveillances = ExamSurveillance::with(['exam.module', 'room'])
            ->whereIn('exam_id', $examIds)
            ->whereIn('id', $surveillanceIds)
            ->get()
            ->groupBy('professor_id');

        $sentCount = 0;

        foreach ($surveillances as $professorId => $profSurveillances) {
            $professor = User::with('professor')->find($professorId);
            $professorRecord = $professor?->professor;
            if (! $professor?->email) {
                continue;
            }

            foreach ($profSurveillances as $s) {
                if (empty($s->qr_token)) {
                    $s->update(['qr_token' => Str::uuid()->toString()]);
                }
            }

            $primaryToken = $profSurveillances->first()->fresh()?->qr_token ?? Str::uuid()->toString();

            $profExams = $profSurveillances->map(function ($s) {
                $token = $s->fresh()?->qr_token;

                return [
                    'moduleName' => $s->exam->module->name ?? 'N/A',
                    'examDate' => $s->exam->exam_date?->format('Y-m-d') ?? 'N/A',
                    'examTime' => $s->exam->start_time ?? 'N/A',
                    'roomName' => $s->room->name ?? 'N/A',
                    'role' => $s->role ?? 'Surveillant',
                    'qrToken' => $token,
                ];
            })->values()->toArray();

            $profPdfExams = $profSurveillances->map(fn ($s) => [
                'date' => $s->exam->exam_date?->format('d/m/Y') ?? 'N/A',
                'time' => $s->exam?->formattedTimeRange() ?? 'N/A',
                'module' => $s->exam->module->name ?? 'N/A',
                'room' => $s->room->name ?? 'N/A',
                'role' => $s->role ?? 'Surveillant',
            ])->values()->toArray();

            $professorData = [[
                'id' => $professor->id,
                'person_name' => strtoupper($professor->name ?? $professorRecord?->name ?? ''),
                'person_id' => $professor->cin ?? $professorRecord?->cin ?? '—',
                'department_name' => $professorRecord?->department?->name,
                'department_label' => $professorRecord?->departmentDisplayLabel() ?? 'Corps Professoral — ENCG Fès',
                'filiere_name' => $professorRecord?->departmentDisplayLabel() ?? 'Corps Professoral — ENCG Fès',
                'person_role' => $profExams[0]['role'] ?? 'Surveillant',
                'session_name' => $session->name,
                'session_type' => '',
                'exams' => $profPdfExams,
                'qr_token' => $primaryToken,
                'qrCodeBase64' => null,
            ]];

            $baseUrl = config('app.url') ? rtrim(config('app.url'), '/') : 'http://localhost';
            if (str_contains($baseUrl, 'encg_nginx') || str_contains($baseUrl, 'localhost')) {
                $baseUrl = 'http://localhost';
            }
            $confirmUrl = $baseUrl.'/api/verify/surveillance/'.$primaryToken.'/confirm';

            $emailData = [
                'professorName' => $professor->name,
                'sessionName' => $session->name,
                'exams' => $profExams,
                'confirmUrl' => $confirmUrl,
            ];

            try {
                $pdf = Pdf::loadView('pdf.convocations_profs_batch', ['professorsData' => $professorData]);

                Mail::to($professor->email)->send(new ProfessorConvocationEmail($emailData, $pdf->output()));

                ExamSurveillance::whereIn('id', $profSurveillances->pluck('id'))->update(['sent_at' => now()]);
                $sentCount++;
            } catch (\Throwable $e) {
                Log::error('Erreur email surveillant: '.$professor->email.' — '.$e->getMessage());

                return ['success' => false, 'message' => 'Erreur d\'envoi pour '.$professor->email, 'sent_count' => $sentCount];
            }
        }

        return ['success' => true, 'message' => "{$sentCount} surveillant(s) notifié(s)."];
    }

    /**
     * Vérifier une convocation par QR token.
     */
    public function verifyByReference(string $reference): array
    {
        $seating = ExamSeating::with(['student.user', 'exam.module', 'exam.room'])
            ->where('qr_token', $reference)
            ->first();

        if (! $seating) {
            return ['success' => false, 'message' => 'Convocation introuvable.'];
        }

        return [
            'success' => true,
            'data' => [
                'student_name' => $seating->student->user->name ?? 'N/A',
                'module' => $seating->exam->module->name ?? 'N/A',
                'room' => $seating->exam->room->name ?? 'N/A',
                'date' => $seating->exam->exam_date?->format('Y-m-d') ?? 'N/A',
                'status' => $seating->is_present ? 'present' : 'absent',
            ],
        ];
    }

    /**
     * Marquer la présence par QR token.
     */
    public function markAsPresent(string $reference): array
    {
        $seating = ExamSeating::where('qr_token', $reference)->first();

        if (! $seating) {
            return ['success' => false, 'message' => 'Convocation introuvable.'];
        }

        app(ExamWorkflowGuard::class)->attendance($seating->exam, $seating->room_id);
        $seating->update(['status' => 'present', 'is_present' => true]);

        return ['success' => true, 'message' => 'Présence enregistrée.'];
    }

    /**
     * Scanner un QR code et marquer la présence.
     */
    public function scanQr(int $examId, string $qrToken): array
    {
        $seating = ExamSeating::where('exam_id', $examId)->where('qr_token', $qrToken)->first();

        if (! $seating) {
            return ['success' => false, 'message' => 'QR Code invalide.'];
        }

        app(ExamWorkflowGuard::class)->attendance($seating->exam, $seating->room_id);
        $seating->update(['status' => 'present', 'is_present' => true]);

        $student = Student::with('user')->find($seating->student_id);

        return [
            'success' => true,
            'student_name' => $student->user->name ?? 'Inconnu',
            'status' => 'present',
            'time' => now()->toTimeString(),
            'message' => 'Présence validée.',
        ];
    }

    /**
     * Statistiques en direct pour un examen.
     */
    public function getLiveStats(int $examId): array
    {
        $exam = Exam::with(['module.filiere', 'group'])->findOrFail($examId);
        app(ExamWorkflowGuard::class)->viewExam($exam);
        $total = ExamSeating::where('exam_id', $examId)->count();
        $present = ExamSeating::where('exam_id', $examId)->where('is_present', true)->count();

        $latestScans = ExamSeating::with('student.user')
            ->where('exam_id', $examId)
            ->where('is_present', true)
            ->latest('updated_at')
            ->limit(50)
            ->get()
            ->map(fn ($s) => [
                'student_name' => $s->student->user->name ?? 'N/A',
                'scan_time' => $s->updated_at,
            ]);

        return [
            'success' => true,
            'data' => [
                'exam' => $exam ? [
                    'module_name' => $exam->module->name ?? 'N/A',
                    'filiere_name' => $exam->module->filiere->name ?? 'N/A',
                    'group_name' => $exam->group->name ?? 'N/A',
                ] : null,
                'total_students' => $total,
                'present' => $present,
                'absent' => ExamSeating::where('exam_id', $examId)->where('is_present', false)->count(),
                'unrecorded' => ExamSeating::where('exam_id', $examId)->whereNull('is_present')->count(),
                'latest_scans' => $latestScans,
            ],
        ];
    }

    /**
     * Stats globales pour une session.
     */
    public function getGlobalLiveStats(int $sessionId): array
    {
        $session = ExamSession::with('exams')->find($sessionId);
        if (! $session) {
            return ['success' => false, 'message' => 'Session introuvable.'];
        }

        app(ExamWorkflowGuard::class)->manage();
        app(ExamWorkflowGuard::class)->session($session);
        $examIds = $session->exams->pluck('id');

        $totalStudents = ExamSeating::whereIn('exam_id', $examIds)->count();
        $presentStudents = ExamSeating::whereIn('exam_id', $examIds)->where('is_present', true)->count();

        $totalSurveillants = ExamSurveillance::whereIn('exam_id', $examIds)->count();
        $confirmedSurveillants = ExamSurveillance::whereIn('exam_id', $examIds)->whereNotNull('confirmed_at')->count();

        return [
            'success' => true,
            'data' => [
                'session_name' => $session->name,
                'students' => ['total' => $totalStudents, 'present' => $presentStudents, 'absent' => ExamSeating::whereIn('exam_id', $examIds)->where('is_present', false)->count(), 'unrecorded' => ExamSeating::whereIn('exam_id', $examIds)->whereNull('is_present')->count(), 'latest_scans' => []],
                'professors' => ['total' => $totalSurveillants, 'confirmed' => $confirmedSurveillants, 'present' => ExamSurveillance::whereIn('exam_id', $examIds)->where('has_attended', true)->count(), 'absent' => ExamSurveillance::whereIn('exam_id', $examIds)->where('has_attended', false)->count(), 'latest_confirmations' => []],
            ],
        ];
    }

    /**
     * Détails d'un examen.
     */
    public function getExamDetails(int $examId): array
    {
        $exam = Exam::with(['module.filiere', 'group', 'room'])->findOrFail($examId);
        app(ExamWorkflowGuard::class)->viewExam($exam);

        $rawSeatings = ExamSeating::with(['student.user', 'room'])
            ->where('exam_id', $examId)
            ->orderBy('id', 'asc')
            ->get();

        $seatings = $rawSeatings->map(function ($seat) {
            $seat->cne = $seat->student?->cne ?? '—';
            $seat->student_name = $seat->student?->user?->name ?? '—';

            return $seat;
        })->sortBy('seat_number')->values();

        $surveillances = ExamSurveillance::with(['professor.user', 'room'])
            ->where('exam_id', $examId)
            ->get();

        $incidents = ExamIncident::with(['student.user', 'reporter'])
            ->where('exam_id', $examId)
            ->latest()
            ->get()
            ->unique('student_id')
            ->values();

        $principal = $surveillances->first(fn ($row) => in_array($row->role, ['president_salle', 'Surveillant Principal']) && $row->signed_at);
        $secondary = $surveillances->first(fn ($row) => ! in_array($row->role, ['president_salle', 'Surveillant Principal']) && $row->signed_at);
        $exam->principal_signature = $principal ? ($principal->signature_data ?: 'DIGITAL_CERTIFIED_STAMP_ENCG') : null;
        $exam->secondary_signature = $secondary ? ($secondary->signature_data ?: 'DIGITAL_CERTIFIED_STAMP_ENCG') : null;
        $exam->signature_data = $exam->principal_signature;
        $exam->seal = $exam->is_locked ? $exam->documentSeal() : null;
        $exam->planning_revision = $exam->planningRevision();

        return [
            'success' => true,
            'data' => compact('exam', 'seatings', 'surveillances', 'incidents'),
        ];
    }

    /**
     * Stats de convocations pour une session.
     */
    public function getSessionConvocationStats(int $sessionId): array
    {
        $examIds = Exam::where('exam_session_id', $sessionId)->pluck('id');

        if ($examIds->isEmpty()) {
            return ['success' => true, 'data' => ['students' => [], 'surveillants' => []]];
        }

        $totalSeatings = ExamSeating::whereIn('exam_id', $examIds)->count();
        $generated = ExamSeating::whereIn('exam_id', $examIds)->whereNotNull('qr_token')->pluck('student_id')->unique()->count();
        $sent = ExamSeating::whereIn('exam_id', $examIds)->whereNotNull('sent_at')->pluck('student_id')->unique()->count();
        $totalStudents = ExamSeating::whereIn('exam_id', $examIds)->pluck('student_id')->unique()->count();

        $totalSurveillants = ExamSurveillance::whereIn('exam_id', $examIds)->pluck('professor_id')->unique()->count();
        $surveillantsGenerated = ExamSurveillance::whereIn('exam_id', $examIds)->whereNotNull('qr_token')->pluck('professor_id')->unique()->count();
        $confirmed = ExamSurveillance::whereIn('exam_id', $examIds)->whereNotNull('confirmed_at')->count();

        return [
            'success' => true,
            'data' => [
                'students' => [
                    'total' => $totalStudents,
                    'generated' => $generated,
                    'sent' => $sent,
                ],
                'surveillants' => [
                    'total' => $totalSurveillants,
                    'generated' => $surveillantsGenerated,
                    'confirmed' => $confirmed,
                ],
            ],
        ];
    }

    /**
     * Lister les convocations d'une session.
     */
    public function getSessionConvocationsList(int $sessionId, array $filters = []): array
    {
        $examIds = Exam::where('exam_session_id', $sessionId)->pluck('id');
        if ($examIds->isEmpty()) {
            return ['success' => true, 'data' => ['students' => [], 'surveillants' => []]];
        }

        $studentsQuery = ExamSeating::with(['student.user', 'exam.module.filiere', 'exam.group', 'room'])
            ->whereIn('exam_id', $examIds);

        if (! empty($filters['filiere'])) {
            $studentsQuery->whereHas('exam.module.filiere', function ($q) use ($filters) {
                $q->where('code', $filters['filiere'])->orWhere('name', $filters['filiere']);
            });
        }

        $students = $studentsQuery->orderBy('exam_id')->get()->map(function ($s) {
            $user = $s->student?->user;
            $name = trim(($user?->first_name ?? '').' '.($user?->last_name ?? ''));
            if (empty($name)) {
                $name = $user?->name ?? '—';
            }

            return [
                'id' => $s->id,
                'student_id' => $s->student_id,
                'student_name' => $name,
                'cne' => $s->student?->cne ?? '—',
                'cin' => $s->student?->cin ?? ($user?->cin ?? '—'),
                'filiere' => $s->exam?->module?->filiere?->name ?? ($s->exam?->module?->filiere?->code ?? '—'),
                'group_name' => $s->exam?->group?->name ?? '—',
                'exam_name' => $s->exam?->module?->name ?? '—',
                'exam_date' => $s->exam?->exam_date?->format('Y-m-d'),
                'start_time' => $s->exam?->start_time ? substr($s->exam->start_time, 0, 5) : '—',
                'room_name' => $s->room?->name ?? ($s->exam?->room?->name ?? '—'),
                'seat_number' => ExamConvocationService::seatNumberFor($s),
                'qr_token' => $s->qr_token,
                'sent_at' => $s->sent_at,
                'is_present' => (bool) $s->is_present,
            ];
        })->values()->toArray();

        $surveillants = ExamSurveillance::with(['professor.user', 'exam.module', 'room'])
            ->whereIn('exam_id', $examIds)
            ->orderBy('exam_id')
            ->get()
            ->map(function ($s) {
                $user = $s->professor?->user ?? ($s->professor instanceof User ? $s->professor : User::find($s->professor_id));
                $name = trim(($user?->first_name ?? '').' '.($user?->last_name ?? ''));
                if (empty($name)) {
                    $name = $user?->name ?? ($s->professor?->name ?? '—');
                }

                return [
                    'id' => $s->id,
                    'professor_id' => $s->professor_id,
                    'professor_name' => $name,
                    'professor_email' => $user?->email ?? '',
                    'cin' => $user?->cin ?? '—',
                    'exam_name' => $s->exam?->module?->name ?? '—',
                    'room_name' => $s->room?->name ?? ($s->exam?->room?->name ?? '—'),
                    'exam_date' => $s->exam?->exam_date?->format('Y-m-d'),
                    'start_time' => $s->exam?->start_time ? substr($s->exam->start_time, 0, 5) : '—',
                    'role' => $s->role ?? 'Surveillant',
                    'has_attended' => (bool) $s->has_attended,
                    'sent_at' => $s->sent_at,
                    'qr_token' => $s->qr_token,
                    'confirmed_at' => $s->confirmed_at,
                ];
            })->values()->toArray();

        return ['success' => true, 'data' => compact('students', 'surveillants')];
    }

    /**
     * Scinde automatiquement les étudiants d'une épreuve sur une ou plusieurs salles
     * selon la politique d'examen configurable (ordre + stratégie de remplissage).
     *
     * @param  array<int>  $roomIds
     */
    public function splitExamAcrossRooms(int $examId, array $roomIds, ?string $orderMode = null, ?string $strategy = null): array
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();

        $exam = Exam::with(['examSession', 'group.students.user', 'module'])->findOrFail($examId);
        $guard->mutableSession($exam->examSession);
        abort_if($exam->is_locked, 409, 'PV verrouillé : répartition multi-salles impossible.');

        $policy = app(ExamPolicyService::class)->get($exam->examSession->institution_id);
        $resolvedOrder = in_array($orderMode, ['alphabetical', 'cne', 'anti_cheat_mixed'], true)
            ? $orderMode
            : (string) ($policy['seating_order_mode'] ?? 'alphabetical');
        $resolvedStrategy = in_array($strategy, ['balanced', 'fill_first'], true)
            ? $strategy
            : (string) ($policy['auto_split_strategy'] ?? 'balanced');

        $uniqueRoomIds = collect($roomIds)->map(fn ($id) => (int) $id)->filter()->unique()->values()->all();
        abort_if(count($uniqueRoomIds) < 1, 422, 'Sélectionnez au moins 1 salle pour répartir l’épreuve.');

        $rooms = Room::where('institution_id', $exam->examSession->institution_id)
            ->whereIn('id', $uniqueRoomIds)
            ->where('is_available', true)
            ->get()
            ->sortBy(fn ($r) => array_search((int) $r->id, $uniqueRoomIds, true))
            ->values();

        abort_if($rooms->count() !== count($uniqueRoomIds), 422, 'Une ou plusieurs salles sélectionnées sont introuvables ou indisponibles.');

        // Verify none of the selected rooms has an overlapping exam on the same date/time
        if ($exam->exam_date) {
            $examDateStr = Carbon::parse($exam->exam_date)->toDateString();
            $eParts = explode(':', substr((string) ($exam->start_time ?: '08:30'), 0, 5));
            $eStart = ((int) ($eParts[0] ?? 8) * 60) + (int) ($eParts[1] ?? 30);
            $eEnd = $eStart + (int) ($exam->duration_minutes ?: 120);

            $otherExams = Exam::where('id', '!=', $exam->id)
                ->whereIn('room_id', $uniqueRoomIds)
                ->whereDate('exam_date', $examDateStr)
                ->get();

            foreach ($otherExams as $other) {
                $oParts = explode(':', substr((string) ($other->start_time ?: '08:30'), 0, 5));
                $oStart = ((int) ($oParts[0] ?? 8) * 60) + (int) ($oParts[1] ?? 30);
                $oEnd = $oStart + (int) ($other->duration_minutes ?: 120);
                if ($eStart < $oEnd && $eEnd > $oStart) {
                    $conflictRoom = $rooms->firstWhere('id', $other->room_id);
                    abort(422, 'La salle '.($conflictRoom?->name ?? "#{$other->room_id}").' est déjà occupée sur ce créneau.');
                }
            }
        }

        $existingSeatings = ExamSeating::where('exam_id', $examId)->get()->keyBy('student_id');
        if ($existingSeatings->isNotEmpty()) {
            $students = Student::with('user')->whereIn('id', $existingSeatings->keys())->get();
        } else {
            $students = $this->resolveStudentsForExam($exam)->loadMissing('user');
        }

        abort_if($students->isEmpty(), 422, 'Aucun étudiant inscrit pour cette épreuve.');

        $sortedStudents = $students->unique('id')->sortBy(function (Student $student) use ($resolvedOrder, $examId) {
            if ($resolvedOrder === 'cne') {
                return sprintf('%s|%010d', strtoupper(trim((string) ($student->cne ?? 'ZZZ'))), (int) $student->id);
            }
            if ($resolvedOrder === 'anti_cheat_mixed') {
                return sprintf('%012u|%010d', (int) sprintf('%u', crc32($examId.':'.$student->id)), (int) $student->id);
            }
            $lastName = mb_strtolower(trim((string) ($student->user?->last_name ?? $student->last_name ?? $student->user?->name ?? '')));
            $firstName = mb_strtolower(trim((string) ($student->user?->first_name ?? $student->first_name ?? '')));

            return sprintf('%s|%s|%010d', $lastName, $firstName, (int) $student->id);
        })->values();

        $totalStudents = $sortedStudents->count();
        $capacities = $rooms->map(fn (Room $r) => max(1, $r->effectiveExamCapacity()))->values()->all();
        $totalCapacity = array_sum($capacities);
        abort_if(
            $totalCapacity < $totalStudents,
            422,
            "Capacité cumulée insuffisante ({$totalCapacity} places examen pour {$totalStudents} étudiants)."
        );

        $allocCounts = array_fill(0, count($capacities), 0);
        $remaining = $totalStudents;

        if ($resolvedStrategy === 'fill_first') {
            foreach ($capacities as $idx => $cap) {
                $take = min($cap, $remaining);
                $allocCounts[$idx] = $take;
                $remaining -= $take;
            }
        } else {
            foreach ($capacities as $idx => $cap) {
                $remCap = array_sum(array_slice($capacities, $idx));
                if ($idx === count($capacities) - 1) {
                    $take = min($cap, $remaining);
                } else {
                    $ideal = (int) round($totalStudents * ($cap / max(1, $totalCapacity)));
                    $minNeeded = max(0, $remaining - ($remCap - $cap));
                    $take = max($minNeeded, min($cap, $remaining, $ideal));
                }
                $allocCounts[$idx] = $take;
                $remaining -= $take;
            }
        }

        $allocations = [];
        DB::transaction(function () use ($exam, $rooms, $sortedStudents, $allocCounts, $existingSeatings, &$allocations) {
            $offset = 0;
            foreach ($rooms as $idx => $room) {
                $count = $allocCounts[$idx];
                $chunk = $sortedStudents->slice($offset, $count)->values();
                $offset += $count;

                foreach ($chunk as $localIdx => $student) {
                    $seat = $existingSeatings->get($student->id) ?? new ExamSeating([
                        'exam_id' => $exam->id,
                        'student_id' => $student->id,
                    ]);
                    $seat->room_id = $room->id;
                    $seat->seat_number = $localIdx + 1;
                    if (! $seat->qr_token) {
                        $seat->qr_token = Str::uuid()->toString();
                    }
                    $seat->save();
                }

                $firstStudent = $chunk->first();
                $lastStudent = $chunk->last();
                $rangeFrom = $firstStudent
                    ? strtoupper(mb_substr(trim((string) ($firstStudent->user?->last_name ?? $firstStudent->user?->name ?? 'A')), 0, 3))
                    : '—';
                $rangeTo = $lastStudent
                    ? strtoupper(mb_substr(trim((string) ($lastStudent->user?->last_name ?? $lastStudent->user?->name ?? 'Z')), 0, 3))
                    : '—';

                $allocations[] = [
                    'room_id' => $room->id,
                    'room_name' => $room->name,
                    'exam_capacity' => $room->effectiveExamCapacity(),
                    'assigned_count' => $chunk->count(),
                    'range_from' => $rangeFrom,
                    'range_to' => $rangeTo,
                ];
            }

            if ($rooms->isNotEmpty()) {
                $exam->update(['room_id' => $rooms->first()->id]);
            }
        });

        return [
            'success' => true,
            'message' => "{$totalStudents} étudiant(s) réparti(s) sur {$rooms->count()} salle(s) ({$resolvedOrder} / {$resolvedStrategy}).",
            'order_mode' => $resolvedOrder,
            'strategy' => $resolvedStrategy,
            'total_students' => $totalStudents,
            'allocations' => $allocations,
        ];
    }

    /**
     * Retourne les données complètes du Studio de Répartition multi-salles pour une épreuve.
     */
    public function getRepartitionData(int $examId): array
    {
        $exam = Exam::with(['examSession', 'module.filiere', 'group', 'room'])->findOrFail($examId);
        app(ExamWorkflowGuard::class)->viewExam($exam);

        $institutionId = $exam->examSession?->institution_id;
        $policy = app(ExamPolicyService::class)->get($institutionId);

        $occupiedRoomIds = [];
        if ($exam->exam_date) {
            $examDateStr = Carbon::parse($exam->exam_date)->toDateString();
            $eParts = explode(':', substr((string) ($exam->start_time ?: '08:30'), 0, 5));
            $eStart = ((int) ($eParts[0] ?? 8) * 60) + (int) ($eParts[1] ?? 30);
            $eEnd = $eStart + (int) ($exam->duration_minutes ?: 120);

            $otherExams = Exam::where('id', '!=', $exam->id)
                ->whereNotNull('room_id')
                ->whereDate('exam_date', $examDateStr)
                ->get(['id', 'room_id', 'start_time', 'duration_minutes']);

            foreach ($otherExams as $other) {
                $oParts = explode(':', substr((string) ($other->start_time ?: '08:30'), 0, 5));
                $oStart = ((int) ($oParts[0] ?? 8) * 60) + (int) ($oParts[1] ?? 30);
                $oEnd = $oStart + (int) ($other->duration_minutes ?: 120);
                if ($eStart < $oEnd && $eEnd > $oStart) {
                    $occupiedRoomIds[(int) $other->room_id] = true;
                }
            }
        }

        $rooms = Room::when($institutionId, fn ($q) => $q->where('institution_id', $institutionId))
            ->where('is_available', true)
            ->orderBy('name')
            ->get()
            ->map(fn (Room $r) => [
                'id' => $r->id,
                'name' => $r->name,
                'code' => $r->code,
                'type' => $r->type,
                'capacity' => (int) $r->capacity,
                'exam_capacity' => $r->exam_capacity ? (int) $r->exam_capacity : null,
                'effective_exam_capacity' => $r->effectiveExamCapacity((int) $policy['room_capacity_ratio']),
                'is_occupied_on_slot' => isset($occupiedRoomIds[$r->id]),
            ])
            ->values()
            ->all();

        $seatings = ExamSeating::with(['student.user', 'room'])
            ->where('exam_id', $exam->id)
            ->get()
            ->sortBy(fn ($s) => [(int) ($s->room_id ?? 0), (int) ($s->seat_number ?? 999999), $s->id])
            ->values();

        $grouped = $seatings->groupBy(fn ($s) => (int) ($s->room_id ?? 0))->map(function (Collection $items, int $roomId) {
            $roomObj = $items->first()?->room;
            $sortedNames = $items->map(fn ($s) => strtoupper(trim((string) ($s->student?->user?->last_name ?? $s->student?->user?->name ?? ''))))->filter()->sort()->values();

            return [
                'room_id' => $roomId,
                'room_name' => $roomObj?->name ?? 'Non assignée',
                'effective_exam_capacity' => $roomObj?->effectiveExamCapacity() ?? 0,
                'range_from' => $sortedNames->first() ? mb_substr($sortedNames->first(), 0, 3) : '—',
                'range_to' => $sortedNames->last() ? mb_substr($sortedNames->last(), 0, 3) : '—',
                'students' => $items->map(fn ($s) => [
                    'seating_id' => $s->id,
                    'student_id' => $s->student_id,
                    'seat_number' => (int) ($s->seat_number ?? 0),
                    'cne' => $s->student?->cne ?? '—',
                    'name' => trim(($s->student?->user?->last_name ?? '').' '.($s->student?->user?->first_name ?? '')) ?: ($s->student?->user?->name ?? '—'),
                    'status' => $s->status ?? 'draft',
                ])->values()->all(),
            ];
        })->values()->all();

        $expectedStudents = $exam->group_id
            ? StudentRegistration::where('group_id', $exam->group_id)->distinct('student_id')->count('student_id')
            : $seatings->count();

        return [
            'success' => true,
            'data' => [
                'exam' => [
                    'id' => $exam->id,
                    'exam_session_id' => $exam->exam_session_id,
                    'session_name' => $exam->examSession?->name,
                    'module_name' => $exam->module?->name,
                    'module_code' => $exam->module?->code,
                    'group_name' => $exam->group?->name,
                    'exam_date' => $exam->exam_date?->format('Y-m-d'),
                    'start_time' => $exam->start_time ? substr((string) $exam->start_time, 0, 5) : '08:30',
                    'duration_minutes' => (int) ($exam->duration_minutes ?: 120),
                    'room_id' => $exam->room_id,
                    'is_locked' => (bool) $exam->is_locked,
                ],
                'policy' => $policy,
                'rooms' => $rooms,
                'allocations' => $grouped,
                'total_seated' => $seatings->count(),
                'unassigned_count' => max(0, $expectedStudents - $seatings->count()),
            ],
        ];
    }

    /**
     * Déplace un étudiant vers une autre salle (et optionnellement échange sa place).
     */
    public function moveStudentSeating(int $examId, int $seatingId, int $targetRoomId, ?int $targetSeatNumber = null): array
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();

        $exam = Exam::with('examSession')->findOrFail($examId);
        $guard->mutableSession($exam->examSession);
        abort_if($exam->is_locked, 409, 'PV verrouillé : déplacement impossible.');

        $targetRoom = Room::where('institution_id', $exam->examSession->institution_id)->where('is_available', true)->findOrFail($targetRoomId);

        return DB::transaction(function () use ($exam, $seatingId, $targetRoom, $targetSeatNumber) {
            $seating = ExamSeating::where('exam_id', $exam->id)->whereKey($seatingId)->lockForUpdate()->firstOrFail();
            $oldRoomId = (int) $seating->room_id;
            $oldSeatNum = (int) $seating->seat_number;

            if ($targetSeatNumber && $targetSeatNumber > 0) {
                $occupant = ExamSeating::where('exam_id', $exam->id)
                    ->where('room_id', $targetRoom->id)
                    ->where('seat_number', $targetSeatNumber)
                    ->where('id', '!=', $seating->id)
                    ->lockForUpdate()
                    ->first();

                if ($occupant) {
                    $occupant->update([
                        'room_id' => $oldRoomId,
                        'seat_number' => $oldSeatNum,
                    ]);
                }
                $newSeat = $targetSeatNumber;
            } else {
                $maxSeat = (int) ExamSeating::where('exam_id', $exam->id)
                    ->where('room_id', $targetRoom->id)
                    ->max('seat_number');
                $newSeat = $maxSeat + 1;
            }

            $seating->update([
                'room_id' => $targetRoom->id,
                'seat_number' => $newSeat,
            ]);

            return [
                'success' => true,
                'message' => "Étudiant déplacé vers {$targetRoom->name} (place N° {$newSeat}).",
                'seating' => $seating->fresh(),
            ];
        });
    }

    /**
     * Déplace un lot d'étudiants sélectionnés vers une autre salle et réindexe les numéros de places.
     *
     * @param  array<int>  $seatingIds
     */
    public function bulkMoveSeatings(int $examId, array $seatingIds, int $targetRoomId): array
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();

        $exam = Exam::with('examSession')->findOrFail($examId);
        $guard->mutableSession($exam->examSession);
        abort_if($exam->is_locked, 409, 'PV verrouillé : déplacement impossible.');

        $targetRoom = Room::where('institution_id', $exam->examSession->institution_id)->where('is_available', true)->findOrFail($targetRoomId);
        $cleanIds = collect($seatingIds)->map(fn ($id) => (int) $id)->filter()->unique()->values()->all();
        abort_if(empty($cleanIds), 422, 'Aucun étudiant sélectionné.');

        $moved = DB::transaction(function () use ($exam, $cleanIds, $targetRoom) {
            $seats = ExamSeating::where('exam_id', $exam->id)->whereIn('id', $cleanIds)->lockForUpdate()->get();
            abort_if($seats->isEmpty(), 404, 'Placements introuvables.');

            $affectedRooms = $seats->pluck('room_id')->push($targetRoom->id)->filter()->unique()->values();

            foreach ($seats as $seat) {
                $seat->update(['room_id' => $targetRoom->id]);
            }

            // Re-index seats sequentially (1..N) in every affected room to prevent duplicate seat numbers
            foreach ($affectedRooms as $rid) {
                $roomSeats = ExamSeating::where('exam_id', $exam->id)
                    ->where('room_id', $rid)
                    ->orderBy('seat_number')
                    ->orderBy('id')
                    ->get();
                foreach ($roomSeats as $idx => $s) {
                    $desired = $idx + 1;
                    if ((int) $s->seat_number !== $desired) {
                        $s->update(['seat_number' => $desired]);
                    }
                }
            }

            return $seats->count();
        });

        return [
            'success' => true,
            'message' => "{$moved} étudiant(s) déplacé(s) vers {$targetRoom->name} avec renumérotation automatique.",
            'moved_count' => $moved,
        ];
    }

    // ─── Helpers ───────────────────────────────────────────────

    private function generateQrBase64(string $data): string
    {
        try {
            return base64_encode(QrCode::format('png')->size(140)->margin(1)->generate($data));
        } catch (\Throwable $e) {
            try {
                return base64_encode(QrCode::format('svg')->size(140)->margin(1)->generate($data));
            } catch (\Throwable $e2) {
                return '';
            }
        }
    }
}
