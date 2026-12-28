<?php

namespace App\Services\Academic;

use App\Models\Internship;
use App\Models\InternshipDocument;
use App\Models\Professor;
use App\Services\Core\WorkflowPolicyService;
use App\Support\InternshipAccess;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class InternshipService
{
    /**
     * Submit a new internship application.
     */
    public function submitApplication(array $data, int $studentId): Internship
    {
        $data['student_id'] = $studentId;
        $data['status'] = 'pending';

        return Internship::create($data);
    }

    /**
     * Upload an internship document (e.g. final report).
     */
    public function uploadDocument(int $internshipId, string $documentType, UploadedFile $file): InternshipDocument
    {
        return DB::transaction(function () use ($internshipId, $documentType, $file) {
            $document = InternshipDocument::create(['internship_id' => $internshipId, 'document_type' => $documentType, 'status' => 'pending']);
            $document->addMedia($file)->toMediaCollection('internship_documents', 'private');

            return $document;
        });
    }

    /**
     * Validate an internship application (Admin).
     */
    public function validateInternship(int $internshipId, string $status, ?int $professorSupervisorId = null): Internship
    {
        return DB::transaction(function () use ($internshipId, $status, $professorSupervisorId) {
            $stage = Internship::whereKey($internshipId)->lockForUpdate()->firstOrFail();
            abort_unless(auth()->user() && InternshipAccess::staff(auth()->user()), 403);
            InternshipAccess::stage(auth()->user(), $stage);
            abort_unless(in_array($stage->status->value, ['pending', 'validated', 'active'], true), 409, 'Stage déjà clôturé ou annulé.');
            if ($professorSupervisorId) {
                Professor::where('institution_id', $stage->student->institution_id)->findOrFail($professorSupervisorId);
            }
            if ($status === 'approved') {
                $policy = app(WorkflowPolicyService::class)->getSection('internships_pfe', (int) $stage->student->institution_id);
                $requireInsurance = (bool) ($policy['require_insurance_before_validation'] ?? true);
                $requireSchoolSig = (bool) ($policy['require_school_signature_before_validation'] ?? true);

                if ($requireInsurance) {
                    abort_unless($stage->insurance_verified, 422, 'Vérifiez l’assurance avant la validation pédagogique.');
                }
                if ($requireSchoolSig) {
                    abort_unless($stage->school_signed_by && in_array($stage->convention_status, ['school_signed', 'active'], true), 422, 'Visez la convention avant la validation pédagogique.');
                }
                if ($professorSupervisorId && (int) $professorSupervisorId !== (int) $stage->supervisor_id) {
                    $maxSupervised = (int) ($policy['max_students_per_supervisor'] ?? 8);
                    $currentSupervised = Internship::where('supervisor_id', $professorSupervisorId)
                        ->whereIn('status', ['validated', 'active'])
                        ->where('id', '!=', $stage->id)
                        ->count();
                    abort_if($currentSupervised >= $maxSupervised, 422, "Cet encadrant a déjà atteint le quota maximal de {$maxSupervised} stage(s) actif(s).");
                }
                $stage->status = $stage->convention_status === 'active' ? 'active' : 'validated';
                if ($professorSupervisorId) {
                    $stage->supervisor_id = $professorSupervisorId;
                }
            } else {
                $stage->status = 'cancelled';
                $stage->convention_status = 'cancelled';
                $stage->company_token_hash = null;
            }
            $stage->save();
            activity()->causedBy(auth()->user())->performedOn($stage)->log('internship_reviewed');

            return $stage;
        });
    }
}
