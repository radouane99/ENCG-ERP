<?php

namespace App\Actions\Exam;

use App\Http\Controllers\Api\PdfExportController;
use App\Models\ExamSeating;
use App\Models\ExamSession;
use App\Services\Academic\ExamWorkflowGuard;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ExportExamConvocationsAction
{
    /** Synchronous downloads stay capped to avoid HTTP timeouts; background exports have no cap. */
    public const SYNC_MAX_STUDENTS = 150;

    public function execute(int $sessionId, array $studentIds = [], ?int $filiereId = null): BinaryFileResponse
    {
        $seats = $this->seats($sessionId, $studentIds, $filiereId);
        abort_if($seats->count() > self::SYNC_MAX_STUDENTS, 422, 'Limiter chaque ZIP à 150 étudiants, ou utiliser l\'export en arrière-plan.');

        File::ensureDirectoryExists(storage_path('app/private/exam-exports'));
        $path = tempnam(storage_path('app/private/exam-exports'), 'convocations-');
        $this->buildZip($seats, $path);

        return response()->download($path, 'Convocations_session_'.$sessionId.'.zip', ['Content-Type' => 'application/zip'])->deleteFileAfterSend(true);
    }

    /**
     * Resolve the unique seatings to export, after workflow authorization checks.
     */
    public function seats(int $sessionId, array $studentIds = [], ?int $filiereId = null): Collection
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();
        $guard->session(ExamSession::findOrFail($sessionId));

        $seats = ExamSeating::whereHas('exam', fn ($q) => $q->where('exam_session_id', $sessionId)
            ->when($filiereId, fn ($q) => $q->whereHas('module', fn ($m) => $m->where('filiere_id', $filiereId))))
            ->when($studentIds, fn ($q) => $q->whereIn('student_id', $studentIds))->orderBy('id')->get()->unique('student_id')->values();

        abort_if($seats->isEmpty(), 422, 'Aucune convocation à exporter.');

        return $seats;
    }

    /**
     * @param  callable(int $done, int $total): void|null  $onProgress
     */
    public function buildZip(Collection $seats, string $absoluteZipPath, ?callable $onProgress = null): int
    {
        File::ensureDirectoryExists(dirname($absoluteZipPath));
        $zip = new \ZipArchive;
        if ($zip->open($absoluteZipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            throw new \RuntimeException('Création du ZIP impossible.');
        }

        $total = $seats->count();
        $done = 0;
        try {
            foreach ($seats as $seat) {
                $pdf = app(PdfExportController::class)->studentConvocationPdf($seat->id)->getContent();
                if (! str_starts_with($pdf, '%PDF')) {
                    throw new \RuntimeException('Un document de convocation est invalide.');
                }
                $zip->addFromString('Convocation_'.$seat->student_id.'.pdf', $pdf);
                $done++;
                $onProgress && $onProgress($done, $total);
            }
            $zip->close();
        } catch (\Throwable $error) {
            $zip->close();
            File::delete($absoluteZipPath);
            throw $error;
        }

        return $done;
    }
}
