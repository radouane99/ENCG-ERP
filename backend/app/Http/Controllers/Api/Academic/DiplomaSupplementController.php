<?php

namespace App\Http\Controllers\Api\Academic;

use App\Http\Controllers\Controller;
use App\Models\FinalProject;
use App\Models\Grade;
use App\Models\Student;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class DiplomaSupplementController extends Controller
{
    /**
     * Génération en 1 Clic du Diploma Supplement Officiel (Annexe Descriptive — 300 ECTS).
     */
    public function download(Request $request, ?int $studentId = null)
    {
        $user = $request->user();

        if ($studentId) {
            $student = Student::with(['user', 'filiere.department'])->findOrFail($studentId);
        } else {
            $student = Student::with(['user', 'filiere.department'])
                ->where('user_id', $user->id)
                ->firstOrFail();
        }

        // 1. Gather REAL semester performance from PostgreSQL grades (zero fabricated scores)
        $grades = Grade::with(['assessment.module.semester'])
            ->where('student_id', $student->id)
            ->whereNotNull('value')
            ->get();

        $groupedBySem = [];
        foreach ($grades as $g) {
            $mod = $g->assessment?->module;
            if (! $mod) {
                continue;
            }
            $semNum = (int) ($mod->semester?->number ?? 0);
            if ($semNum <= 0 && preg_match('/-S(\d+)-/i', (string) ($mod->code ?? ''), $m)) {
                $semNum = (int) $m[1];
            }
            if ($semNum <= 0) {
                continue;
            }
            $groupedBySem[$semNum]['scores'][] = (float) $g->value;
            $groupedBySem[$semNum]['modules'][] = $mod->name;
        }
        ksort($groupedBySem);

        $semestersData = [];
        foreach ($groupedBySem as $semNum => $info) {
            $avg = round((float) collect($info['scores'])->avg(), 2);
            $mention = $avg >= 16 ? 'Très Bien' : ($avg >= 14 ? 'Bien' : ($avg >= 12 ? 'Assez Bien' : ($avg >= 10 ? 'Passable' : 'Ajourné')));
            $uniqueModules = array_slice(array_values(array_unique($info['modules'])), 0, 4);
            $semestersData[] = [
                'sem' => 'Semestre '.$semNum,
                'focus' => implode(', ', $uniqueModules),
                'ects' => $avg >= 10 ? 30 : 0,
                'avg' => $avg,
                'status' => $mention,
            ];
        }

        // 2. Retrieve real PFE topic & jury mention if available
        $pfe = FinalProject::where('student_id', $student->id)->latest('id')->first();
        $pfeTitle = $pfe?->title ?? 'Aucun Projet de Fin d\'Études enregistré';
        $pfeMention = $pfe?->mention ?? ($pfe?->final_grade !== null
            ? ($pfe->final_grade >= 16 ? 'Très Bien' : ($pfe->final_grade >= 14 ? 'Bien' : ($pfe->final_grade >= 12 ? 'Assez Bien' : 'Passable')))
            : 'En attente de soutenance');

        // 3. Verification & Digital Seal
        $trackingCode = 'DS-ENCG-'.date('Y').'-'.str_pad((string) $student->id, 5, '0', STR_PAD_LEFT);
        $verifyUrl = config('app.frontend_url', 'http://localhost:5173')."/verify/{$trackingCode}";

        $qrBase64 = '';
        if (class_exists(QrCode::class)) {
            try {
                $qrSvg = QrCode::format('svg')->size(90)->margin(0)->generate($verifyUrl);
                $qrBase64 = 'data:image/svg+xml;base64,'.base64_encode($qrSvg);
            } catch (\Throwable $e) {
                Log::warning('QR Code error: '.$e->getMessage());
            }
        }

        $pdf = Pdf::loadView('pdf.diploma_supplement', [
            'student' => $student,
            'filiereName' => $student->latestPathway?->filiere?->name ?? $student->filiere?->name ?? 'Non renseignée',
            'semestersSummary' => $semestersData,
            'pfeTitle' => $pfeTitle,
            'pfeMention' => $pfeMention,
            'trackingCode' => $trackingCode,
            'qrBase64' => $qrBase64,
        ]);

        return $pdf->stream("Diploma_Supplement_{$student->cne}_{$trackingCode}.pdf", ['Attachment' => false]);
    }
}
