<?php

namespace Tests\Feature;

use App\Models\DocumentRequest;
use App\Models\Filiere;
use App\Models\Institution;
use App\Models\StudentRegistration;
use App\Models\User;
use App\Services\Core\SignatureDelegationService;
use App\Services\DocumentRequestService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class OperationsSuiteGovernanceTest extends TestCase
{
    use RefreshDatabase;

    private Institution $institution;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->institution = Institution::firstOrCreate(
            ['id' => 1],
            ['name' => 'ENCG Fès', 'code' => 'ENCGFES', 'slug' => 'encg-fes-ops-suite']
        );
        $this->ensureAcademicYear(['institution_id' => $this->institution->id])->update(['is_current' => true, 'is_locked' => false]);

        $adminRole = Role::firstOrCreate(['name' => 'institution-admin', 'guard_name' => 'sanctum']);
        $this->admin = User::factory()->create(['institution_id' => $this->institution->id]);
        $this->admin->assignRole($adminRole);
    }

    public function test_non_admin_roles_receive_403_across_all_5_modules(): void
    {
        foreach (['scolarite', 'professor', 'student'] as $roleName) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'sanctum']);
            $user = User::factory()->create(['institution_id' => $this->institution->id]);
            $user->assignRole($role);
            Sanctum::actingAs($user);

            $this->getJson('/api/admin/delegations')->assertForbidden();
            $this->postJson('/api/admin/delegations', [])->assertForbidden();

            $this->getJson('/api/admin/official-templates')->assertForbidden();
            $this->putJson('/api/admin/official-templates/pdf_official_footer', ['body' => 'Test'])->assertForbidden();

            $this->getJson('/api/admin/targeted-announcements')->assertForbidden();
            $this->postJson('/api/admin/targeted-announcements', [])->assertForbidden();

            $this->getJson('/api/admin/guichet-services')->assertForbidden();
            $this->postJson('/api/admin/guichet-services', [])->assertForbidden();

            $this->getJson('/api/admin/rentree-checklist')->assertForbidden();
            $this->postJson('/api/admin/rentree-checklist/dispatch-subgroups')->assertForbidden();
        }
    }

    public function test_signature_delegation_lifecycle_and_expiration(): void
    {
        Sanctum::actingAs($this->admin);

        $profRole = Role::firstOrCreate(['name' => 'professor', 'guard_name' => 'sanctum']);
        $deputy = User::factory()->create([
            'institution_id' => $this->institution->id,
            'name' => 'Pr. Adjoint Test',
        ]);
        $deputy->assignRole($profRole);

        // Active delegation
        $created = $this->postJson('/api/admin/delegations', [
            'delegate_user_id' => $deputy->id,
            'delegator_title' => 'Le Directeur',
            'delegate_title' => 'Le Directeur Adjoint',
            'scope' => 'all',
            'starts_at' => now()->subDay()->toDateString(),
            'ends_at' => now()->addDays(3)->toDateString(),
            'reason' => 'Mission officielle',
        ])->assertCreated();

        $delegationId = $created->json('data.id');
        $resolved = app(SignatureDelegationService::class)->resolveActiveSignatory($this->institution->id, 'documents_guichet');
        $this->assertTrue($resolved['is_delegated']);
        $this->assertStringContainsString('P/Le Directeur et par délégation', $resolved['signatory_title']);
        $this->assertSame('Pr. Adjoint Test', $resolved['signatory_name']);

        // Revoke -> reverts to default
        $this->postJson("/api/admin/delegations/{$delegationId}/revoke")->assertOk();
        $reverted = app(SignatureDelegationService::class)->resolveActiveSignatory($this->institution->id, 'documents_guichet');
        $this->assertFalse($reverted['is_delegated']);

        // Expired delegation stays inactive
        $this->postJson('/api/admin/delegations', [
            'delegate_user_id' => $deputy->id,
            'scope' => 'all',
            'starts_at' => now()->subDays(10)->toDateString(),
            'ends_at' => now()->subDays(2)->toDateString(),
        ])->assertCreated();
        $afterExpired = app(SignatureDelegationService::class)->resolveActiveSignatory($this->institution->id, 'all');
        $this->assertFalse($afterExpired['is_delegated']);
    }

    public function test_official_templates_update_safe_preview_and_reset(): void
    {
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/admin/official-templates')
            ->assertOk()
            ->assertJsonCount(7, 'data');

        $customBody = 'Attestation officielle pour {{etudiant}} ({{cne}}) — {{ 1 + 1 }}';
        $this->putJson('/api/admin/official-templates/pdf_attestation_purpose', [
            'body' => $customBody,
        ])
            ->assertOk()
            ->assertJsonPath('template.is_customized', true);

        $preview = $this->postJson('/api/admin/official-templates/pdf_attestation_purpose/preview', [
            'body' => $customBody,
        ])->assertOk()->json('data.body');

        $this->assertStringContainsString('SALMA BENJELLOUN', $preview);
        $this->assertStringContainsString('N138045912', $preview);
        // Safe literal interpolation never evaluates expressions
        $this->assertStringContainsString('{{ 1 + 1 }}', $preview);

        $this->postJson('/api/admin/official-templates/reset', ['key' => 'pdf_attestation_purpose'])
            ->assertOk();

        $all = collect($this->getJson('/api/admin/official-templates')->json('data'))->keyBy('key');
        $this->assertFalse($all->get('pdf_attestation_purpose')['is_customized']);
    }

    public function test_targeted_announcements_filter_acknowledge_track_and_export_csv(): void
    {
        Sanctum::actingAs($this->admin);
        $year = $this->ensureAcademicYear(['institution_id' => $this->institution->id]);

        $filiereA = Filiere::create([
            'name' => 'GFC',
            'code' => 'GFC-ANN',
            'type' => 'grande_ecole',
            'duration_years' => 5,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);
        $filiereB = Filiere::create([
            'name' => 'ACG',
            'code' => 'ACG-ANN',
            'type' => 'grande_ecole',
            'duration_years' => 5,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);

        $studentA = $this->makeTestStudent(['institution_id' => $this->institution->id, 'cne' => 'N111111111']);
        $studentB = $this->makeTestStudent(['institution_id' => $this->institution->id, 'cne' => 'N222222222']);

        StudentRegistration::create([
            'student_id' => $studentA->id,
            'filiere_id' => $filiereA->id,
            'academic_year_id' => $year->id,
            'semester_number' => 5,
            'registration_type' => 'normal',
            'status' => 'active',
        ]);
        StudentRegistration::create([
            'student_id' => $studentB->id,
            'filiere_id' => $filiereB->id,
            'academic_year_id' => $year->id,
            'semester_number' => 5,
            'registration_type' => 'normal',
            'status' => 'active',
        ]);

        $ann = $this->postJson('/api/admin/targeted-announcements', [
            'title' => 'Note importante GFC',
            'body' => 'Veuillez confirmer la lecture de cette note officielle.',
            'priority' => 'urgent',
            'audience_type' => 'filiere',
            'filiere_id' => $filiereA->id,
            'require_acknowledgment' => true,
        ])->assertCreated();

        $annId = $ann->json('data.id');

        // Student B (ACG) must NOT see it
        Sanctum::actingAs($studentB->user);
        $this->getJson('/api/targeted-announcements/pending')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Student A (GFC) MUST see it
        Sanctum::actingAs($studentA->user);
        $this->getJson('/api/targeted-announcements/pending')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $annId);

        // Before ack, admin CSV export contains student A
        Sanctum::actingAs($this->admin);
        $csvRes = $this->get("/api/admin/targeted-announcements/{$annId}/export-unread-csv");
        $csvRes->assertOk();
        $this->assertStringContainsString('text/csv', (string) $csvRes->headers->get('content-type'));

        // Student A acknowledges
        Sanctum::actingAs($studentA->user);
        $this->postJson("/api/targeted-announcements/{$annId}/acknowledge")->assertOk();
        $this->getJson('/api/targeted-announcements/pending')->assertOk()->assertJsonCount(0, 'data');

        // Tracking shows 1 read / 0 unread
        Sanctum::actingAs($this->admin);
        $this->getJson("/api/admin/targeted-announcements/{$annId}/tracking")
            ->assertOk()
            ->assertJsonPath('data.announcement.acknowledged_count', 1)
            ->assertJsonPath('data.announcement.unread_count', 0);
    }

    public function test_dynamic_guichet_service_creation_exposure_and_custom_pdf(): void
    {
        Storage::fake('private');
        Sanctum::actingAs($this->admin);

        $created = $this->postJson('/api/admin/guichet-services', [
            'name' => 'Attestation de Classement',
            'code' => 'ATT_CLASSEMENT',
            'fee_amount' => 0,
            'sla_hours' => 72,
            'validator_role' => 'director',
            'required_attachments' => ['Copie CIN (PDF/JPG)'],
            'requires_motif' => true,
            'custom_body_template' => 'Classement certifié pour {{etudiant}} ({{cne}}) en {{annee}}.',
        ])->assertCreated();

        $typeId = (int) $created->json('data.id');

        // Exposed immediately on student catalog endpoint with zero-code metadata
        $catalog = collect($this->getJson('/api/document-types')->assertOk()->json('data'))->keyBy('id');
        $this->assertTrue($catalog->has($typeId));
        $this->assertSame(72, $catalog->get($typeId)['sla_hours']);
        $this->assertSame(['Copie CIN (PDF/JPG)'], $catalog->get($typeId)['required_attachments']);

        // Toggle active -> inactive -> active
        $this->patchJson("/api/admin/guichet-services/{$typeId}/toggle")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);
        $this->patchJson("/api/admin/guichet-services/{$typeId}/toggle")
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        // Generates real PDF using custom_guichet_document.blade.php
        $student = $this->makeTestStudent(['institution_id' => $this->institution->id, 'cne' => 'N555444333']);
        $docReq = DocumentRequest::create([
            'student_id' => $student->id,
            'document_type_id' => $typeId,
            'status' => 'approved',
            'requested_at' => now(),
            'admin_notes' => ['motif' => 'Dossier de bourse'],
        ]);

        $generated = app(DocumentRequestService::class)->generateDocumentPdf($docReq);
        Storage::disk('private')->assertExists($generated->file_path);
    }

    public function test_rentree_checklist_status_official_dates_and_reinscription_toggle(): void
    {
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/admin/rentree-checklist')
            ->assertOk()
            ->assertJsonCount(6, 'data.steps')
            ->assertJsonPath('data.total_count', 6);

        $this->postJson('/api/admin/rentree-checklist/official-dates', [
            'cours_start' => '15 Septembre 2026',
            'td_tp_start' => '22 Septembre 2026',
        ])->assertOk();

        $this->postJson('/api/admin/rentree-checklist/toggle-reinscriptions', [
            'is_open' => true,
        ])->assertOk();

        $steps = collect($this->getJson('/api/admin/rentree-checklist')->assertOk()->json('data.steps'))->keyBy('key');
        $this->assertTrue($steps->get('academic_year')['done']);
        $this->assertTrue($steps->get('official_dates')['done']);
        $this->assertTrue($steps->get('reinscriptions')['done']);
    }
}
