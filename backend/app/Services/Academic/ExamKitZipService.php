<?php

namespace App\Services\Academic;

use App\Http\Controllers\Api\ExamPdfController;
use App\Models\Exam;
use App\Models\ExamSeating;
use App\Models\Room;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Support\Str;
use SimpleSoftwareIO\QrCode\Facades\QrCode;
use ZipArchive;

/**
 * Generates a ready-to-print "Kit Salle" ZIP envelope for an exam (and optional split room):
 * 1. Affiche de porte
 * 2. Feuille d'émargement
 * 3. PV de séance officiel
 * 4. Fiche surveillants & consignes Jour J
 */
class ExamKitZipService
{
    /**
     * @return array{path: string, filename: string}
     */
    public function buildRoomKitZip(int $examId, ?int $roomId = null): array
    {
        $exam = Exam::with([
            'module.filiere',
            'group',
            'room',
            'examSession',
            'surveillances.professor.user',
        ])->findOrFail($examId);

        app(ExamWorkflowGuard::class)->viewExam($exam);

        $room = $roomId ? Room::find($roomId) : $exam->room;
        $resolvedRoom = $room ?? (object) ['id' => null, 'name' => 'Non assignée', 'code' => 'S'.$exam->id, 'capacity' => 0, 'exam_capacity' => 0];
        $roomSlug = Str::slug((string) ($resolvedRoom->code ?: $resolvedRoom->name ?: "salle-{$exam->id}"));
        $roomSlug = strtoupper($roomSlug ?: "EXAM-{$exam->id}");

        $seatingsQuery = ExamSeating::with(['student.user'])->where('exam_id', $exam->id);
        if ($room && $roomId) {
            $seatingsQuery->where('room_id', $roomId);
        }
        $seatings = $seatingsQuery->orderBy('seat_number')->get();

        // Time calculations for Door Sign
        $startTime = $exam->start_time ? substr((string) $exam->start_time, 0, 5) : '08:30';
        $durationMins = (int) ($exam->duration_minutes ?: 120);
        $startParts = explode(':', $startTime);
        $totalStartMins = ((int) ($startParts[0] ?? 8) * 60) + (int) ($startParts[1] ?? 30);
        $totalEndMins = $totalStartMins + $durationMins;
        $endTime = sprintf('%02d:%02d', (int) floor($totalEndMins / 60) % 24, $totalEndMins % 60);
        $examDate = $exam->exam_date ? Carbon::parse($exam->exam_date) : Carbon::today();
        $dateFormatted = $examDate->translatedFormat('l d F Y');

        $presidentName = null;
        $surveillantNames = [];
        foreach ($exam->surveillances as $s) {
            $pName = trim(($s->professor?->first_name ?? '').' '.($s->professor?->last_name ?? '')) ?: ($s->professor?->name ?? '');
            if ($pName === '') {
                continue;
            }
            if (in_array(strtolower((string) ($s->role ?? '')), ['president_salle', 'principal', 'responsable', 'surveillant principal'], true)) {
                $presidentName = 'Pr. '.$pName;
            } else {
                $surveillantNames[] = 'Pr. '.$pName;
            }
        }

        // 1. Affiche de porte PDF
        $doorSignPdf = Pdf::loadView('pdf.exam_door_sign', [
            'exam' => $exam,
            'room' => $resolvedRoom,
            'seatings' => $seatings,
            'startTime' => $startTime,
            'endTime' => $endTime,
            'durationMins' => $durationMins,
            'dateFormatted' => $dateFormatted,
            'presidentName' => $presidentName,
            'surveillantNames' => $surveillantNames,
        ])->setPaper('a4', 'portrait')->output();

        // 2 & 3. Feuille d'émargement + PV Officiel via ExamPdfController logic
        $origQuery = request()->query->all();
        request()->query->set('mode', 'emargement');
        $emargementResp = app(ExamPdfController::class)->pvExamen($exam->id);
        $emargementPdf = $emargementResp->getContent();

        request()->query->set('mode', 'pv');
        $pvResp = app(ExamPdfController::class)->pvExamen($exam->id);
        $pvPdf = $pvResp->getContent();
        request()->query->replace($origQuery);

        // 4. Fiche Surveillants & Consignes Jour J (local SVG QR)
        $qrBase64 = null;
        try {
            $svg = QrCode::format('svg')->size(120)->margin(1)->generate(url("/admin/exams/{$exam->id}/surveillance"));
            $qrBase64 = 'data:image/svg+xml;base64,'.base64_encode($svg);
        } catch (\Throwable) {
        }

        $proctorBriefPdf = Pdf::loadView('pdf.exam_proctor_brief', [
            'exam' => $exam,
            'room' => $room,
            'studentsCount' => $seatings->count(),
            'surveillances' => $exam->surveillances,
            'qrBase64' => $qrBase64,
            'generatedAt' => now()->format('d/m/Y H:i'),
        ])->setPaper('a4', 'portrait')->output();

        $tmpDir = storage_path('app/tmp/exam_kits');
        if (! is_dir($tmpDir)) {
            mkdir($tmpDir, 0755, true);
        }
        $filename = "Kit_Salle_Exam_{$exam->id}_{$roomSlug}.zip";
        $zipPath = $tmpDir.'/'.Str::uuid().'_'.$filename;

        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new \RuntimeException('Impossible de créer l’archive ZIP du Kit Salle.');
        }

        $zip->addFromString("01_Affiche_Porte_{$roomSlug}.pdf", $doorSignPdf);
        $zip->addFromString("02_Feuille_Emargement_{$roomSlug}.pdf", (string) $emargementPdf);
        $zip->addFromString("03_PV_Seance_{$roomSlug}.pdf", (string) $pvPdf);
        $zip->addFromString("04_Fiche_Surveillants_{$roomSlug}.pdf", $proctorBriefPdf);
        $zip->close();

        return [
            'path' => $zipPath,
            'filename' => $filename,
        ];
    }
}
