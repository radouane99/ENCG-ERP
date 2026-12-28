<?php

namespace App\Jobs;

use App\Mail\ConvocationEmail;
use App\Mail\ProfessorConvocationEmail;
use App\Models\Exam;
use App\Models\ExamSeating;
use App\Models\ExamSession;
use App\Models\ExamSurveillance;
use App\Models\User;
use App\Notifications\SystemNotification;
use App\Services\Academic\ExamConvocationService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

/**
 * Asynchronous Horizon batch job for sending exam convocation emails
 * (students or surveillants) with live progress tracking and per-recipient
 * failure capture for 1-click "Relancer uniquement les échecs".
 */
class SendConvocationEmailsBatchJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 900;

    public int $tries = 1;

    /**
     * @param  array<int>  $ids
     */
    public function __construct(
        public string $batchId,
        public int $actorId,
        public int $sessionId,
        public string $targetType,
        public array $ids = [],
    ) {}

    public static function cacheKey(string $batchId): string
    {
        return "convocation_email_batch:{$batchId}";
    }

    public static function latestKey(int $sessionId): string
    {
        return "convocation_email_batch_latest:{$sessionId}";
    }

    /**
     * @param  array<string, mixed>  $state
     */
    public static function persistState(array $state): void
    {
        $ttl = now()->addHours(24);
        Cache::put(self::cacheKey((string) $state['batch_id']), $state, $ttl);
        Cache::put(self::latestKey((int) $state['session_id']), $state, $ttl);
    }

    public function handle(): void
    {
        $existing = Cache::get(self::cacheKey($this->batchId), []);
        $state = array_merge([
            'batch_id' => $this->batchId,
            'session_id' => $this->sessionId,
            'target_type' => $this->targetType,
            'status' => 'processing',
            'total' => 0,
            'sent' => 0,
            'failed' => 0,
            'failed_items' => [],
            'queued_at' => now()->toIso8601String(),
            'started_at' => now()->toIso8601String(),
            'finished_at' => null,
        ], $existing, [
            'status' => 'processing',
            'started_at' => now()->toIso8601String(),
        ]);

        self::persistState($state);

        $session = ExamSession::with(['exams.module.filiere', 'exams.room', 'exams.surveillances.professor.user'])->find($this->sessionId);
        if (! $session) {
            $state['status'] = 'failed';
            $state['finished_at'] = now()->toIso8601String();
            $state['error'] = 'Session d’examens introuvable.';
            self::persistState($state);

            return;
        }

        if ($this->targetType === 'surveillants') {
            $state = $this->processSurveillants($session, $state);
        } else {
            $state = $this->processStudents($session, $state);
        }

        $state['status'] = $state['failed'] > 0
            ? ($state['sent'] > 0 ? 'completed_with_errors' : 'failed')
            : 'completed';
        $state['finished_at'] = now()->toIso8601String();
        self::persistState($state);

        $actor = User::find($this->actorId);
        if ($actor) {
            $label = $this->targetType === 'surveillants' ? 'surveillants' : 'étudiants';
            $msg = "Diffusion {$label} terminée : {$state['sent']}/{$state['total']} email(s) envoyé(s)";
            if ($state['failed'] > 0) {
                $msg .= " · {$state['failed']} échec(s) relançable(s) en 1 clic.";
            } else {
                $msg .= '.';
            }

            $actor->notify(new SystemNotification(
                'Diffusion des convocations terminée',
                $msg,
                $state['failed'] > 0 ? 'warning' : 'success',
                "/admin/convocations?session_id={$this->sessionId}"
            ));
        }
    }

    /**
     * @param  array<string, mixed>  $state
     * @return array<string, mixed>
     */
    private function processStudents(ExamSession $session, array $state): array
    {
        $examIds = Exam::where('exam_session_id', $session->id)->pluck('id');
        $query = ExamSeating::with([
            'student.user',
            'exam.module.filiere',
            'exam.examSession',
            'exam.surveillances.professor.user',
            'room',
        ])->whereIn('exam_id', $examIds);

        if (! empty($this->ids)) {
            $query->whereIn('id', $this->ids);
        } else {
            $unsent = (clone $query)->whereNull('sent_at')->pluck('id');
            if ($unsent->isNotEmpty()) {
                $query->whereIn('id', $unsent);
            }
        }

        $grouped = $query->orderBy('exam_id')->get()->groupBy('student_id');
        $state['total'] = $grouped->count();
        self::persistState($state);

        foreach ($grouped as $studentId => $studentSeatings) {
            $first = $studentSeatings->first();
            $studentUser = $first->student?->user;
            $name = $studentUser?->name ?: trim(($studentUser?->first_name ?? '').' '.($studentUser?->last_name ?? '')) ?: "Étudiant #{$studentId}";
            $email = $studentUser?->email;
            $seatingIds = $studentSeatings->pluck('id')->map(fn ($v) => (int) $v)->values()->all();

            if (! $email) {
                $state['failed']++;
                $state['failed_items'][] = [
                    'recipient_id' => (int) $studentId,
                    'ids' => $seatingIds,
                    'name' => $name,
                    'email' => '—',
                    'error' => 'Adresse email manquante.',
                ];
                self::persistState($state);

                continue;
            }

            try {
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

                $qrToken = $first->qr_token ?: Str::uuid()->toString();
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
                        'seat' => 'N° '.ExamConvocationService::seatNumberFor($s),
                    ];
                })->values()->toArray();

                $pdf = Pdf::loadView('pdf.convocation', [
                    'session_name' => $first->exam->examSession->name ?? 'Session d\'Examens',
                    'session_type' => strtoupper((string) ($first->exam->examSession->type ?? 'ORDINAIRE')),
                    'person_id' => $first->student->cne ?? 'N/A',
                    'person_name' => strtoupper($name),
                    'filiere_name' => $first->exam->module->filiere->name ?? 'N/A',
                    'niveau_name' => $niveauName,
                    'exams' => $pdfExamsData,
                    'qr_token' => $qrToken,
                    'qrCodeBase64' => $qrCodeBase64,
                ]);

                Mail::to($email)->send(new ConvocationEmail([
                    'studentName' => $name,
                    'sessionName' => $first->exam->examSession->name ?? $session->name,
                    'exams' => $examsData,
                ], $pdf->output()));

                ExamSeating::whereIn('id', $seatingIds)->update(['sent_at' => now()]);
                $state['sent']++;
            } catch (\Throwable $e) {
                Log::warning('SendConvocationEmailsBatchJob student error', [
                    'batch_id' => $this->batchId,
                    'student_id' => $studentId,
                    'email' => $email,
                    'error' => $e->getMessage(),
                ]);
                $state['failed']++;
                $state['failed_items'][] = [
                    'recipient_id' => (int) $studentId,
                    'ids' => $seatingIds,
                    'name' => $name,
                    'email' => $email,
                    'error' => Str::limit($e->getMessage(), 140),
                ];
            }

            self::persistState($state);
        }

        return $state;
    }

    /**
     * @param  array<string, mixed>  $state
     * @return array<string, mixed>
     */
    private function processSurveillants(ExamSession $session, array $state): array
    {
        $examIds = $session->exams->pluck('id');
        $query = ExamSurveillance::with(['exam.module', 'room'])
            ->whereIn('exam_id', $examIds);

        if (! empty($this->ids)) {
            $query->whereIn('id', $this->ids);
        } else {
            $unsent = (clone $query)->whereNull('sent_at')->pluck('id');
            if ($unsent->isNotEmpty()) {
                $query->whereIn('id', $unsent);
            }
        }

        $grouped = $query->get()->groupBy('professor_id');
        $state['total'] = $grouped->count();
        self::persistState($state);

        foreach ($grouped as $professorId => $profSurveillances) {
            $professor = User::with('professor.department')->find($professorId);
            $professorRecord = $professor?->professor;
            $name = $professor?->name ?? $professorRecord?->name ?? "Surveillant #{$professorId}";
            $email = $professor?->email;
            $survIds = $profSurveillances->pluck('id')->map(fn ($v) => (int) $v)->values()->all();

            if (! $email) {
                $state['failed']++;
                $state['failed_items'][] = [
                    'recipient_id' => (int) $professorId,
                    'ids' => $survIds,
                    'name' => $name,
                    'email' => '—',
                    'error' => 'Adresse email manquante.',
                ];
                self::persistState($state);

                continue;
            }

            try {
                foreach ($profSurveillances as $s) {
                    if (empty($s->qr_token)) {
                        $s->update(['qr_token' => Str::uuid()->toString()]);
                    }
                }

                $primaryToken = $profSurveillances->first()->fresh()?->qr_token ?: Str::uuid()->toString();

                $profExams = $profSurveillances->map(fn ($s) => [
                    'moduleName' => $s->exam->module->name ?? 'N/A',
                    'examDate' => $s->exam->exam_date?->format('Y-m-d') ?? 'N/A',
                    'examTime' => $s->exam->start_time ?? 'N/A',
                    'roomName' => $s->room->name ?? ($s->exam->room->name ?? 'N/A'),
                    'role' => $s->role ?? 'Surveillant',
                    'qrToken' => $s->fresh()?->qr_token,
                ])->values()->toArray();

                $profPdfExams = $profSurveillances->map(fn ($s) => [
                    'date' => $s->exam->exam_date?->format('d/m/Y') ?? 'N/A',
                    'time' => $s->exam?->formattedTimeRange() ?? 'N/A',
                    'module' => $s->exam->module->name ?? 'N/A',
                    'room' => $s->room->name ?? ($s->exam->room->name ?? 'N/A'),
                    'role' => $s->role ?? 'Surveillant',
                ])->values()->toArray();

                $professorData = [[
                    'id' => $professor->id,
                    'person_name' => strtoupper($name),
                    'person_id' => $professor->cin ?? $professorRecord?->cin ?? '—',
                    'department_name' => $professorRecord?->department?->name,
                    'department_label' => $professorRecord?->departmentDisplayLabel() ?? 'Corps Professoral — ENCG Fès',
                    'filiere_name' => $professorRecord?->departmentDisplayLabel() ?? 'Corps Professoral — ENCG Fès',
                    'person_role' => $profExams[0]['role'] ?? 'Surveillant',
                    'session_name' => $session->name,
                    'session_type' => '',
                    'exams' => $profPdfExams,
                    'qr_token' => $primaryToken,
                    'qrCodeBase64' => $this->generateQrBase64($primaryToken),
                ]];

                $baseUrl = rtrim((string) (config('app.url') ?: 'http://localhost'), '/');
                $confirmUrl = $baseUrl.'/api/verify/surveillance/'.$primaryToken.'/confirm';

                $pdf = Pdf::loadView('pdf.convocations_profs_batch', ['professorsData' => $professorData]);

                Mail::to($email)->send(new ProfessorConvocationEmail([
                    'professorName' => $name,
                    'sessionName' => $session->name,
                    'exams' => $profExams,
                    'confirmUrl' => $confirmUrl,
                ], $pdf->output()));

                ExamSurveillance::whereIn('id', $survIds)->update(['sent_at' => now()]);
                $state['sent']++;
            } catch (\Throwable $e) {
                Log::warning('SendConvocationEmailsBatchJob surveillant error', [
                    'batch_id' => $this->batchId,
                    'professor_id' => $professorId,
                    'email' => $email,
                    'error' => $e->getMessage(),
                ]);
                $state['failed']++;
                $state['failed_items'][] = [
                    'recipient_id' => (int) $professorId,
                    'ids' => $survIds,
                    'name' => $name,
                    'email' => $email,
                    'error' => Str::limit($e->getMessage(), 140),
                ];
            }

            self::persistState($state);
        }

        return $state;
    }

    private function generateQrBase64(string $token): ?string
    {
        try {
            $svg = QrCode::format('svg')->size(120)->margin(1)->generate(url('/api/convocations/'.$token.'/verify'));

            return 'data:image/svg+xml;base64,'.base64_encode($svg);
        } catch (\Throwable) {
            return null;
        }
    }
}
