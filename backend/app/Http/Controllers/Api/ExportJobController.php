<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\RunExportJob;
use App\Models\ExportJob;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Background (queued) exports: status polling and download of finished archives.
 */
class ExportJobController extends Controller
{
    /**
     * Create an export record and queue it. Used by the bulk export endpoints when `async=1`.
     */
    public static function start(User $actor, string $type, array $params, int $estimatedTotal = 0): JsonResponse
    {
        ExportJob::pruneExpired();

        $export = ExportJob::create([
            'user_id' => $actor->id,
            'institution_id' => $actor->institution_id,
            'type' => $type,
            'status' => ExportJob::STATUS_QUEUED,
            'total' => $estimatedTotal,
            'params' => $params,
        ]);

        RunExportJob::dispatch($export->id);

        return response()->json([
            'success' => true,
            'message' => 'Export lancé en arrière-plan. Vous pouvez continuer à travailler.',
            'data' => $export->fresh()->toApiArray(),
        ], 202);
    }

    /**
     * Recent exports of the current user.
     */
    public function index(Request $request): JsonResponse
    {
        $exports = ExportJob::where('user_id', $request->user()->id)
            ->latest()
            ->limit(20)
            ->get()
            ->map(fn (ExportJob $job) => $job->toApiArray());

        return response()->json(['success' => true, 'data' => $exports]);
    }

    public function show(Request $request, string $uuid): JsonResponse
    {
        $export = $this->findOwned($request, $uuid);

        return response()->json(['success' => true, 'data' => $export->toApiArray()]);
    }

    public function download(Request $request, string $uuid)
    {
        $export = $this->findOwned($request, $uuid);

        abort_unless($export->status === ExportJob::STATUS_COMPLETED && $export->file_path, 409, 'Export pas encore terminé.');
        abort_unless(Storage::disk(ExportJob::DISK)->exists($export->file_path), 410, 'Fichier expiré. Relancez l\'export.');

        return Storage::disk(ExportJob::DISK)->download(
            $export->file_path,
            $export->file_name ?? basename($export->file_path),
            ['Content-Type' => 'application/zip']
        );
    }

    /**
     * Exports are strictly private to the user who launched them.
     */
    private function findOwned(Request $request, string $uuid): ExportJob
    {
        return ExportJob::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();
    }
}
