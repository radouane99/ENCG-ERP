<?php

namespace Tests\Feature;

use App\Jobs\BulkApproveDocumentRequestsJob;
use App\Models\DocumentRequest;
use App\Models\DocumentType;
use App\Models\Institution;
use App\Models\Professor;
use App\Models\ProfessorDocumentRequest;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Verifies Moroccan CGI vacataire/permanent document segregation (403 guards),
 * PDF disk cache hit/miss behavior, and Guichet bulk approval job.
 */
class ProfessorDocumentSegregationAndBulkApproveTest extends TestCase
{
    use RefreshDatabase;

    private Institution $institution;

    private User $permanentUser;

    private User $vacataireUser;

    private User $adminUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->institution = Institution::firstOrCreate(
            ['id' => 1],
            ['name' => 'ENCG Fès', 'code' => 'ENCGFES', 'slug' => 'encg-fes-segregation-test']
        );
        $this->ensureAcademicYear(['institution_id' => $this->institution->id]);

        $profRole = Role::firstOrCreate(['name' => 'professor', 'guard_name' => 'sanctum']);
        $vacRole = Role::firstOrCreate(['name' => 'vacataire', 'guard_name' => 'sanctum']);
        $adminRole = Role::firstOrCreate(['name' => 'institution-admin', 'guard_name' => 'sanctum']);

        $this->permanentUser = User::factory()->create([
            'first_name' => 'Karim',
            'last_name' => 'Bennani',
            'institution_id' => $this->institution->id,
        ]);
        $this->permanentUser->assignRole($profRole);
        Professor::create([
            'user_id' => $this->permanentUser->id,
            'institution_id' => $this->institution->id,
            'employee_number' => 'PROF-PERM-001',
            'contract_type' => 'permanent',
        ]);

        $this->vacataireUser = User::factory()->create([
            'first_name' => 'Nadia',
            'last_name' => 'Tazi',
            'institution_id' => $this->institution->id,
        ]);
        $this->vacataireUser->assignRole($vacRole);
        Professor::create([
            'user_id' => $this->vacataireUser->id,
            'institution_id' => $this->institution->id,
            'employee_number' => 'PROF-VAC-001',
            'contract_type' => 'vacataire',
        ]);

        $this->adminUser = User::factory()->create([
            'institution_id' => $this->institution->id,
        ]);
        $this->adminUser->assignRole($adminRole);
    }

    public function test_vacataire_is_forbidden_from_downloading_permanent_documents(): void
    {
        $doc = ProfessorDocumentRequest::create([
            'user_id' => $this->vacataireUser->id,
            'document_type' => 'attestation_travail',
            'purpose' => 'Dossier administratif',
            'status' => 'ready',
            'tracking_code' => 'DOC-VAC-BLOCK-01',
        ]);

        Sanctum::actingAs($this->vacataireUser);
        $this->get("/api/professor-portal/documents/{$doc->id}/pdf")->assertForbidden();
    }

    public function test_permanent_professor_is_forbidden_from_downloading_vacation_documents(): void
    {
        $doc = ProfessorDocumentRequest::create([
            'user_id' => $this->permanentUser->id,
            'document_type' => 'attestation_igr_vacation',
            'purpose' => 'Déclaration fiscale',
            'status' => 'ready',
            'tracking_code' => 'DOC-PERM-BLOCK-01',
        ]);

        Sanctum::actingAs($this->permanentUser);
        $this->get("/api/professor-portal/documents/{$doc->id}/pdf")->assertForbidden();
    }

    public function test_vacataire_can_download_igr_vacation_pdf_and_second_call_hits_disk_cache(): void
    {
        $doc = ProfessorDocumentRequest::create([
            'user_id' => $this->vacataireUser->id,
            'document_type' => 'attestation_igr_vacation',
            'purpose' => 'Déclaration IGR',
            'status' => 'ready',
            'tracking_code' => 'DOC-VAC-IGR-'.uniqid(),
        ]);

        Sanctum::actingAs($this->vacataireUser);

        $first = $this->get("/api/professor-portal/documents/{$doc->id}/pdf");
        $first->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $first->headers->get('Content-Type'));
        $this->assertSame('MISS', $first->headers->get('X-PDF-Cache'));

        $second = $this->get("/api/professor-portal/documents/{$doc->id}/pdf");
        $second->assertOk();
        $this->assertSame('HIT', $second->headers->get('X-PDF-Cache'));
    }

    public function test_guichet_bulk_approve_queues_and_approves_student_and_professor_requests(): void
    {
        Queue::fake();

        $studentUser = User::factory()->create([
            'first_name' => 'Omar',
            'last_name' => 'Idrissi',
            'institution_id' => $this->institution->id,
        ]);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'student_number' => 'ENCG-2026-BLK01',
            'cne' => 'N150009911',
            'gender' => 'male',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);
        $docType = DocumentType::firstOrCreate(
            ['code' => 'ATT_SCOL'],
            ['name' => 'Attestation de Scolarité', 'view_name' => 'documents.attestation_scolarite', 'is_active' => true]
        );
        $studentReq = DocumentRequest::create([
            'student_id' => $student->id,
            'document_type_id' => $docType->id,
            'status' => 'pending',
            'requested_at' => now(),
        ]);
        $profReq = ProfessorDocumentRequest::create([
            'user_id' => $this->permanentUser->id,
            'document_type' => 'attestation_travail',
            'purpose' => 'Dossier bancaire',
            'status' => 'pending',
            'tracking_code' => 'DOC-BULK-PROF-01',
        ]);

        Sanctum::actingAs($this->adminUser);
        $response = $this->postJson('/api/admin/document-requests/bulk-approve', [
            'student_ids' => [$studentReq->id],
            'professor_ids' => [$profReq->id],
        ]);

        $response->assertStatus(202)
            ->assertJsonPath('queued', true)
            ->assertJsonPath('count', 2);

        Queue::assertPushed(BulkApproveDocumentRequestsJob::class);

        // Execute the job synchronously and verify both requests became ready
        app()->call([new BulkApproveDocumentRequestsJob(
            $this->adminUser->id,
            $this->institution->id,
            [$studentReq->id],
            [$profReq->id],
        ), 'handle']);

        $this->assertSame('ready', $studentReq->fresh()->status);
        $this->assertSame('ready', $profReq->fresh()->status);
    }
}
