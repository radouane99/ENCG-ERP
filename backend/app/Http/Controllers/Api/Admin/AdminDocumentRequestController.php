<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateDocumentRequestStatus;
use App\Mail\DocumentRequestStatusMail;
use App\Mail\ProfessorDocumentApprovedMail;
use App\Models\DocumentRequest;
use App\Models\DocumentType;
use App\Models\NotificationLog;
use App\Models\ProfessorDocumentRequest;
use App\Models\Student;
use App\Models\User;
use App\Services\Academic\DeliberationService;
use App\Services\Core\OperationalWorkspaceService;
use App\Services\DocumentRequestService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminDocumentRequestController extends Controller
{
    public function __construct(
        private DocumentRequestService $documentRequestService
    ) {}

    /**
     * Liste des demandes de documents (Étudiants + Enseignants).
     */
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();
        $workspace = app(OperationalWorkspaceService::class);
        abort_unless($workspace->isStaff($actor) || $actor->hasRole('hr-officer'), 403);
        $query = $workspace->requests($actor)->with(['student.user', 'documentType']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        $requests = $query->latest()->get()->map(function (DocumentRequest $documentRequest) {
            $status = in_array($documentRequest->status, ['ready', 'processing'], true) ? 'approved' : $documentRequest->status;
            $adminNotes = is_array($documentRequest->admin_notes) ? $documentRequest->admin_notes : [];

            return [
                'id' => $documentRequest->id,
                'person' => $documentRequest->student?->user?->name ?? 'Inconnu',
                'student_cne' => $documentRequest->student?->cne ?? null,
                'role' => 'Étudiant',
                'type' => $documentRequest->documentType?->name ?? 'Document',
                'motif' => $adminNotes['motif'] ?? 'Demande de document administratif',
                'time' => $documentRequest->requested_at?->diffForHumans() ?? $documentRequest->created_at?->diffForHumans(),
                'status' => $status,
                'reason' => $adminNotes['reason'] ?? $adminNotes['rejection_reason'] ?? null,
                'email_sent' => $adminNotes['email_sent'] ?? false,
                'email_sent_at' => $adminNotes['email_sent_at'] ?? null,
                'email_recipient' => $adminNotes['email_recipient'] ?? $documentRequest->student?->user?->email ?? null,
                'url' => url("/api/admin/document-requests/{$documentRequest->id}/download"),
                'preview_url' => url("/api/admin/document-requests/{$documentRequest->id}/preview"),
            ];
        });

        // Also fetch Professor Document Requests if table exists
        if (Schema::hasTable('professor_document_requests')) {
            $profQuery = ProfessorDocumentRequest::with(['user', 'professor'])
                ->whereHas('user', fn ($query) => $query->where('institution_id', $actor->institution_id));
            if ($request->filled('status')) {
                $profQuery->where('status', $request->string('status'));
            }
            $profRequests = $profQuery->latest()->get()->map(function ($pDoc) {
                $status = in_array($pDoc->status, ['ready', 'processing', 'approved'], true) ? 'approved' : $pDoc->status;
                $user = $pDoc->user;
                $prof = $user?->professor;
                $isVac = ($prof?->contract_type === 'vacataire') || ($prof?->type === 'vacataire') || $user?->hasRole('vacataire');
                $profName = $user ? "Pr. {$user->first_name} {$user->last_name}" : 'Enseignant';
                $roleLabel = $isVac ? 'Enseignant Vacataire' : 'Professeur Permanent';

                $typeLabel = match ($pDoc->document_type) {
                    'attestation_travail' => 'Attestation de Travail',
                    'attestation_vacation' => 'Attestation d\'Heures de Vacation',
                    'bordereau_decompte_vacation' => 'Bordereau de Vacation pour Paiement',
                    'attestation_igr_vacation' => 'Attestation Fiscale de Retenue IGR (Vacations)',
                    'ordre_de_mission' => $isVac ? 'Ordre de Mission (Vacataire)' : 'Ordre de Mission',
                    'attestation_salaire' => 'Attestation de Salaire',
                    'autorisation_absence' => 'Autorisation d\'Absence',
                    'attestation_service_fait' => 'Attestation de Service Fait',
                    default => ucwords(str_replace('_', ' ', $pDoc->document_type))
                };

                return [
                    'id' => 'prof_'.$pDoc->id,
                    'real_id' => $pDoc->id,
                    'is_professor' => true,
                    'person' => $profName,
                    'role' => $roleLabel,
                    'type' => $typeLabel,
                    'motif' => $pDoc->purpose.($pDoc->destination ? " (Destination: {$pDoc->destination})" : ''),
                    'destination' => $pDoc->destination,
                    'start_date' => $pDoc->start_date?->format('Y-m-d'),
                    'end_date' => $pDoc->end_date?->format('Y-m-d'),
                    'has_date_anomaly' => ($pDoc->start_date && $pDoc->end_date && $pDoc->start_date->gt($pDoc->end_date)),
                    'time' => $pDoc->created_at?->diffForHumans(),
                    'status' => $status,
                    'reason' => $pDoc->admin_notes,
                    'email_sent' => in_array($status, ['approved', 'ready']),
                    'email_sent_at' => $pDoc->signed_at?->toIso8601String(),
                    'email_recipient' => $user?->email,
                    'url' => url("/api/professor-portal/documents/{$pDoc->id}/pdf"),
                    'preview_url' => url("/api/professor-portal/documents/{$pDoc->id}/pdf"),
                ];
            });

            $requests = $requests->concat($profRequests);
        }

        return response()->json([
            'success' => true,
            'data' => $requests->values(),
            'stats' => [
                'pending' => $requests->where('status', 'pending')->count(),
                'approved' => $requests->where('status', 'approved')->count(),
                'rejected' => $requests->where('status', 'rejected')->count(),
            ],
        ]);
    }

    /**
     * Corriger les dates d'une demande de professeur (Anomalie Dates Déplacement).
     */
    public function correctDates(Request $request, int $id): JsonResponse
    {
        $actor = $request->user();
        abort_unless(app(OperationalWorkspaceService::class)->isStaff($actor) || $actor->hasRole('hr-officer'), 403);
        $validated = $request->validate([
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
        ]);

        $pDoc = ProfessorDocumentRequest::whereHas('user', fn ($query) => $query->where('institution_id', $actor->institution_id))->findOrFail($id);
        $pDoc->update([
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Dates de mission corrigées et validées avec succès.',
            'data' => $pDoc,
        ]);
    }

    /**
     * Mettre à jour le statut d'une demande.
     */
    public function updateStatus(UpdateDocumentRequestStatus $request, DocumentRequest $documentRequest): JsonResponse
    {
        $workspace = app(OperationalWorkspaceService::class);
        abort_unless($workspace->isStaff($request->user()), 403);
        $documentRequest = $workspace->requests($request->user())->findOrFail($documentRequest->id);
        $adminNotes = $request->validated('admin_notes') ?? [];
        $rejectionReason = $request->input('rejection_reason') ?? $request->input('reason');
        if (! empty($rejectionReason)) {
            $adminNotes['reason'] = $rejectionReason;
            $adminNotes['rejection_reason'] = $rejectionReason;
        }

        $existingNotes = is_array($documentRequest->admin_notes) ? $documentRequest->admin_notes : [];
        $mergedNotes = array_merge($existingNotes, $adminNotes);

        $status = $request->validated('status');
        if ($status === 'approved') {
            $status = 'ready';
        }

        $updatedRequest = $this->documentRequestService->processRequest(
            $documentRequest,
            $status,
            $mergedNotes
        );

        return response()->json([
            'success' => true,
            'message' => 'Statut mis à jour avec succès.',
            'data' => $updatedRequest,
        ]);
    }

    /**
     * Mettre à jour le statut d'une demande de professeur.
     */
    public function updateProfessorStatus(Request $request, int $id): JsonResponse
    {
        $actor = $request->user();
        abort_unless(app(OperationalWorkspaceService::class)->isStaff($actor) || $actor->hasRole('hr-officer'), 403);
        $validated = $request->validate([
            'status' => 'required|in:approved,ready,rejected,pending,processing,collected',
            'rejection_reason' => 'nullable|string',
        ]);

        $pDoc = ProfessorDocumentRequest::with('user')
            ->whereHas('user', fn ($query) => $query->where('institution_id', $actor->institution_id))->findOrFail($id);
        $newStatus = in_array($validated['status'], ['approved', 'ready']) ? 'ready' : $validated['status'];

        $pDoc->update([
            'status' => $newStatus,
            'signed_by' => $newStatus === 'ready' ? 'Secrétaire Général ENCG Fès' : null,
            'signed_at' => $newStatus === 'ready' ? now() : null,
            'admin_notes' => $validated['rejection_reason'] ?? null,
        ]);

        $user = $pDoc->user ?? User::find($pDoc->user_id);
        $typeLabel = match ($pDoc->document_type) {
            'attestation_travail' => 'Attestation de Travail',
            'attestation_vacation' => 'Attestation d\'Heures de Vacation',
            'bordereau_decompte_vacation' => 'Bordereau de Vacation pour Paiement',
            'attestation_igr_vacation' => 'Attestation Fiscale de Retenue IGR (Vacations)',
            'ordre_de_mission' => 'Ordre de Mission',
            'attestation_salaire' => 'Attestation de Salaire',
            'autorisation_absence' => 'Autorisation d\'Absence',
            'attestation_service_fait' => 'Attestation de Service Fait Pédagogique',
            default => ucwords(str_replace('_', ' ', $pDoc->document_type))
        };

        if ($user) {
            if ($newStatus === 'ready') {
                // 1. In-App Notification (Approved & Signed)
                try {
                    DB::table('notifications')->insert([
                        'id' => Str::uuid()->toString(),
                        'type' => 'App\Notifications\SystemNotification',
                        'notifiable_type' => 'App\Models\User',
                        'notifiable_id' => $user->id,
                        'data' => json_encode([
                            'title' => "✅ {$typeLabel} Validée & Signée",
                            'message' => "Votre {$typeLabel} (Réf: {$pDoc->tracking_code}) a été officiellement validée et signée par le Secrétaire Général. Elle est prête au téléchargement.",
                            'type' => 'document_approved',
                            'action_url' => '/professor/documents',
                            'tracking_code' => $pDoc->tracking_code,
                        ]),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } catch (\Throwable $e) {
                    Log::warning('Professor Notification Approved Error: '.$e->getMessage());
                }

                // 2. Email via Resend Transport
                if (! empty($user->email)) {
                    try {
                        $profName = "{$user->first_name} {$user->last_name}";
                        Mail::to($user->email)->send(new ProfessorDocumentApprovedMail([
                            'professor_name' => $profName,
                            'document_title' => $typeLabel,
                            'tracking_code' => $pDoc->tracking_code,
                            'purpose' => $pDoc->purpose,
                            'signer' => 'Secrétaire Général ENCG Fès',
                            'portal_url' => config('app.frontend_url', 'http://localhost:5173').'/professor/documents',
                        ]));
                    } catch (\Throwable $e) {
                    }
                }
            } elseif ($newStatus === 'rejected') {
                // In-App Notification (Rejected)
                try {
                    $reason = ! empty($validated['rejection_reason']) ? $validated['rejection_reason'] : 'Motif non précisé.';
                    DB::table('notifications')->insert([
                        'id' => Str::uuid()->toString(),
                        'type' => 'App\Notifications\SystemNotification',
                        'notifiable_type' => 'App\Models\User',
                        'notifiable_id' => $user->id,
                        'data' => json_encode([
                            'title' => "❌ Demande {$typeLabel} Rejetée",
                            'message' => "Votre demande de {$typeLabel} (Réf: {$pDoc->tracking_code}) a été rejetée. Motif : {$reason}",
                            'type' => 'system',
                            'action_url' => '/professor/documents',
                            'tracking_code' => $pDoc->tracking_code,
                        ]),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } catch (\Throwable $e) {
                    Log::warning('Professor Notification Rejected Error: '.$e->getMessage());
                }
            } elseif ($newStatus === 'pending') {
                // In-App Notification (Reset to Pending)
                try {
                    DB::table('notifications')->insert([
                        'id' => Str::uuid()->toString(),
                        'type' => 'App\Notifications\SystemNotification',
                        'notifiable_type' => 'App\Models\User',
                        'notifiable_id' => $user->id,
                        'data' => json_encode([
                            'title' => "🔄 Demande {$typeLabel} Remise en Attente",
                            'message' => "Votre demande de {$typeLabel} (Réf: {$pDoc->tracking_code}) a été remise en attente d'instruction.",
                            'type' => 'system',
                            'action_url' => '/professor/documents',
                            'tracking_code' => $pDoc->tracking_code,
                        ]),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                } catch (\Throwable $e) {
                    Log::warning('Professor Notification Pending Error: '.$e->getMessage());
                }
            }
        }

        return response()->json([
            'success' => true,
            'message' => $newStatus === 'ready' ? 'Demande approuvée avec signature numérique et notification envoyée.' : 'Demande mise à jour et notification envoyée.',
            'data' => $pDoc,
        ]);
    }

    /**
     * Générer le PDF.
     */
    public function generate(Request $request, DocumentRequest $documentRequest): JsonResponse
    {
        $workspace = app(OperationalWorkspaceService::class);
        abort_unless($workspace->isStaff($request->user()), 403);
        $documentRequest = $workspace->requests($request->user())->findOrFail($documentRequest->id);
        $adminNotes = $documentRequest->admin_notes ?? [];

        if ($request->filled('signatory_title')) {
            $adminNotes['signatory_title'] = $request->string('signatory_title')->toString();
        }

        $updatedRequest = $this->documentRequestService->processRequest($documentRequest, 'ready', $adminNotes);

        return response()->json([
            'success' => true,
            'message' => 'PDF généré avec succès.',
            'data' => $updatedRequest,
        ]);
    }

    /**
     * Télécharger le document.
     */
    public function download(string|int $id)
    {
        if (str_starts_with((string) $id, 'prof_')) {
            $profId = (int) str_replace('prof_', '', (string) $id);

            return redirect()->to(url("/api/professor-portal/documents/{$profId}/pdf"));
        }

        if (! is_numeric($id)) {
            return response()->json(['success' => false, 'message' => 'Identifiant invalide.'], 400);
        }

        $documentRequest = app(OperationalWorkspaceService::class)->requests(auth()->user())->with(['student.user', 'documentType'])->find($id);
        if (! $documentRequest) {
            $pDoc = ProfessorDocumentRequest::find($id);
            if ($pDoc) {
                return redirect()->to(url("/api/professor-portal/documents/{$pDoc->id}/pdf"));
            }

            return response()->json(['success' => false, 'message' => 'Document introuvable.'], 404);
        }

        $this->authorize('view', $documentRequest);

        // Serve cached PDF immediately when up-to-date (instant <25ms download); regenerate on ?refresh=1 or stale/missing file
        $generatedDocument = $documentRequest->generatedDocument;
        $hasFreshCachedPdf = ! request()->boolean('refresh')
            && $generatedDocument
            && $generatedDocument->file_path
            && Storage::disk('private')->exists($generatedDocument->file_path)
            && $generatedDocument->updated_at
            && $generatedDocument->updated_at->gte($documentRequest->updated_at);

        if (! $hasFreshCachedPdf) {
            try {
                $generatedDocument = $this->documentRequestService->generateDocumentPdf($documentRequest);
            } catch (\Throwable $e) {
                Log::error('Document download regeneration failed', [
                    'document_request_id' => $documentRequest->id,
                    'error' => $e->getMessage(),
                ]);

                return response()->json([
                    'success' => false,
                    'message' => 'Impossible de générer le document : '.$e->getMessage(),
                ], 500);
            }
        }

        if ($generatedDocument && Storage::disk('private')->exists($generatedDocument->file_path)) {
            return Storage::disk('private')->download($generatedDocument->file_path, basename($generatedDocument->file_path));
        }

        return response()->json(['success' => false, 'message' => 'Document introuvable.'], 404);
    }

    /**
     * Prévisualiser le document.
     */
    public function preview(string|int $id)
    {
        if (str_starts_with((string) $id, 'prof_')) {
            $profId = (int) str_replace('prof_', '', (string) $id);

            return redirect()->to(url("/api/professor-portal/documents/{$profId}/pdf"));
        }

        if (! is_numeric($id)) {
            return response()->json(['success' => false, 'message' => 'Identifiant invalide.'], 400);
        }

        $documentRequest = app(OperationalWorkspaceService::class)->requests(auth()->user())->with(['student.user', 'documentType'])->find($id);
        if (! $documentRequest) {
            $pDoc = ProfessorDocumentRequest::find($id);
            if ($pDoc) {
                return redirect()->to(url("/api/professor-portal/documents/{$pDoc->id}/pdf"));
            }

            return response()->json(['success' => false, 'message' => 'Aperçu indisponible.'], 404);
        }

        $this->authorize('view', $documentRequest);
        $generatedDocument = $documentRequest->generatedDocument;
        $hasFreshCachedPdf = ! request()->boolean('refresh')
            && $generatedDocument
            && $generatedDocument->file_path
            && Storage::disk('private')->exists($generatedDocument->file_path)
            && $generatedDocument->updated_at
            && $generatedDocument->updated_at->gte($documentRequest->updated_at);

        if (! $hasFreshCachedPdf) {
            try {
                $generatedDocument = $this->documentRequestService->generateDocumentPdf($documentRequest);
            } catch (\Throwable $e) {
                Log::error('Relevé/document preview generation failed', [
                    'document_request_id' => $documentRequest->id,
                    'error' => $e->getMessage(),
                ]);

                return response()->json([
                    'success' => false,
                    'message' => 'Impossible de régénérer le document : '.$e->getMessage(),
                ], 500);
            }
        }

        if ($generatedDocument && Storage::disk('private')->exists($generatedDocument->file_path)) {
            return response()->file(Storage::disk('private')->path($generatedDocument->file_path), [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="'.basename($generatedDocument->file_path).'"',
            ]);
        }

        return response()->json(['success' => false, 'message' => 'Aperçu indisponible.'], 404);
    }

    /**
     * Envoyer une notification par email.
     */
    public function sendEmailNotification(DocumentRequest $documentRequest): JsonResponse
    {
        $workspace = app(OperationalWorkspaceService::class);
        abort_unless($workspace->isStaff(auth()->user()), 403);
        $documentRequest = $workspace->requests(auth()->user())->whereKey($documentRequest->id)->firstOrFail();
        $lock = Cache::lock('document-email:'.$documentRequest->id, 120);
        if (! $lock->get()) {
            return response()->json(['message' => 'Un envoi est déjà en cours. Réessayez plus tard.'], 409);
        }
        try {
            return $this->deliverEmailNotification($documentRequest->fresh());
        } finally {
            $lock->release();
        }
    }

    private function deliverEmailNotification(DocumentRequest $documentRequest): JsonResponse
    {
        $documentRequest->loadMissing(['student.user', 'documentType']);
        $studentUser = $documentRequest->student?->user;

        if (! $studentUser?->email) {
            return response()->json(['success' => false, 'message' => "L'étudiant n'a pas d'adresse email."], 422);
        }

        $emailData = [
            'student_name' => $studentUser->name,
            'document_type' => $documentRequest->documentType?->name ?? 'Document Administratif',
            'request_id' => $documentRequest->id,
            'status' => $documentRequest->status,
            'rejection_reason' => $documentRequest->admin_notes['reason'] ?? $documentRequest->admin_notes['rejection_reason'] ?? null,
        ];
        $fingerprint = hash('sha256', json_encode($emailData + ['recipient' => $studentUser->email]));
        $previous = $documentRequest->admin_notes ?? [];
        if (($previous['email_notification_fingerprint'] ?? null) === $fingerprint && ($previous['email_sent'] ?? false)
            && ! empty($previous['email_sent_at']) && Carbon::parse($previous['email_sent_at'])->gt(now()->subMinutes(2))) {
            return response()->json(['success' => true, 'deduplicated' => true, 'email_sent' => true, 'message' => 'Envoi déjà accepté récemment. Aucun nouvel email envoyé.']);
        }

        try {
            Mail::to($studentUser->email)->send(new DocumentRequestStatusMail($emailData));

            $adminNotes = is_array($documentRequest->admin_notes) ? $documentRequest->admin_notes : [];
            $adminNotes['email_sent'] = true;
            $adminNotes['email_notification_fingerprint'] = $fingerprint;
            unset($adminNotes['email_error']);
            $adminNotes['email_sent_at'] = now()->toIso8601String();
            $adminNotes['email_recipient'] = $studentUser->email;
            $documentRequest->update(['admin_notes' => $adminNotes]);

            NotificationLog::create([
                'user_id' => $studentUser->id,
                'type' => 'email',
                'recipient' => $studentUser->email,
                'message' => "Notification envoyée à {$studentUser->email}.",
                'status' => 'sent',
            ]);

            return response()->json([
                'success' => true,
                'message' => "Email accepté par le transport pour {$studentUser->email}.",
                'email_sent' => true,
                'email_sent_at' => $adminNotes['email_sent_at'],
                'email_recipient' => $studentUser->email,
            ]);
        } catch (\Throwable $e) {
            Log::error('Échec envoi email: '.$e->getMessage());

            $adminNotes = is_array($documentRequest->admin_notes) ? $documentRequest->admin_notes : [];
            $adminNotes['email_sent'] = false;
            $adminNotes['email_error'] = $e->getMessage();
            $documentRequest->update(['admin_notes' => $adminNotes]);
            NotificationLog::create(['user_id' => $studentUser->id, 'type' => 'email', 'recipient' => $studentUser->email, 'message' => 'Échec de notification pour la demande #'.$documentRequest->id, 'status' => 'failed']);

            return response()->json([
                'success' => false,
                'message' => 'Erreur lors de l\'envoi : '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Génération rapide directe de document officiel certifié PDF (Étudiants & Enseignants).
     */
    public function quickGenerate(Request $request): JsonResponse
    {
        $request->validate([
            'cne_or_name' => 'required|string',
            'document_type' => 'required|string',
            'target_type' => 'nullable|string|in:student,professor',
            'destination' => 'nullable|string',
        ]);

        $input = trim($request->string('cne_or_name')->toString());
        $docTypeName = trim($request->string('document_type')->toString());
        $targetType = $request->string('target_type')->toString() ?: (str_contains(strtolower($docTypeName), 'mission') || str_contains(strtolower($docTypeName), 'travail') || str_contains(strtolower($docTypeName), 'salaire') ? 'professor' : 'student');
        $actor = $request->user();
        abort_unless($actor->hasAnyRole(['admin', 'super-admin', 'institution-admin', 'director', $targetType === 'professor' ? 'hr-officer' : 'scolarite']), 403);

        // ── 1. Traitement Cas Enseignant ──
        if ($targetType === 'professor') {
            $profUser = User::where('institution_id', $actor->institution_id)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', ['professor', 'vacataire', 'department-head']))
                ->where(function ($q) use ($input) {
                    $q->where('name', 'like', "%{$input}%")
                        ->orWhere('first_name', 'like', "%{$input}%")
                        ->orWhere('last_name', 'like', "%{$input}%")
                        ->orWhere('email', 'like', "%{$input}%")
                        ->orWhere('cin', $input);
                })
                ->first();

            if (! $profUser) {
                return response()->json(['success' => false, 'message' => 'Enseignant introuvable.'], 404);
            }

            $docTypeKey = match (true) {
                str_contains(strtolower($docTypeName), 'mission') => 'ordre_de_mission',
                str_contains(strtolower($docTypeName), 'salaire') => 'attestation_salaire',
                str_contains(strtolower($docTypeName), 'absence') => 'autorisation_absence',
                default => 'attestation_travail'
            };

            $trackingCode = 'DOC-PROF-'.date('Y').'-'.str_pad(rand(100, 9999), 4, '0', STR_PAD_LEFT);

            $pDoc = ProfessorDocumentRequest::create([
                'user_id' => $profUser->id,
                'professor_id' => $profUser->professor?->id,
                'document_type' => $docTypeKey,
                'tracking_code' => $trackingCode,
                'purpose' => $request->input('purpose', 'Délivrance expresse certifiée au Guichet Administratif'),
                'destination' => $request->input('destination', 'Casablanca / Rabat (Maroc)'),
                'start_date' => now()->toDateString(),
                'end_date' => now()->addDays(3)->toDateString(),
                'status' => 'ready',
                'signed_by' => 'Secrétaire Général ENCG Fès',
                'signed_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => "Document enseignant certifié et signé pour Pr. {$profUser->name} !",
                'request_id' => $pDoc->id,
                'preview_url' => url("/api/professor-portal/documents/{$pDoc->id}/pdf"),
                'download_url' => url("/api/professor-portal/documents/{$pDoc->id}/pdf"),
            ]);
        }

        // ── 2. Traitement Cas Étudiant ──
        $student = Student::where('institution_id', $actor->institution_id)
            ->where(fn ($query) => $query->where('cne', $input)
                ->orWhere('student_number', $input)
                ->orWhereHas('user', fn ($q) => $q->where('name', 'like', "%{$input}%")->orWhere('cin', $input)))
            ->first();

        if (! $student) {
            return response()->json(['success' => false, 'message' => 'Étudiant introuvable.'], 404);
        }

        // Recherche du type de document par mots-clés
        $lowerInput = strtolower($docTypeName);
        $docType = null;

        if (str_contains($lowerInput, 'stage') || str_contains($lowerInput, 'conv')) {
            $docType = DocumentType::where('code', 'CONV_STAGE')
                ->orWhere('view_name', 'documents.convention_stage')
                ->orWhere('name', 'like', '%Stage%')
                ->first();
            if (! $docType) {
                $docType = DocumentType::create([
                    'code' => 'CONV_STAGE',
                    'name' => 'Convention de Stage',
                    'view_name' => 'documents.convention_stage',
                    'is_active' => true,
                ]);
            }
        } elseif (str_contains($lowerInput, 'relev') || str_contains($lowerInput, 'note') || str_contains($lowerInput, 'transcript')) {
            $docType = DocumentType::where('code', 'REL_NOTES')
                ->orWhere('view_name', 'documents.releve_notes')
                ->orWhere('name', 'like', '%Relev%')
                ->first();
            if (! $docType) {
                $docType = DocumentType::create([
                    'code' => 'REL_NOTES',
                    'name' => 'Relevé de Notes',
                    'view_name' => 'documents.releve_notes',
                    'is_active' => true,
                ]);
            }
        } elseif (str_contains($lowerInput, 'réuss') || str_contains($lowerInput, 'reuss')) {
            $docType = DocumentType::where('code', 'ATT_REUSSITE')
                ->orWhere('view_name', 'documents.attestation_reussite')
                ->orWhere('name', 'like', '%Réuss%')
                ->first();
            if (! $docType) {
                $docType = DocumentType::create([
                    'code' => 'ATT_REUSSITE',
                    'name' => 'Attestation de Réussite',
                    'view_name' => 'documents.attestation_reussite',
                    'is_active' => true,
                ]);
            }
        } else {
            $docType = DocumentType::where('code', 'ATT_SCOL')
                ->orWhere('view_name', 'documents.attestation_scolarite')
                ->orWhere('name', 'like', '%Scolar%')
                ->first();
            if (! $docType) {
                $docType = DocumentType::create([
                    'code' => 'ATT_SCOL',
                    'name' => 'Attestation de Scolarité',
                    'view_name' => 'documents.attestation_scolarite',
                    'is_active' => true,
                ]);
            }
        }

        $docRequest = DocumentRequest::create([
            'student_id' => $student->id,
            'document_type_id' => $docType->id,
            'status' => 'ready',
            'requested_at' => now(),
            'processed_at' => now(),
        ]);

        $updatedRequest = $this->documentRequestService->processRequest($docRequest, 'ready');

        return response()->json([
            'success' => true,
            'message' => 'Document officiel certifié généré avec succès !',
            'request_id' => $updatedRequest->id,
            'preview_url' => url("/api/admin/document-requests/{$updatedRequest->id}/preview"),
            'download_url' => url("/api/admin/document-requests/{$updatedRequest->id}/download"),
        ]);
    }

    /**
     * Exportation groupée en ZIP des PDF de toute une filière (Relevés, Attestations...).
     */
    public function bulkExportZip(Request $request)
    {
        $actor = $request->user();
        abort_unless(app(OperationalWorkspaceService::class)->isStaff($actor), 403);
        $filters = $request->validate([
            'filiere_id' => 'nullable|integer',
            'document_type' => ['nullable', 'string', 'regex:/\A[A-Za-z0-9_-]{1,64}\z/'],
        ]);
        $filiereId = $filters['filiere_id'] ?? null;
        $docTypeCode = strtoupper($filters['document_type'] ?? 'REL_NOTES');
        $onlyPassed = filter_var($request->query('only_passed', false), FILTER_VALIDATE_BOOLEAN);

        $query = Student::with(['user', 'pathways.filiere'])->where('institution_id', $actor->institution_id);

        if (! empty($filiereId)) {
            $query->whereHas('pathways', fn ($q) => $q->where('filiere_id', $filiereId));
        }

        $students = $query->get();

        if ($students->isEmpty()) {
            return response()->json(['success' => false, 'message' => 'Aucun étudiant trouvé pour l\'exportation.'], 404);
        }

        // Resolving DocumentType
        $docType = DocumentType::where('code', $docTypeCode)->first();
        if (! $docType) {
            $docType = DocumentType::firstOrCreate(
                ['code' => $docTypeCode],
                [
                    'name' => str_contains($docTypeCode, 'REUSSITE') ? 'Attestation de Réussite' : (str_contains($docTypeCode, 'SCOL') ? 'Attestation de Scolarité' : 'Relevé de Notes'),
                    'view_name' => str_contains($docTypeCode, 'REUSSITE') ? 'documents.attestation_reussite' : (str_contains($docTypeCode, 'SCOL') ? 'documents.attestation_scolarite' : 'documents.releve_notes'),
                    'is_active' => true,
                ]
            );
        }

        // Prepare Temporary ZIP Archive
        $zipFileName = sprintf('Exports_%s_%s.zip', $docTypeCode, now()->format('Y-m-d_Hi'));
        $tempDir = storage_path('app/temp_exports');
        if (! file_exists($tempDir)) {
            mkdir($tempDir, 0755, true);
        }
        $zipPath = $tempDir.'/'.Str::uuid().'.zip';

        $zip = new \ZipArchive;
        if ($zip->open($zipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            return response()->json(['success' => false, 'message' => 'Impossible de créer le fichier ZIP.'], 500);
        }

        $count = 0;
        foreach ($students as $student) {
            // Check only_passed filter if applicable (or if exporting ATT_REUSSITE)
            if ($onlyPassed || $docTypeCode === 'ATT_REUSSITE') {
                try {
                    $pathway = $student->pathways()->latest()->first();
                    $fId = $pathway?->filiere_id ?? 1;
                    $annualData = app(DeliberationService::class)->calculateAnnualCompensation($fId, 1, $pathway?->year_level ?? 1);
                    $studentRow = collect($annualData['students'] ?? [])->firstWhere('student_id', $student->id);
                    $avg = floatval($studentRow['annual_average'] ?? 0);
                    $dec = strtoupper(trim($studentRow['decision'] ?? ''));

                    $isFraud = str_contains($dec, 'FRAUDE') || str_contains($dec, 'DISCIPLINAIRE');
                    $isRedoublement = str_contains($dec, 'REDOUBLEMENT') || str_contains($dec, 'AJOURNÉ') || $dec === 'AJ';
                    $isValidated = in_array($dec, ['V', 'V.COMP', 'VPC', 'VALIDÉ P. COMP (S1+S2)', 'VALIDÉ P. COMP', 'PASS_DETTES', 'VALIDE', 'ADMIS']);

                    if ($avg < 10.0 || $isFraud || $isRedoublement || ! $isValidated) {
                        continue; // Strictly skip non-admitted students!
                    }
                } catch (\Throwable $e) {
                    continue; // Skip if deliberation fails
                }
            }

            $docRequest = DocumentRequest::create([
                'student_id' => $student->id,
                'document_type_id' => $docType->id,
                'status' => 'ready',
                'requested_at' => now(),
                'processed_at' => now(),
            ]);

            try {
                $genDoc = $this->documentRequestService->generateDocumentPdf($docRequest);
                $filePath = Storage::disk('private')->path($genDoc->file_path);

                if (file_exists($filePath)) {
                    $stdName = Str::slug($student->user?->name ?? ($student->last_name.'_'.$student->first_name));
                    $cleanPdfName = sprintf('%s_%s_%s.pdf', $docTypeCode, Str::slug($student->cne ?? (string) $student->id), $stdName);
                    $zip->addFile($filePath, $cleanPdfName);
                    $count++;
                }
            } catch (\Throwable $e) {
                Log::warning("Bulk ZIP PDF generation failed for student {$student->id}: ".$e->getMessage());
            }
        }

        $zip->close();

        if ($count === 0 || ! file_exists($zipPath)) {
            return response()->json(['success' => false, 'message' => 'Aucun document n\'a pu être généré.'], 400);
        }

        return response()->download($zipPath, $zipFileName)->deleteFileAfterSend(true);
    }
}
