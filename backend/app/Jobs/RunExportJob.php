<?php

namespace App\Jobs;

use App\Actions\Exam\ExportExamConvocationsAction;
use App\Events\ExportJobUpdated;
use App\Models\ExportJob;
use App\Models\User;
use App\Services\Exports\BulkDocumentZipExporter;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * Runs a heavy bulk export (ZIP of official PDFs) in the background and tracks progress.
 */
class RunExportJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 1800;

    public int $tries = 1;

    public function __construct(public int $exportJobId) {}

    public function handle(BulkDocumentZipExporter $documentsExporter, ExportExamConvocationsAction $convocationsAction): void
    {
        $export = ExportJob::find($this->exportJobId);
        if (! $export || $export->status === ExportJob::STATUS_COMPLETED) {
            return;
        }

        $actor = User::find($export->user_id);
        if (! $actor) {
            $this->markFailed($export, 'Utilisateur introuvable.');

            return;
        }

        // Exports reuse controllers/guards that read the authenticated user.
        Auth::setUser($actor);

        $export->update(['status' => ExportJob::STATUS_RUNNING, 'started_at' => now(), 'error' => null]);

        $relativePath = "exports/{$export->uuid}.zip";
        $absolutePath = Storage::disk(ExportJob::DISK)->path($relativePath);
        $params = $export->params ?? [];

        $lastSaved = 0;
        $onProgress = function (int $done, int $total) use ($export, &$lastSaved) {
            // Throttle DB writes: every 5 items, and always on the last one.
            if ($done === $total || $done - $lastSaved >= 5) {
                $export->forceFill(['progress' => $done, 'total' => $total])->save();
                $lastSaved = $done;
            }
        };

        try {
            if ($export->type === ExportJob::TYPE_DOCUMENTS_ZIP) {
                $result = $documentsExporter->build($actor, $params, $absolutePath, $onProgress);
                $fileName = $result['file_name'];
            } elseif ($export->type === ExportJob::TYPE_CONVOCATIONS_ZIP) {
                $seats = $convocationsAction->seats(
                    (int) $params['session_id'],
                    $params['student_ids'] ?? [],
                    $params['filiere_id'] ?? null,
                );
                $export->forceFill(['total' => $seats->count()])->save();
                $convocationsAction->buildZip($seats, $absolutePath, $onProgress);
                $fileName = 'Convocations_session_'.$params['session_id'].'.zip';
            } else {
                throw new \RuntimeException("Type d'export inconnu : {$export->type}");
            }

            $export->update([
                'status' => ExportJob::STATUS_COMPLETED,
                'file_path' => $relativePath,
                'file_name' => $fileName,
                'completed_at' => now(),
            ]);

            try {
                event(new ExportJobUpdated($export->fresh()));
            } catch (\Throwable $broadcastError) {
                Log::warning('ExportJobUpdated broadcast skipped: '.$broadcastError->getMessage());
            }
        } catch (\Throwable $e) {
            $message = $e instanceof HttpExceptionInterface ? $e->getMessage() : ($e->getMessage() ?: 'Erreur inattendue.');
            Log::error('Background export failed', ['export_job' => $export->uuid, 'error' => $e->getMessage()]);
            Storage::disk(ExportJob::DISK)->delete($relativePath);
            $this->markFailed($export, $message);
        }
    }

    public function failed(\Throwable $e): void
    {
        $export = ExportJob::find($this->exportJobId);
        if ($export && $export->status !== ExportJob::STATUS_COMPLETED) {
            $this->markFailed($export, $e->getMessage() ?: 'Export interrompu.');
        }
    }

    private function markFailed(ExportJob $export, string $message): void
    {
        $export->update([
            'status' => ExportJob::STATUS_FAILED,
            'error' => mb_substr($message, 0, 1000),
            'completed_at' => now(),
        ]);

        try {
            event(new ExportJobUpdated($export->fresh()));
        } catch (\Throwable $broadcastError) {
            Log::warning('ExportJobUpdated failure broadcast skipped: '.$broadcastError->getMessage());
        }
    }
}
