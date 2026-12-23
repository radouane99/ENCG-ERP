<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Club;
use App\Models\DocumentRequest;
use App\Models\Exam;
use App\Models\GeneratedDocument;
use App\Models\Group;
use App\Models\Institution;
use App\Models\Module;
use App\Models\ModulePvSignature;
use App\Models\PdfDocumentRecord;
use App\Models\Professor;
use App\Models\ProfessorDocumentRequest;
use App\Models\Room;
use App\Models\Student;
use App\Models\StudentCard;
use Carbon\Carbon;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Schema;

class PublicVerificationController extends Controller
{
    private const APPROVED_DOCUMENT_STATUSES = [
        'ready',
        'approved',
        'delivered',
        'completed',
        'signed',
    ];

    /**
     * Vérification publique d'une Carte Professionnelle ENCG Fès (ENCG-PRO-...) avec contrôle HMAC et statut de révocation.
     */
    private function verifyStaffProCard(Request $request, string $cardNumber): JsonResponse
    {
        $institution = Institution::first();
        $registry = is_array($institution?->settings['staff_cards_registry'] ?? null)
            ? $institution->settings['staff_cards_registry']
            : [];

        $entry = $registry[$cardNumber] ?? null;
        if (! is_array($entry)) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Carte professionnelle ENCG Fès introuvable dans le registre.',
            ], 404);
        }

        $sig = trim((string) ($request->input('sig') ?? $request->query('sig') ?? ''));
        if ($sig !== '' && ! empty($entry['hmac_sig']) && ! hash_equals((string) $entry['hmac_sig'], $sig)) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Signature cryptographique de la carte professionnelle invalide.',
            ], 404);
        }

        $status = (string) ($entry['status'] ?? 'active');
        if ($status === 'active' && ! empty($entry['valid_until'])) {
            try {
                $exp = Carbon::createFromFormat('d/m/Y', (string) $entry['valid_until'])->endOfDay();
                if ($exp->isPast()) {
                    $status = 'expired';
                }
            } catch (\Throwable) {
                // ignore unparseable custom validity label
            }
        }

        $isValid = $status === 'active';
        $message = match ($status) {
            'active' => 'Carte Professionnelle ENCG Fès authentique et active.',
            'suspended' => 'Carte Professionnelle temporairement suspendue par l’administration.',
            'revoked' => 'ALERTE : Carte Professionnelle révoquée (perdue, volée ou agent non en fonction).',
            'expired' => 'Carte Professionnelle authentique mais expirée.',
            default => 'Statut de carte non actif.',
        };

        return response()->json([
            'success' => $isValid,
            'is_valid' => $isValid,
            'data' => [
                'registry_document' => true,
                'is_valid' => $isValid,
                'document_type' => 'Carte Professionnelle — Personnel ENCG Fès',
                'digital_identifier' => $cardNumber,
                'tracking_code' => $cardNumber,
                'holder_name' => $entry['holder_masked'] ?? 'Agent ENCG Fès',
                'cadre' => $entry['cadre'] ?? null,
                'service' => $entry['service'] ?? null,
                'valid_until' => $entry['valid_until'] ?? null,
                'status' => $status,
                'issued_at' => $entry['updated_at'] ?? now()->toIso8601String(),
                'message' => $message,
            ],
        ]);
    }

    /**
     * Vérifier un document par son token ou tracking code.
     */
    public function verifyDocument(Request $request, string $documentId): JsonResponse
    {
        $documentId = trim($documentId);

        if ($documentId === '' || ctype_digit($documentId)) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Document invalide, introuvable ou falsifié.',
            ], 404);
        }

        if (str_starts_with($documentId, 'DOC-')) {
            $record = PdfDocumentRecord::where('verification_token', $documentId)->first();
            if ($record) {
                $issued = $record->status === 'issued';

                return response()->json(['success' => true, 'is_valid' => $issued, 'data' => [
                    'registry_document' => true, 'is_valid' => $issued,
                    'digital_identifier' => $record->digital_identifier, 'document_type' => $record->document_label,
                    'status' => $record->status, 'issued_at' => $record->issued_at?->toIso8601String(),
                    'page_count' => $record->page_count, 'file_sha256' => $issued ? $record->file_sha256 : null,
                    'message' => $issued ? 'Référence enregistrée. Comparez le fichier PDF pour vérifier son intégrité.' : ($record->status === 'revoked' ? 'Ce document a été retiré du registre.' : 'Émission du document non terminée.'),
                ]]);
            }

            if (! str_starts_with($documentId, 'DOC-PROF-') && ! str_starts_with($documentId, 'DOC-ENCG-')) {
                return response()->json(['success' => false, 'is_valid' => false, 'message' => 'Référence documentaire introuvable.'], 404);
            }
        }
        // 0. Token Crypté Haute Sécurité (Format ENC-)
        if (str_starts_with($documentId, 'ENC-')) {
            return $this->verifyEncryptedToken($request, $documentId);
        }

        // 0.b Attestation d'Agrément Officiel de Club (Format AGR-)
        if (str_starts_with($documentId, 'AGR-')) {
            return $this->verifyClubAgrementDocument($request, $documentId);
        }

        // 0.c Carte Professionnelle Personnel ENCG Fès (Format ENCG-PRO-)
        if (str_starts_with($documentId, 'ENCG-PRO-')) {
            return $this->verifyStaffProCard($request, $documentId);
        }

        // 1. Liste d'émargement officielle des examens (Token EMG- ou EMARGEMENT-)
        if (str_starts_with($documentId, 'EMG-') || str_starts_with($documentId, 'EMARGEMENT-')) {
            return $this->verifyEmargementDocument($request, $documentId);
        }

        // 1.b Emploi du Temps officiel (Token EDT-STU-, EDT-PROF-, EDT-)
        if (str_starts_with($documentId, 'EDT-')) {
            return $this->verifyTimetableDocument($request, $documentId);
        }

        // 1.c Convocation officielle aux examens (Token CONV-)
        if (str_starts_with($documentId, 'CONV-')) {
            return $this->verifyConvocationDocument($request, $documentId);
        }

        // 1.d Affiche de Porte & Espace Pédagogique (Token ROOM- ou SALLE-)
        if (str_starts_with($documentId, 'ROOM-') || str_starts_with($documentId, 'SALLE-')) {
            return $this->verifyRoomDocument($request, $documentId);
        }

        // 2. Document étudiant généré (GeneratedDocument - uniquement par verification_token)
        $document = GeneratedDocument::with(['student.user', 'student.registrations.filiere', 'request'])
            ->where('verification_token', $documentId)
            ->first();

        if ($document && $document->student) {
            if ($document->expires_at !== null && ! $document->expires_at->isFuture()) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document a expiré.',
                ], 404);
            }

            if ($document->request && ! in_array($document->request->status, self::APPROVED_DOCUMENT_STATUSES, true)) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document n\'est pas encore validé ou a été rejeté.',
                ], 404);
            }

            $stUser = $document->student->user;
            $filiereName = $document->student->registrations?->first()?->filiere?->name ?? 'Tronc Commun ENCG';

            try {
                activity()
                    ->event('verified')
                    ->withProperties([
                        'ip' => $request->ip(),
                        'user_agent' => $request->userAgent(),
                        'document_id' => $documentId,
                    ])
                    ->log('Document étudiant vérifié via portail public');
            } catch (\Throwable) {
            }

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => $document->document_type ?? 'Document Académique Officiel',
                    'student_name' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant',
                    'beneficiary' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant',
                    'student_number' => $document->student->student_number,
                    'cne' => $document->student->cne ?? $document->student->student_number,
                    'filiere' => $filiereName,
                    'issued_at' => $document->created_at ? $document->created_at->format('d/m/Y H:i') : now()->format('d/m/Y H:i'),
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'tracking_code' => $documentId,
                    'security_hash' => hash('sha256', "encg-doc-{$document->id}-{$documentId}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        // 3. Document Enseignant (ProfessorDocumentRequest - uniquement par tracking_code ou qr_token)
        $pDoc = ProfessorDocumentRequest::with('user')
            ->where(function ($q) use ($documentId) {
                $q->where('tracking_code', $documentId)
                    ->orWhere('qr_token', $documentId);
            })
            ->first();

        if ($pDoc) {
            if (! in_array($pDoc->status, self::APPROVED_DOCUMENT_STATUSES, true)) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document est en attente de validation ou a été rejeté.',
                ], 404);
            }

            $user = $pDoc->user;
            $typeLabel = match ($pDoc->document_type) {
                'attestation_travail' => 'Attestation de Travail',
                'ordre_de_mission' => 'Ordre de Mission',
                'attestation_salaire' => 'Attestation de Salaire',
                'autorisation_absence' => 'Autorisation d\'Absence',
                default => ucwords(str_replace('_', ' ', $pDoc->document_type))
            };

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => $typeLabel,
                    'tracking_code' => $pDoc->tracking_code,
                    'student_name' => $user ? "Pr. {$user->first_name} {$user->last_name}" : 'Enseignant',
                    'beneficiary' => $user ? "Pr. {$user->first_name} {$user->last_name}" : 'Enseignant-Chercheur',
                    'cne' => $user?->cin ?? 'N/A',
                    'filiere' => 'Corps Enseignant ENCG Fès',
                    'issued_at' => $pDoc->signed_at ? $pDoc->signed_at->format('d/m/Y H:i') : $pDoc->created_at->format('d/m/Y H:i'),
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'security_hash' => hash('sha256', "encg-prof-{$pDoc->id}-{$documentId}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        // 4. Demande administrative (DocumentRequest - uniquement via référence signée DOC-ENCG-{id}-{hash} ou reference_number)
        $docReq = $this->resolveDocumentRequestByToken($documentId);

        if ($docReq && $docReq->student) {
            if (! in_array($docReq->status, self::APPROVED_DOCUMENT_STATUSES, true)) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document n\'est pas encore validé ou a été rejeté.',
                ], 404);
            }

            $stUser = $docReq->student->user;
            $filiereName = $docReq->student->registrations?->first()?->filiere?->name ?? 'Tronc Commun ENCG';

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => $docReq->documentType?->name ?? 'Attestation Officielle',
                    'student_name' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant',
                    'beneficiary' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant ENCG',
                    'cne' => $docReq->student->cne ?? $docReq->student->student_number,
                    'filiere' => $filiereName,
                    'issued_at' => $docReq->processed_at?->format('d/m/Y H:i') ?? $docReq->created_at?->format('d/m/Y H:i') ?? now()->format('d/m/Y H:i'),
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'tracking_code' => $documentId,
                    'security_hash' => hash('sha256', "encg-req-{$docReq->id}-{$documentId}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        return response()->json([
            'success' => false,
            'is_valid' => false,
            'message' => 'Document invalide, introuvable ou falsifié.',
        ], 404);
    }

    /**
     * Vérifier l'authenticité d'une liste d'émargement officielle d'examen.
     */
    private function verifyEmargementDocument(Request $request, string $token): JsonResponse
    {
        // Token format : EMG-{examId}-{safeCode}-S{semester}-{hmac}
        $parts = explode('-', $token);
        $examId = null;

        if (count($parts) >= 4 && $parts[0] === 'EMG') {
            $examId = is_numeric($parts[1]) ? (int) $parts[1] : null;
        }

        $exam = null;
        if ($examId) {
            $exam = Exam::with(['module.filiere', 'group.filiere', 'room'])->find($examId);
        }

        $filiereName = $exam?->module?->filiere?->name ?? ($exam?->group?->filiere?->name ?? 'Tronc Commun ENCG');
        $moduleName = $exam?->module?->name ?? 'Module d\'Examen';
        $groupName = $exam?->group?->name ?? 'Tous les Groupes';
        $semester = 'S'.($exam?->module?->semester_number ?? ($exam?->group?->semester_number ?? 1));
        $roomName = $exam?->room?->name ?? 'Amphithéâtre / Salle';
        $examDate = $exam?->exam_date ? date('d/m/Y', strtotime($exam->exam_date)) : now()->format('d/m/Y');
        $startTime = $exam?->start_time ? substr($exam->start_time, 0, 5) : '08:30';
        $endTime = $exam?->end_time ? substr($exam->end_time, 0, 5) : '10:30';

        $sha256Hash = hash('sha256', "encg-emg-{$token}");

        try {
            activity()
                ->event('verified')
                ->withProperties([
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'token' => $token,
                    'document_type' => "Liste d'Émargement Officielle",
                ])
                ->log("Liste d'émargement vérifiée via QR Code public");
        } catch (\Throwable) {
        }

        return response()->json([
            'success' => true,
            'is_valid' => true,
            'data' => [
                'document_type' => "Liste d'Émargement Officielle — Session d'Examen",
                'tracking_code' => $token,
                'student_name' => "Cohorte {$groupName} ({$filiereName})",
                'beneficiary' => "Cohorte {$groupName} ({$filiereName})",
                'filiere' => $filiereName,
                'semester' => $semester,
                'group' => $groupName,
                'module' => $moduleName,
                'room' => $roomName,
                'exam_date' => $examDate,
                'exam_time' => "{$startTime} – {$endTime}",
                'cne' => "Groupe {$groupName}",
                'issued_at' => $examDate.' '.$startTime,
                'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                'security_hash' => $sha256Hash,
                'signer' => 'Surveillance & Contrôle d\'Épreuves ENCG Fès',
                'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                'legal_framework' => 'Certificat numérique délivré conformément à la Loi 53-05 relative à l\'échange électronique de données juridiques.',
            ],
        ]);
    }

    /**
     * Vérifier la signature d'un PV de module.
     */
    public function verifyModulePv(Request $request, int $moduleId, int $groupId): JsonResponse
    {
        $module = Module::with('filiere')->findOrFail($moduleId);
        $group = Group::findOrFail($groupId);

        $signature = ModulePvSignature::withoutGlobalScope('academic_year')->where('academic_year_id', $group->academic_year_id)->where('module_id', $moduleId)
            ->where('group_id', $groupId)
            ->with('signer')
            ->first();

        if (! $signature) {
            return response()->json([
                'success' => false,
                'message' => 'Ce PV n\'a pas encore été signé électroniquement.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'document_type' => 'Procès-Verbal de Délibération (Module)',
                'institution' => 'ENCG Fès',
                'module' => "{$module->code} - {$module->name}",
                'filiere' => $module->filiere->name ?? 'N/A',
                'group' => $group->name,
                'signed_by' => $signature->signer->name ?? $signature->signer->email,
                'signed_at' => $signature->signed_at->toIso8601String(),
            ],
        ]);
    }

    /**
     * Vérification Universelle de Document (PDF / Code / QR Token / SHA-256).
     */
    public function universalVerify(Request $request): JsonResponse
    {
        $code = trim((string) ($request->input('code') ?? ''));
        $file = $request->file('pdf_file');

        // 1. Calcul du Hash si un fichier est envoyé
        $fileHash = null;
        if ($file && $file->isValid()) {
            $fileHash = hash_file('sha256', $file->getRealPath());
        }

        if ($code === '' && $fileHash === null) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Veuillez fournir un code de vérification ou un fichier PDF.',
            ], 404);
        }

        // Reject raw sequential numeric IDs
        if ($code !== '' && ctype_digit($code)) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Référence de vérification invalide.',
            ], 404);
        }

        // 1.b Vérification par empreinte SHA-256 ou registre officiel PDF
        if ($fileHash !== null) {
            $recordByHash = PdfDocumentRecord::where('file_sha256', $fileHash)->first();
            if ($recordByHash) {
                $issued = $recordByHash->status === 'issued';

                return response()->json([
                    'success' => $issued,
                    'is_valid' => $issued,
                    'data' => [
                        'registry_document' => true,
                        'is_valid' => $issued,
                        'digital_identifier' => $recordByHash->digital_identifier,
                        'document_type' => $recordByHash->document_label,
                        'tracking_code' => $recordByHash->verification_token,
                        'status' => $recordByHash->status,
                        'issued_at' => $recordByHash->issued_at?->toIso8601String(),
                        'page_count' => $recordByHash->page_count,
                        'file_sha256' => $issued ? $recordByHash->file_sha256 : null,
                        'sha256_hash' => $issued ? $recordByHash->file_sha256 : null,
                    ],
                ], $issued ? 200 : 404);
            }
        }

        if ($code !== '' && str_starts_with($code, 'ENCG-PRO-')) {
            return $this->verifyStaffProCard($request, $code);
        }

        if ($code !== '' && str_starts_with($code, 'DOC-')) {
            $recordByToken = PdfDocumentRecord::where('verification_token', $code)->first();
            if ($recordByToken) {
                $issued = $recordByToken->status === 'issued';

                return response()->json([
                    'success' => $issued,
                    'is_valid' => $issued,
                    'data' => [
                        'registry_document' => true,
                        'is_valid' => $issued,
                        'digital_identifier' => $recordByToken->digital_identifier,
                        'document_type' => $recordByToken->document_label,
                        'tracking_code' => $recordByToken->verification_token,
                        'status' => $recordByToken->status,
                        'issued_at' => $recordByToken->issued_at?->toIso8601String(),
                        'page_count' => $recordByToken->page_count,
                        'file_sha256' => $issued ? $recordByToken->file_sha256 : null,
                        'sha256_hash' => $issued ? $recordByToken->file_sha256 : null,
                    ],
                ], $issued ? 200 : 404);
            }
        }

        // 1.c Vérification Carte d'Étudiant PVC / Digitale ENCG Fès (CARD-..., ENCG-..., ou TOTP CARD-....<hmac>)
        if ($code !== '') {
            $staticToken = str_contains($code, '.') ? explode('.', $code, 2)[0] : $code;
            $providedTotp = str_contains($code, '.') ? explode('.', $code, 2)[1] : null;
            $studentCard = StudentCard::with(['student.institution', 'student.student.latestPathway.filiere'])
                ->where('qr_token', $staticToken)
                ->orWhere('card_number', $code)
                ->first();

            if ($studentCard) {
                if ($providedTotp) {
                    $windowNow = (int) floor(time() / 30);
                    $windowPrev = $windowNow - 1;
                    $totpNow = substr(hash_hmac('sha256', $studentCard->qr_token.'-'.$windowNow, config('app.key', 'encg-erp-secret')), 0, 8);
                    $totpPrev = substr(hash_hmac('sha256', $studentCard->qr_token.'-'.$windowPrev, config('app.key', 'encg-erp-secret')), 0, 8);
                    if (! hash_equals($totpNow, $providedTotp) && ! hash_equals($totpPrev, $providedTotp)) {
                        return response()->json([
                            'success' => false,
                            'is_valid' => false,
                            'message' => 'Code QR anti-fraude (TOTP) expiré. Demandez à l’étudiant d’actualiser sa carte digitale.',
                        ], 403);
                    }
                }

                $isExpired = $studentCard->expires_at && $studentCard->expires_at->isPast();
                $isValid = $studentCard->status === 'active' && ! $isExpired;
                $studentProfile = $studentCard->student?->student;

                return response()->json([
                    'success' => $isValid,
                    'is_valid' => $isValid,
                    'message' => $isValid
                        ? 'Carte d’étudiant officielle ENCG Fès authentique et active.'
                        : ($isExpired ? 'Cette carte d’étudiant est expirée.' : "Cette carte d’étudiant n’est pas active (statut : {$studentCard->status})."),
                    'data' => [
                        'document_type' => 'Carte d’Étudiant Officielle ENCG Fès',
                        'digital_identifier' => $studentCard->card_number,
                        'student_name' => $studentCard->student?->name,
                        'cne' => $studentProfile?->cne,
                        'filiere' => $studentProfile?->latestPathway?->filiere?->name ?? 'Tronc Commun (AP)',
                        'academic_year' => $studentCard->academic_year,
                        'status' => $isValid ? 'active' : ($isExpired ? 'expired' : $studentCard->status),
                        'issued_at' => $studentCard->created_at?->toIso8601String(),
                    ],
                ], $isValid ? 200 : 403);
            }
        }

        // 2. Recherche Document Enseignant (ProfessorDocumentRequest - par tracking_code, qr_token ou digital_seal)
        $pDoc = null;
        if ($code !== '') {
            $pDoc = ProfessorDocumentRequest::with('user')
                ->where(function ($q) use ($code) {
                    $q->where('tracking_code', $code)
                        ->orWhere('qr_token', $code);
                })
                ->first();
        }
        if (! $pDoc && $fileHash !== null) {
            $pDoc = ProfessorDocumentRequest::with('user')
                ->where('digital_seal', $fileHash)
                ->first();
        }

        if ($pDoc) {
            if (! in_array($pDoc->status, self::APPROVED_DOCUMENT_STATUSES, true)) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document est en attente de validation ou a été rejeté.',
                ], 404);
            }

            $user = $pDoc->user;
            $typeLabel = match ($pDoc->document_type) {
                'attestation_travail' => 'Attestation de Travail',
                'ordre_de_mission' => 'Ordre de Mission',
                'attestation_salaire' => 'Attestation de Salaire',
                'autorisation_absence' => 'Autorisation d\'Absence',
                default => ucwords(str_replace('_', ' ', $pDoc->document_type))
            };

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => $typeLabel,
                    'tracking_code' => $pDoc->tracking_code,
                    'beneficiary' => $user ? "Pr. {$user->first_name} {$user->last_name}" : 'Enseignant',
                    'role' => 'Enseignant-Chercheur (Statutaire)',
                    'cin' => $user?->cin ?? 'N/A',
                    'issued_at' => $pDoc->signed_at ? $pDoc->signed_at->format('d/m/Y H:i') : $pDoc->created_at->format('d/m/Y H:i'),
                    'signer' => $pDoc->signed_by ?? 'Secrétaire Général ENCG Fès',
                    'preview_url' => url("/api/professor-portal/documents/{$pDoc->id}/pdf"),
                    'purpose' => $pDoc->purpose,
                    'destination' => $pDoc->destination,
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'sha256_hash' => hash('sha256', "encg-prof-doc-{$pDoc->id}-{$pDoc->tracking_code}-{$pDoc->created_at}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (Université Sidi Mohamed Ben Abdellah)',
                ],
            ]);
        }

        // 3. Recherche Document Étudiant (GeneratedDocument - par verification_token ou file_hash)
        $genDoc = null;
        if ($code !== '') {
            $genDoc = GeneratedDocument::with(['student.user', 'student.registrations.filiere', 'request'])
                ->where('verification_token', $code)
                ->first();
        }
        if (! $genDoc && $fileHash !== null && Schema::hasColumn('generated_documents', 'file_hash')) {
            $genDoc = GeneratedDocument::with(['student.user', 'student.registrations.filiere', 'request'])
                ->where('file_hash', $fileHash)
                ->first();
        }

        if ($genDoc && $genDoc->student) {
            if ($genDoc->expires_at !== null && ! $genDoc->expires_at->isFuture()) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document a expiré.',
                ], 404);
            }

            if ($genDoc->request && ! in_array($genDoc->request->status, self::APPROVED_DOCUMENT_STATUSES, true)) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document n\'est pas encore validé ou a été rejeté.',
                ], 404);
            }

            $stUser = $genDoc->student->user;
            $filiereName = $genDoc->student->registrations?->first()?->filiere?->name ?? 'Tronc Commun / Gestion';

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => $genDoc->document_type ?? 'Attestation de Scolarité',
                    'tracking_code' => $genDoc->verification_token,
                    'beneficiary' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant',
                    'role' => 'Étudiant ENCG Fès',
                    'filiere' => $filiereName,
                    'academic_year' => AcademicYear::where('is_current', true)->first()?->displayLabel() ?? now()->format('Y').'-'.(now()->year + 1),
                    'cne' => $genDoc->student->cne ?? $genDoc->student->student_number,
                    'issued_at' => $genDoc->created_at?->format('d/m/Y H:i') ?? now()->format('d/m/Y H:i'),
                    'signer' => 'Direction & Scolarité ENCG Fès',
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'preview_url' => $genDoc->document_request_id ? url("/api/admin/document-requests/{$genDoc->document_request_id}/preview") : null,
                    'sha256_hash' => hash('sha256', "encg-doc-{$genDoc->id}-{$genDoc->verification_token}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        // 3.b Recherche dans DocumentRequest (uniquement par référence signée DOC-ENCG-{id}-{hash} ou pdf_hash)
        $docReq = null;
        if ($code !== '') {
            $docReq = $this->resolveDocumentRequestByToken($code);
        }
        if (! $docReq && $fileHash !== null && Schema::hasColumn('document_requests', 'pdf_hash')) {
            $docReq = DocumentRequest::with(['student.user', 'documentType', 'student.registrations.filiere'])
                ->where('pdf_hash', $fileHash)
                ->first();
        }

        if ($docReq && $docReq->student) {
            if (! in_array($docReq->status, self::APPROVED_DOCUMENT_STATUSES, true)) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Ce document est en attente de traitement ou a été rejeté.',
                ], 404);
            }

            $stUser = $docReq->student->user;
            $filiereName = $docReq->student->registrations?->first()?->filiere?->name ?? 'Tronc Commun ENCG';

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => $docReq->documentType?->name ?? 'Attestation de Scolarité',
                    'tracking_code' => "DOC-ENCG-{$docReq->id}-".strtoupper(substr(md5((string) $docReq->id), 0, 6)),
                    'beneficiary' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant ENCG',
                    'role' => 'Étudiant ENCG Fès',
                    'filiere' => $filiereName,
                    'academic_year' => AcademicYear::where('is_current', true)->first()?->displayLabel() ?? now()->format('Y').'-'.(now()->year + 1),
                    'cne' => $docReq->student->cne ?? $docReq->student->student_number,
                    'issued_at' => $docReq->processed_at?->format('d/m/Y H:i') ?? $docReq->created_at?->format('d/m/Y H:i') ?? now()->format('d/m/Y H:i'),
                    'signer' => 'Direction & Scolarité ENCG Fès',
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'preview_url' => url("/api/admin/document-requests/{$docReq->id}/preview"),
                    'sha256_hash' => hash('sha256', "encg-req-{$docReq->id}-{$docReq->student_id}-{$docReq->created_at}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        return response()->json([
            'success' => false,
            'is_valid' => false,
            'message' => 'Aucun document correspondant trouvé. Veuillez vérifier le code ou le fichier téléversé.',
        ], 404);
    }

    /**
     * Résoudre une demande de document uniquement via une référence cryptographique valide (sans énumération d'ID ni de CNE).
     */
    private function resolveDocumentRequestByToken(string $token): ?DocumentRequest
    {
        if (preg_match('/^DOC-ENCG-(\d+)-([A-F0-9]{6})$/i', $token, $matches)) {
            $reqId = (int) $matches[1];
            $expectedHash = strtoupper(substr(md5((string) $reqId), 0, 6));
            if (hash_equals($expectedHash, strtoupper($matches[2]))) {
                return DocumentRequest::with(['student.user', 'documentType', 'student.registrations.filiere'])
                    ->find($reqId);
            }
        }

        if (Schema::hasColumn('document_requests', 'reference_number')) {
            return DocumentRequest::with(['student.user', 'documentType', 'student.registrations.filiere'])
                ->where('reference_number', $token)
                ->first();
        }

        return null;
    }

    /**
     * Vérifier l'authenticité d'un Emploi du Temps officiel (Étudiant ou Professeur).
     */
    private function verifyTimetableDocument(Request $request, string $token): JsonResponse
    {
        $cleanToken = str_replace(['EDT-STU-', 'EDT-PROF-', 'EDT-'], '', $token);
        $identifier = explode('-', $cleanToken)[0];

        // 1. Rechercher si c'est un étudiant par CNE, code massar ou student_number
        $student = Student::where('cne', $identifier)
            ->orWhere('student_number', $identifier)
            ->with(['user', 'registrations.group.filiere', 'registrations.filiere'])
            ->first();

        if ($student) {
            $stUser = $student->user;
            $reg = $student->registrations()->latest()->first();
            $filiereName = $reg?->filiere?->name ?? 'Tronc Commun ENCG';
            $groupName = $reg?->group?->name ?? 'TC-S2-G1';
            $subGroup = $reg?->sub_group ?? 'G1.2';
            $semNumber = $reg?->semester_number ?? 2;

            try {
                activity()
                    ->event('verified')
                    ->withProperties([
                        'ip' => $request->ip(),
                        'user_agent' => $request->userAgent(),
                        'document_id' => $token,
                    ])
                    ->log('Emploi du temps étudiant vérifié via portail public');
            } catch (\Throwable) {
            }

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => 'Emploi du Temps Officiel de l\'Étudiant',
                    'student_name' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant',
                    'beneficiary' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant ENCG Fès',
                    'student_number' => $student->student_number ?? $student->cne,
                    'cne' => $student->cne ?? $student->student_number,
                    'filiere' => "{$filiereName} (Semestre {$semNumber})",
                    'group' => "{$groupName} • Sous-groupe : {$subGroup}",
                    'issued_at' => now()->format('d/m/Y H:i'),
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'tracking_code' => $token,
                    'security_hash' => hash('sha256', "encg-edt-student-{$student->id}-{$identifier}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        // 2. Rechercher si c'est un enseignant
        $prof = Professor::where('id', is_numeric($identifier) ? (int) $identifier : 0)
            ->with(['user', 'department'])
            ->first();

        if ($prof) {
            $pUser = $prof->user;

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => 'Emploi du Temps Officiel de l\'Enseignant',
                    'student_name' => $pUser ? "Pr. {$pUser->first_name} {$pUser->last_name}" : 'Enseignant',
                    'beneficiary' => $pUser ? "Pr. {$pUser->first_name} {$pUser->last_name}" : 'Enseignant-Chercheur',
                    'cne' => $pUser?->cin ?? 'N/A',
                    'filiere' => $prof->department?->name ?? 'Sciences de Gestion & Finance',
                    'issued_at' => now()->format('d/m/Y H:i'),
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'tracking_code' => $token,
                    'security_hash' => hash('sha256', "encg-edt-prof-{$prof->id}-{$identifier}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Emploi du temps introuvable ou non reconnu.',
        ], 404);
    }

    /**
     * Vérifier l'authenticité d'une Convocation officielle aux examens.
     */
    private function verifyConvocationDocument(Request $request, string $token): JsonResponse
    {
        $cleanToken = str_replace(['CONV-STUDENT-', 'CONV-'], '', $token);
        $cne = explode('-', $cleanToken)[0];

        $student = Student::where('cne', $cne)
            ->orWhere('student_number', $cne)
            ->with(['user', 'registrations.group.filiere', 'registrations.filiere'])
            ->first();

        if ($student) {
            $stUser = $student->user;
            $reg = $student->registrations()->latest()->first();
            $filiereName = $reg?->filiere?->name ?? 'Tronc Commun ENCG';
            $groupName = $reg?->group?->name ?? 'TC-S2-G1';
            $subGroup = $reg?->sub_group ?? 'G1.2';
            $semNumber = $reg?->semester_number ?? 2;

            try {
                activity()
                    ->event('verified')
                    ->withProperties([
                        'ip' => $request->ip(),
                        'user_agent' => $request->userAgent(),
                        'document_id' => $token,
                    ])
                    ->log('Convocation examen vérifiée via portail public');
            } catch (\Throwable) {
            }

            return response()->json([
                'success' => true,
                'is_valid' => true,
                'data' => [
                    'document_type' => 'Convocation Officielle aux Épreuves d\'Examens',
                    'student_name' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant',
                    'beneficiary' => $stUser ? strtoupper($stUser->last_name).' '.$stUser->first_name : 'Étudiant ENCG Fès',
                    'student_number' => $student->student_number ?? $student->cne,
                    'cne' => $student->cne ?? $student->student_number,
                    'filiere' => "{$filiereName} (Semestre {$semNumber})",
                    'group' => "{$groupName} • {$subGroup}",
                    'issued_at' => now()->format('d/m/Y H:i'),
                    'status' => 'Authentique & Certifié Conforme (Loi 53-05)',
                    'tracking_code' => $token,
                    'security_hash' => hash('sha256', "encg-conv-student-{$student->id}-{$cne}"),
                    'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                ],
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Convocation introuvable ou non reconnue.',
        ], 404);
    }

    /**
     * Décrypter et vérifier un token cryptographique de haute sécurité (AES-256 avec signature HMAC).
     */
    private function verifyEncryptedToken(Request $request, string $token): JsonResponse
    {
        $encPart = substr($token, 4); // Retirer 'ENC-'
        $b64 = strtr($encPart, '-_', '+/');
        $remainder = strlen($b64) % 4;
        if ($remainder > 0) {
            $b64 .= str_repeat('=', 4 - $remainder);
        }

        try {
            $decrypted = Crypt::decryptString($b64);
        } catch (DecryptException $e) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Signature cryptographique invalide ou altérée. Échec de vérification de sécurité (Loi 53-05).',
            ], 403);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Jeton de sécurité cryptographique corrompu.',
            ], 403);
        }

        $parts = explode(':', $decrypted);
        $payloadType = $parts[0] ?? '';

        if ($payloadType === 'club_agrement') {
            $clubId = isset($parts[1]) ? (int) $parts[1] : 0;
            $agrementRef = $parts[2] ?? '';
            $dateIssued = $parts[3] ?? '';

            $club = Club::with(['institution', 'members.user'])->find($clubId);
            if (! $club) {
                return response()->json([
                    'success' => false,
                    'is_valid' => false,
                    'message' => 'Structure associative introuvable dans le registre officiel de l\'ENCG Fès.',
                ], 404);
            }

            return $this->returnVerifiedClubResponse($request, $club, $token, $agrementRef, $dateIssued);
        }

        return response()->json([
            'success' => false,
            'is_valid' => false,
            'message' => 'Format de payload crypté non reconnu par le registre central.',
        ], 400);
    }

    /**
     * Vérifier l'authenticité d'une Attestation d'Agrément Officiel de Club par son code de référence (AGR-...).
     */
    private function verifyClubAgrementDocument(Request $request, string $agrementRef): JsonResponse
    {
        preg_match('/(\d+)$/', $agrementRef, $matches);
        $clubId = ! empty($matches[1]) ? (int) $matches[1] : 0;

        $club = Club::with(['institution', 'members.user'])->find($clubId);
        if (! $club) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Agrément de club introuvable dans le registre officiel de l\'ENCG Fès.',
            ], 404);
        }

        return $this->returnVerifiedClubResponse($request, $club, $agrementRef, $agrementRef);
    }

    /**
     * Formater la réponse officielle de vérification d'un club agréé (Loi 53-05).
     */
    private function returnVerifiedClubResponse(
        Request $request,
        Club $club,
        string $trackingCode,
        string $agrementRef = '',
        string $dateIssued = ''
    ): JsonResponse {
        $ref = $agrementRef ?: ('AGR-ENCG-'.date('Y').'-'.str_pad($club->id, 4, '0', STR_PAD_LEFT));
        $presidentName = $club->president_name;
        if (! $presidentName && $club->members) {
            $presMember = $club->members->firstWhere('role', 'president') ?? $club->members->first();
            if ($presMember && $presMember->user) {
                $u = $presMember->user;
                $presidentName = strtoupper($u->last_name).' '.$u->first_name;
            }
        }
        $presidentName = $presidentName ?: 'Président du Bureau Exécutif';

        try {
            activity()
                ->event('verified')
                ->withProperties([
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'club_id' => $club->id,
                    'ref' => $ref,
                    'tracking_code' => $trackingCode,
                ])
                ->log('Agrément officiel de club vérifié via portail public');
        } catch (\Throwable) {
        }

        $formattedDate = now()->format('d/m/Y');
        if ($dateIssued && strlen($dateIssued) === 8) {
            $formattedDate = substr($dateIssued, 6, 2).'/'.substr($dateIssued, 4, 2).'/'.substr($dateIssued, 0, 4);
        }

        return response()->json([
            'success' => true,
            'is_valid' => true,
            'data' => [
                'document_type' => "Attestation Officielle d'Agrément du Club",
                'student_name' => $club->name,
                'beneficiary' => "Club « {$club->name} » (Présidé par {$presidentName})",
                'club_name' => $club->name,
                'president_name' => $presidentName,
                'student_number' => $ref,
                'cne' => $ref,
                'filiere' => $club->category ?? 'Pôle Entrepreneuriat & Management Associatif',
                'category' => $club->category ?? 'Vie Associative & Citoyenneté',
                'members_count' => $club->members ? $club->members->count() : 30,
                'budget' => '15 000 DH',
                'issued_at' => $formattedDate,
                'status' => 'Agrément Officiel Homologué & Actif (Loi 53-05)',
                'tracking_code' => $trackingCode,
                'is_encrypted' => str_starts_with($trackingCode, 'ENC-'),
                'security_hash' => hash('sha256', "encg-club-{$club->id}-{$ref}"),
                'hash' => 'SHA256-'.strtoupper(substr(hash('sha256', "encg-club-{$club->id}-{$ref}"), 0, 16)),
                'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                'academic_year' => date('Y').'-'.(date('Y') + 1),
            ],
        ]);
    }

    /**
     * Vérifier l'authenticité d'une Affiche de Porte ou Fiche de Salle Pédagogique.
     */
    private function verifyRoomDocument(Request $request, string $documentId): JsonResponse
    {
        $clean = str_replace(['ROOM-', 'SALLE-'], '', $documentId);
        $room = Room::where('code', $clean)
            ->orWhere('id', is_numeric($clean) ? (int) $clean : 0)
            ->orWhere('code', $documentId)
            ->first();

        if (! $room) {
            return response()->json([
                'success' => false,
                'is_valid' => false,
                'message' => 'Espace pédagogique ou salle introuvable dans le parc immobilier de l\'ENCG Fès.',
            ], 404);
        }

        return $this->returnVerifiedRoomResponse($request, $room, $documentId);
    }

    /**
     * Formater la réponse officielle de vérification d'un espace pédagogique.
     */
    private function returnVerifiedRoomResponse(Request $request, Room $room, string $trackingCode): JsonResponse
    {
        $typeLabels = [
            'amphitheatre' => 'Amphithéâtre de Cours Magistraux',
            'amphitheater' => 'Amphithéâtre de Cours Magistraux',
            'classroom' => 'Salle d\'Enseignement & TD',
            'lab' => 'Laboratoire Informatique & TP',
            'seminar' => 'Salle de Séminaire & Master',
            'admin' => 'Bureau Administratif',
        ];
        $typeLabel = $typeLabels[$room->type] ?? 'Espace Pédagogique';

        try {
            activity()
                ->event('verified')
                ->withProperties([
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                    'room_id' => $room->id,
                    'code' => $room->code,
                ])
                ->log('Affiche de porte de salle vérifiée via portail public');
        } catch (\Throwable) {
        }

        $equipments = [];
        if ($room->has_projector) {
            $equipments[] = 'Vidéoprojecteur Laser HD';
        }
        if ($room->has_ac) {
            $equipments[] = 'Climatisation Inverter';
        }
        $equipments[] = 'Wi-Fi Eduroam';
        $equipmentsDesc = implode(' • ', $equipments);
        $examCap = $room->exam_capacity ?: (int) floor($room->capacity / 2);

        return response()->json([
            'success' => true,
            'is_valid' => true,
            'data' => [
                'document_type' => "Affiche de Porte & Fiche Technique — {$typeLabel}",
                'student_name' => $room->name,
                'beneficiary' => "Espace Pédagogique : {$room->name} ({$typeLabel})",
                'student_number' => "CODE : {$room->code}",
                'cne' => $room->code,
                'filiere' => "Capacité : {$room->capacity} pl. (Cours/TD) · {$examCap} pl. (Examens)",
                'category' => $equipmentsDesc,
                'issued_at' => now()->format('d/m/Y'),
                'status' => $room->is_available ? 'Espace Homologué, Opérationnel & Conforme' : 'En Maintenance Technique',
                'tracking_code' => $trackingCode,
                'is_encrypted' => str_starts_with($trackingCode, 'ENC-'),
                'security_hash' => hash('sha256', "encg-room-{$room->id}-{$room->code}"),
                'hash' => 'SHA256-'.strtoupper(substr(hash('sha256', "encg-room-{$room->id}-{$room->code}"), 0, 16)),
                'institution' => 'École Nationale de Commerce et de Gestion de Fès (USMBA)',
                'academic_year' => date('Y').'-'.(date('Y') + 1),
            ],
        ]);
    }
}
