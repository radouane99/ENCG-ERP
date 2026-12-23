<?php

namespace App\Jobs;

use App\Models\DocumentRequest;
use App\Models\ProfessorDocumentRequest;
use App\Models\User;
use App\Services\DocumentRequestService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Processes a batch approval of Guichet document requests in the background
 * (generating official PDFs, signing, and notifying students/professors).
 */
class BulkApproveDocumentRequestsJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 900;

    public int $tries = 1;

    /**
     * @param  array<int>  $studentRequestIds
     * @param  array<int>  $professorRequestIds
     */
    public function __construct(
        public int $actorId,
        public ?int $institutionId,
        public array $studentRequestIds = [],
        public array $professorRequestIds = [],
    ) {}

    public function handle(DocumentRequestService $documentRequestService): void
    {
        $actor = User::find($this->actorId);
        if ($actor) {
            Auth::setUser($actor);
        }

        $studentApproved = 0;
        if (! empty($this->studentRequestIds)) {
            $requests = DocumentRequest::with(['student.user', 'documentType'])
                ->whereIn('id', $this->studentRequestIds)
                ->where('status', 'pending')
                ->when($this->institutionId, fn ($q) => $q->whereHas('student', fn ($sq) => $sq->where('institution_id', $this->institutionId)))
                ->get();

            foreach ($requests as $docRequest) {
                try {
                    $documentRequestService->processRequest($docRequest, 'ready', $docRequest->admin_notes ?? []);
                    $studentApproved++;
                } catch (\Throwable $e) {
                    Log::warning('Bulk approve student request failed', [
                        'document_request_id' => $docRequest->id,
                        'error' => $e->getMessage(),
                    ]);
                }
            }
        }

        $professorApproved = 0;
        if (! empty($this->professorRequestIds)) {
            $profRequests = ProfessorDocumentRequest::with('user')
                ->whereIn('id', $this->professorRequestIds)
                ->where('status', 'pending')
                ->when($this->institutionId, fn ($q) => $q->whereHas('user', fn ($uq) => $uq->where('institution_id', $this->institutionId)))
                ->get();

            foreach ($profRequests as $pDoc) {
                try {
                    $pDoc->update([
                        'status' => 'ready',
                        'signed_by' => 'Secrétaire Général ENCG Fès',
                        'signed_at' => now(),
                    ]);

                    if ($pDoc->user) {
                        DB::table('notifications')->insert([
                            'id' => Str::uuid()->toString(),
                            'type' => 'App\\Notifications\\SystemNotification',
                            'notifiable_type' => 'App\\Models\\User',
                            'notifiable_id' => $pDoc->user->id,
                            'data' => json_encode([
                                'title' => 'Document Validé & Signé',
                                'message' => "Votre demande (Réf: {$pDoc->tracking_code}) a été validée et signée. Elle est prête au téléchargement.",
                                'type' => 'document_approved',
                                'action_url' => '/professor/documents',
                                'tracking_code' => $pDoc->tracking_code,
                            ]),
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }
                    $professorApproved++;
                } catch (\Throwable $e) {
                    Log::warning('Bulk approve professor request failed', [
                        'professor_document_request_id' => $pDoc->id,
                        'error' => $e->getMessage(),
                    ]);
                }
            }
        }

        Log::info('Guichet bulk approval completed', [
            'actor_id' => $this->actorId,
            'student_approved' => $studentApproved,
            'professor_approved' => $professorApproved,
        ]);
    }
}
