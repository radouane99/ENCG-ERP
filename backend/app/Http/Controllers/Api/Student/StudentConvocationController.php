<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Api\PdfExportController;
use App\Http\Controllers\Controller;
use App\Models\Convocation;
use App\Models\ExamIncident;
use App\Models\ExamSeating;
use App\Models\Student;
use App\Services\Academic\AcademicContext;
use App\Services\Academic\ExamConvocationService;
use App\Services\Academic\ExamPolicyService;
use App\Services\Documents\PdfDiskCacheService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class StudentConvocationController extends Controller
{
    /**
     * Liste des convocations de l'étudiant.
     */
    public function index(Request $request): JsonResponse
    {
        $student = Student::where('user_id', $request->user()->id)->first();
        $studentId = $student?->id ?? 0;

        $sessionType = strtoupper($request->query('session_type', ''));

        $query = ExamSeating::with(['exam.module', 'exam.session', 'room'])
            ->where('student_id', $studentId)
            ->whereHas('exam.session', fn ($q) => $q->where('academic_year_id', AcademicContext::yearId()))
            ->where(fn ($q) => $q->whereNotNull('sent_at')->orWhereIn('status', ['sent', 'present', 'absent', 'late']));

        if ($sessionType === 'RATTRAPAGE') {
            $query->whereHas('exam.session', fn ($q) => $q->whereIn('type', ['rattrapage', 'resit']));
        } elseif (in_array($sessionType, ['ORDINAIRE', 'NORMALE'], true)) {
            $query->whereHas('exam.session', fn ($q) => $q->whereIn('type', ['normal', 'normale', 'ordinaire']));
        }

        $seatings = $query->get();

        $seatings = $seatings->sortBy(function ($s) {
            return ($s->exam?->exam_date ? Carbon::parse($s->exam->exam_date)->format('Ymd') : '99999999').'_'.($s->exam?->start_time ?? '00:00');
        });

        $examIds = $seatings->pluck('exam_id')->unique()->values();
        $justificationsByExam = ExamIncident::where('student_id', $studentId)
            ->where('type', 'absence_declaree')
            ->whereIn('exam_id', $examIds)
            ->latest()
            ->get()
            ->groupBy('exam_id')
            ->map(fn ($group) => $group->first());

        $convocations = $seatings->map(function ($s) use ($justificationsByExam) {
            $exam = $s->exam;
            $attendanceStatus = in_array($s->status, ['present', 'absent', 'late'], true)
                ? $s->status
                : ($s->is_present === true ? 'present' : ($s->is_present === false ? 'absent' : 'unrecorded'));
            $justif = $justificationsByExam->get($s->exam_id);

            return [
                'id' => $s->id,
                'exam_id' => $s->exam_id,
                'module' => $exam->module->name ?? 'N/A',
                'code' => $exam->module->code ?? 'MOD-'.$exam->id,
                'date' => $exam->exam_date ? Carbon::parse($exam->exam_date)->format('d/m/Y') : 'À déterminer',
                'time' => $exam->start_time ? substr($exam->start_time, 0, 5) : '09:00',
                'duration' => ($exam->duration_minutes ?? 120).' min',
                'room' => $s->room->name ?? 'N/A',
                'seat' => 'Table N° '.ExamConvocationService::seatNumberFor($s),
                'status' => 'Publiée',
                'qrToken' => $s->qr_token,
                'attendance_status' => $attendanceStatus,
                'is_present' => $s->is_present,
                'can_download_attendance_certificate' => $s->is_present === true || in_array($s->status, ['present', 'late'], true),
                'absence_justification_status' => $justif?->status,
                'absence_justification_decision' => $justif?->decision,
                'absence_justification_note' => $justif?->hearing_notes,
            ];
        })->values();

        return response()->json([
            'success' => true,
            'convocations' => $convocations,
        ]);
    }

    /**
     * Télécharger une convocation en PDF.
     */
    public function download(int $id, Request $request)
    {
        $student = Student::where('user_id', $request->user()->id)->firstOrFail();
        $seat = ExamSeating::whereKey($id)->where('student_id', $student->id)->firstOrFail();
        abort_unless($seat->sent_at || in_array($seat->status, ['sent', 'present', 'absent', 'late']), 404, 'Convocation non diffusée.');

        return app(PdfExportController::class)->studentConvocationPdf($seat->id);
    }

    /**
     * Wallet Pass (simulation).
     */
    public function walletPass(int $id, Request $request): JsonResponse
    {
        $student = Student::where('user_id', $request->user()->id)->first();
        abort_unless($student, 403, 'Profil étudiant introuvable.');

        ExamSeating::with(['exam.module', 'room'])
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->firstOrFail();

        return response()->json([
            'success' => true,
            'message' => 'Pass généré.',
            'pass_url' => url("/api/v1/student-portal/convocations/{$id}/download"),
        ]);
    }

    /**
     * Déclarer une absence.
     */
    public function declareAbsence(int $id, Request $request): JsonResponse
    {
        $request->validate([
            'reason' => 'required|string',
            'certificate' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048',
        ]);

        $student = Student::where('user_id', $request->user()->id)->first();
        abort_unless($student, 403, 'Profil étudiant introuvable.');

        $seating = ExamSeating::with('exam.examSession')
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->firstOrFail();

        $justifHours = (int) (app(ExamPolicyService::class)->get($seating->exam?->examSession?->institution_id)['absence_justification_hours'] ?? 48);

        if ($seating->exam?->exam_date) {
            $startStr = $seating->exam->start_time ? substr((string) $seating->exam->start_time, 0, 5) : '08:30';
            $durationMins = (int) ($seating->exam->duration_minutes ?: 120);
            $examEnd = Carbon::parse($seating->exam->exam_date->toDateString().' '.$startStr)->addMinutes($durationMins);
            if ($examEnd->isPast() && $examEnd->copy()->addHours($justifHours)->isPast()) {
                abort(422, "Le délai légal de {$justifHours}h après l’épreuve est dépassé.");
            }
        }

        $path = $request->hasFile('certificate')
            ? $request->file('certificate')->store('exam-absence-justifications', 'private')
            : null;

        ExamIncident::create([
            'exam_id' => $seating->exam_id,
            'student_id' => $seating->student_id,
            'type' => 'absence_declaree',
            'status' => 'pending',
            'description' => $request->input('reason'),
            'attachment_path' => $path,
            'reported_by' => $request->user()->id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Absence déclarée pour vérification par la scolarité (délai légal 48h respecté); aucun statut de présence modifié.',
        ]);
    }

    /**
     * Attestation Automatique de Présence aux Examens (PDF + QR local).
     */
    public function attendanceCertificate(int $id, Request $request)
    {
        $student = Student::with(['user', 'latestPathway.filiere'])->where('user_id', $request->user()->id)->firstOrFail();
        $seating = ExamSeating::with(['exam.examSession', 'exam.module.filiere', 'room'])
            ->where('id', $id)
            ->where('student_id', $student->id)
            ->firstOrFail();

        $isPresent = $seating->is_present === true || in_array($seating->status, ['present', 'late'], true);
        abort_unless($isPresent, 422, 'Attestation indisponible : vous devez être pointé(e) présent(e) à au moins une épreuve.');

        $sessionId = $seating->exam?->exam_session_id;
        $presentSeatings = ExamSeating::with(['exam.module', 'room'])
            ->where('student_id', $student->id)
            ->when($sessionId, fn ($q) => $q->whereHas('exam', fn ($sq) => $sq->where('exam_session_id', $sessionId)))
            ->where(fn ($q) => $q->where('is_present', true)->orWhereIn('status', ['present', 'late']))
            ->get()
            ->sortBy(fn ($s) => ($s->exam?->exam_date?->format('Y-m-d') ?? '9999-12-31').' '.($s->exam?->start_time ?? '23:59'))
            ->values();

        $attendedExams = $presentSeatings->map(function ($s) {
            return [
                'date' => $s->exam?->exam_date?->format('d/m/Y') ?? '—',
                'time' => $s->exam?->start_time ? substr((string) $s->exam->start_time, 0, 5) : '—',
                'module' => $s->exam?->module?->name ?? '—',
                'room' => $s->room?->name ?? ($s->exam?->room?->name ?? '—'),
                'status_label' => $s->status === 'late' ? 'Présent (Retard)' : 'Présent',
            ];
        })->all();

        $reference = 'ATTEST-PRES-'.($sessionId ?: '0').'-'.$student->id;
        $verifyUrl = url("/verify/document/{$reference}");
        $qrBase64 = null;
        try {
            $svg = QrCode::format('svg')->size(120)->margin(1)->generate($verifyUrl);
            $qrBase64 = 'data:image/svg+xml;base64,'.base64_encode($svg);
        } catch (\Throwable) {
        }

        $logoPath = public_path('logo-encg.png');
        $logoBase64 = file_exists($logoPath) ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath)) : null;

        $studentName = trim(($student->user?->first_name ?? '').' '.($student->user?->last_name ?? '')) ?: ($student->user?->name ?? 'Étudiant');
        $filiereName = $seating->exam?->module?->filiere?->name ?? $student->latestPathway?->filiere?->name ?? 'ENCG Fès';
        $sessionName = $seating->exam?->examSession?->name ?? "Session d'Examens";

        $cacheSeed = implode('|', [
            'exam_attendance_cert',
            $student->id,
            $sessionId ?? 'all',
            $presentSeatings->count(),
            (string) $presentSeatings->max('updated_at'),
        ]);

        $pdfCache = app(PdfDiskCacheService::class);
        $cached = $pdfCache->remember('exam_attendance_certificate', $cacheSeed, function () use (
            $studentName,
            $student,
            $filiereName,
            $sessionName,
            $reference,
            $attendedExams,
            $qrBase64,
            $logoBase64
        ): string {
            return Pdf::loadView('pdf.exam_attendance_certificate', [
                'studentName' => $studentName,
                'studentCne' => $student->cne ?? '—',
                'filiereName' => $filiereName,
                'sessionName' => $sessionName,
                'reference' => $reference,
                'attendedExams' => $attendedExams,
                'qrBase64' => $qrBase64,
                'logoBase64' => $logoBase64,
                'generatedAt' => now()->format('d/m/Y'),
            ])->setPaper('a4', 'portrait')->output();
        }, $request->boolean('refresh'));

        return $pdfCache->respond($cached['path'], "Attestation_Presence_Examens_{$student->id}.pdf", false, $cached['hit']);
    }
}
