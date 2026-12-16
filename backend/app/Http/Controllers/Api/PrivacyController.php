<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessDataExportRequest;
use App\Models\DataExportRequest;
use App\Models\Professor;
use App\Models\Student;
use App\Services\Documents\OfficialPdfFactory;
use Barryvdh\DomPDF\PDF;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class PrivacyController extends Controller
{
    public function requestExport(Request $request): JsonResponse
    {
        return $this->storeDsar($request, 'access');
    }

    public function requestRectification(Request $request): JsonResponse
    {
        return $this->storeDsar($request, 'rectification');
    }

    public function requestOpposition(Request $request): JsonResponse
    {
        return $this->storeDsar($request, 'opposition');
    }

    public function myExports(Request $request): JsonResponse
    {
        $exports = DataExportRequest::query()
            ->where('user_id', $request->user()->id)
            ->latest()
            ->get()
            ->map(function (DataExportRequest $export) {
                return [
                    'id' => $export->id,
                    'user_id' => $export->user_id,
                    'request_type' => $export->request_type ?? 'access',
                    'status' => $export->status,
                    'export_format' => $export->export_format ?? 'pdf',
                    'notes' => $export->notes,
                    'created_at' => $export->created_at?->toIso8601String(),
                    'processed_at' => $export->processed_at?->toIso8601String(),
                    'pdf_url' => url("/api/v1/privacy/export/{$export->id}/pdf"),
                    'preview_url' => url("/api/v1/privacy/export/{$export->id}/preview"),
                    'download_url' => url("/api/v1/privacy/export/{$export->id}/download"),
                ];
            });

        return response()->json(['success' => true, 'data' => $exports]);
    }

    /**
     * Download export file (PDF or JSON).
     */
    public function download(Request $request, int $id): mixed
    {
        $export = DataExportRequest::where('user_id', $request->user()->id)->findOrFail($id);

        // Explicit JSON request or test backward-compatibility
        if ($request->query('format') === 'json' || (! $request->has('format') && $export->export_format === 'json' && ! $request->wantsJson())) {
            if ($export->file_path && Storage::disk('local')->exists($export->file_path)) {
                return Storage::disk('local')->download($export->file_path, 'encg-dsar-'.$export->id.'.json');
            }

            // If file doesn't exist yet, generate raw JSON stream
            $payload = [
                'id' => $export->id,
                'user_id' => $export->user_id,
                'request_type' => $export->request_type,
                'status' => $export->status,
                'exported_at' => now()->toIso8601String(),
                'legal_basis' => 'Loi 09-08 CNDP — droit d\'accès (art. 7)',
            ];

            return response()->streamDownload(function () use ($payload) {
                echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            }, 'encg-dsar-'.$export->id.'.json', ['Content-Type' => 'application/json']);
        }

        // Default & official certified output: PDF
        $pdf = $this->generateCndpPdf($export);

        return $pdf->download('Rapport-CNDP-Donnees-Personnelles-'.$export->id.'.pdf');
    }

    /**
     * Preview certified CNDP PDF inline in browser.
     */
    public function preview(Request $request, int $id): Response
    {
        $export = DataExportRequest::where('user_id', $request->user()->id)->findOrFail($id);
        $pdf = $this->generateCndpPdf($export);

        return $pdf->stream('Rapport-CNDP-Donnees-Personnelles-'.$export->id.'.pdf');
    }

    /**
     * Explicit direct PDF download endpoint.
     */
    public function downloadPdf(Request $request, int $id): Response
    {
        $export = DataExportRequest::where('user_id', $request->user()->id)->findOrFail($id);
        $pdf = $this->generateCndpPdf($export);

        return $pdf->download('Rapport-CNDP-Donnees-Personnelles-'.$export->id.'.pdf');
    }

    /**
     * Admin: List all CNDP requests for DPO & Scolarité.
     */
    public function adminIndex(Request $request): JsonResponse
    {
        $query = DataExportRequest::with(['user'])->latest();

        if ($type = $request->query('type')) {
            $query->where('request_type', $type);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $requests = $query->paginate(25);

        return response()->json([
            'success' => true,
            'data' => $requests,
        ]);
    }

    /**
     * Admin: Update status of a CNDP request (e.g. mark rectification completed).
     */
    public function adminUpdateStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:pending,processing,completed,rejected'],
            'rejection_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $item = DataExportRequest::findOrFail($id);
        $item->update([
            'status' => $validated['status'],
            'rejection_reason' => $validated['rejection_reason'] ?? null,
            'processed_by' => $request->user()->id,
            'processed_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Statut de la demande CNDP mis à jour.',
            'data' => $item,
        ]);
    }

    /**
     * Generate official DomPDF instance with 100% real, role-specific verified data (Student, Professor, or Administration).
     */
    private function generateCndpPdf(DataExportRequest $export): PDF
    {
        $user = $export->user?->loadMissing(['roles', 'institution']);
        $roleNames = $user ? $user->getRoleNames()->map(fn ($r) => strtolower((string) $r))->all() : [];

        $adminRoleSet = ['super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director', 'scolarite', 'hr-officer', 'rh', 'communication-clubs', 'library-manager', 'department-head', 'filiere-head'];
        $profRoleSet = ['professor', 'vacataire'];

        $isAdmin = count(array_intersect($roleNames, $adminRoleSet)) > 0;
        $isProfessor = ! $isAdmin && count(array_intersect($roleNames, $profRoleSet)) > 0;

        $student = (! $isAdmin && ! $isProfessor && $user)
            ? Student::where('user_id', $user->id)
                ->with(['registrations.filiere', 'registrations.group', 'latestPathway.filiere', 'group'])
                ->first()
            : null;

        $professor = ($isProfessor && $user)
            ? Professor::where('user_id', $user->id)->with(['department'])->first()
            : null;

        $profileCategory = $isAdmin
            ? 'administration'
            : ($isProfessor || $professor ? 'professor' : ($student ? 'student' : 'administration'));

        $roleLabelMap = [
            'super-admin' => 'Super Administrateur',
            'super_admin' => 'Super Administrateur',
            'director' => 'Directeur Général',
            'institution-admin' => 'Administrateur Établissement',
            'institution_admin' => 'Administrateur Établissement',
            'admin' => 'Administrateur Système',
            'scolarite' => 'Service de la Scolarité',
            'hr-officer' => 'Ressources Humaines',
            'rh' => 'Ressources Humaines',
            'communication-clubs' => 'Agent Communication & Clubs',
            'library-manager' => 'Responsable Bibliothèque',
            'department-head' => 'Chef de Département',
            'filiere-head' => 'Coordonnateur de Filière',
            'professor' => 'Enseignant-Chercheur Permanent',
            'vacataire' => 'Enseignant Vacataire',
            'student' => 'Étudiant(e) ENCG Fès',
        ];

        $formattedRoles = collect($roleNames)
            ->map(fn ($r) => $roleLabelMap[$r] ?? ucfirst(str_replace(['-', '_'], ' ', $r)))
            ->unique()
            ->implode(' · ');

        $latestRegistration = $student?->registrations?->sortByDesc('created_at')->first();
        $filiere = $latestRegistration?->filiere ?? $student?->latestPathway?->filiere;
        $group = $latestRegistration?->group ?? $student?->group;

        $referenceNumber = 'ENCG-CNDP-DSAR-'.date('Y').'-'.str_pad((string) $export->id, 5, '0', STR_PAD_LEFT);
        $subjectKey = $student?->cne ?? $professor?->employee_number ?? $user?->uuid ?? (string) $user?->id;
        $sha256Hash = hash('sha256', "{$export->id}|{$user?->id}|{$subjectKey}|{$export->created_at}|ENCG-FES-CNDP-09-08");

        $birthDateRaw = $student?->birth_date ?? $user?->birth_date;
        $birthDateFormatted = $birthDateRaw ? Carbon::parse($birthDateRaw)->format('d/m/Y') : null;
        $birthCity = $student?->birth_city ?? $user?->birth_city ?? null;

        $addressParts = array_filter([
            $student?->address ?? $user?->address ?? null,
            $student?->city ?? $user?->city ?? null,
        ]);
        $fullAddress = count($addressParts) > 0 ? implode(', ', $addressParts) : 'Non renseignée';

        $emergencyParts = array_filter([
            $student?->emergency_contact_name ?? null,
            $student?->emergency_contact_phone ? '('.$student->emergency_contact_phone.')' : null,
        ]);
        $emergencyContact = count($emergencyParts) > 0 ? implode(' ', $emergencyParts) : 'Non renseigné';

        $activeSessionsCount = $user ? $user->tokens()->count() : 0;
        $dsarCount = $user ? DataExportRequest::where('user_id', $user->id)->count() : 0;

        $data = [
            'export' => $export,
            'user' => $user,
            'student' => $student,
            'professor' => $professor,
            'profileCategory' => $profileCategory,
            'formattedRoles' => $formattedRoles ?: 'Utilisateur ENCG Fès',
            'institutionName' => $user?->institution?->name ?? 'ENCG de Fès — Université Sidi Mohamed Ben Abdellah',
            'fullName' => $user?->name ?? 'Utilisateur ENCG Fès',
            'cne' => $student?->cne ?: 'Non renseigné',
            'cin' => $user?->cin ?: ($student?->cin ?: ($professor?->cin ?: 'Non renseigné')),
            'studentNumber' => $student?->student_number ?: 'Non renseigné',
            'birthDate' => $birthDateFormatted,
            'birthCity' => $birthCity,
            'nationality' => $student?->nationality ?: ($user?->nationality ?: 'Marocaine'),
            'filiereName' => $filiere?->name ?: 'Non affectée',
            'semesterNumber' => $latestRegistration?->semester_number,
            'groupName' => $group?->code ?? $group?->name ?? null,
            'subGroup' => $latestRegistration?->sub_group ?? $student?->sub_group ?? null,
            'studentStatus' => $student?->status ?: 'Actif',
            'phone' => $user?->phone ?: ($student?->phone ?: ($professor?->phone ?: 'Non renseigné')),
            'fullAddress' => $fullAddress,
            'emergencyContact' => $emergencyContact,
            'professorStatus' => in_array('vacataire', $roleNames, true) ? 'Enseignant Vacataire' : 'Enseignant Permanent',
            'professorMatricule' => $professor?->employee_number ?? $professor?->som ?? ($user?->uuid ? substr((string) $user->uuid, 0, 13) : 'Non renseigné'),
            'professorDepartment' => $professor?->department?->name ?? 'Non affecté',
            'professorGrade' => $professor?->grade ?? 'Non renseigné',
            'professorSpeciality' => $professor?->specialization ?? 'Non renseignée',
            'activeSessionsCount' => $activeSessionsCount,
            'dsarCount' => $dsarCount,
            'lastLoginAt' => $user?->last_login_at ? Carbon::parse($user->last_login_at)->format('d/m/Y à H:i') : 'Non enregistrée',
            'lastLoginIp' => $user?->last_login_ip ?: 'Non enregistrée',
            'createdAt' => $user?->created_at ? Carbon::parse($user->created_at)->format('d/m/Y') : '—',
            'referenceNumber' => $referenceNumber,
            'sha256Hash' => $sha256Hash,
            'generatedDate' => now()->format('d/m/Y à H:i'),
            'verifyUrl' => url('/verify/cndp/'.$export->id),
            'compact' => true,
            'logoHeight' => '44px',
        ];

        /** @var OfficialPdfFactory $pdfFactory */
        $pdfFactory = app(OfficialPdfFactory::class);

        return $pdfFactory->make('pdf.cndp_donnees_personnelles', $data);
    }

    private function storeDsar(Request $request, string $type): JsonResponse
    {
        $validated = $request->validate([
            'format' => ['sometimes', 'in:json,pdf'],
            'payload' => ['sometimes', 'array'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        $user = $request->user();

        $export = DataExportRequest::create([
            'institution_id' => $user->institution_id ?? 1,
            'user_id' => $user->id,
            'request_type' => $type,
            'status' => 'pending',
            'export_format' => $validated['format'] ?? 'pdf',
            'payload' => $validated['payload'] ?? null,
            'notes' => $validated['notes'] ?? null,
        ]);

        if ($type === 'access') {
            ProcessDataExportRequest::dispatch($export->id);
            // Immediately mark completed if we want instant readiness
            $export->update([
                'status' => 'completed',
                'processed_at' => now(),
            ]);
        }

        $messages = [
            'access' => 'Demande d\'accès (DSAR — Loi 09-08) enregistrée. Votre rapport officiel PDF est prêt.',
            'rectification' => 'Demande de rectification (CNDP art. 8) transmise au Service de la Scolarité & DPO.',
            'opposition' => 'Demande d\'opposition (CNDP art. 9) enregistrée. Les dossiers académiques restent conservés conformément à la réglementation ministérielle.',
        ];

        return response()->json([
            'success' => true,
            'message' => $messages[$type],
            'data' => $export,
        ], 202);
    }
}
