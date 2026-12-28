<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\BookCopy;
use App\Models\DocumentRequest;
use App\Models\DocumentType;
use App\Models\Filiere;
use App\Models\Institution;
use App\Models\Module;
use App\Models\User;
use App\Services\Academic\ExamPolicyService;
use App\Services\Core\WorkflowPolicyService;
use App\Services\DocumentRequestService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class WorkflowPolicyGovernanceTest extends TestCase
{
    use RefreshDatabase;

    private Institution $institution;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        WorkflowPolicyService::clearCache();

        $this->institution = Institution::firstOrCreate(
            ['id' => 1],
            ['name' => 'ENCG Fès', 'code' => 'ENCGFES', 'slug' => 'encg-fes-wf-policy']
        );
        $this->ensureAcademicYear(['institution_id' => $this->institution->id]);

        $adminRole = Role::firstOrCreate(['name' => 'institution-admin', 'guard_name' => 'sanctum']);
        $this->admin = User::factory()->create(['institution_id' => $this->institution->id]);
        $this->admin->assignRole($adminRole);
    }

    public function test_non_admin_roles_are_strictly_forbidden(): void
    {
        $nonAdminRoles = [
            'scolarite',
            'department-head',
            'professor',
            'student',
            'library-manager',
            'hr-officer',
        ];

        foreach ($nonAdminRoles as $roleName) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'sanctum']);
            $user = User::factory()->create(['institution_id' => $this->institution->id]);
            $user->assignRole($role);
            Sanctum::actingAs($user);

            $this->getJson('/api/admin/workflow-policies')->assertForbidden();
            $this->putJson('/api/admin/workflow-policies/library', ['default_loan_days' => 21])->assertForbidden();
            $this->putJson('/api/admin/workflow-policies', ['library' => ['default_loan_days' => 21]])->assertForbidden();
            $this->postJson('/api/admin/workflow-policies/reset')->assertForbidden();
        }
    }

    public function test_admin_can_get_update_and_reset_sections(): void
    {
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/admin/workflow-policies')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.deliberation_grades.validation_threshold', 10)
            ->assertJsonPath('data.library.default_loan_days', 14)
            ->assertJsonPath('meta.cgi_igr_rate_locked', 17);

        $this->putJson('/api/admin/workflow-policies/library', [
            'max_active_loans_per_student' => 6,
            'default_loan_days' => 30,
        ])
            ->assertOk()
            ->assertJsonPath('section_data.max_active_loans_per_student', 6)
            ->assertJsonPath('section_data.default_loan_days', 30);

        $this->getJson('/api/admin/workflow-policies')
            ->assertOk()
            ->assertJsonPath('data.library.max_active_loans_per_student', 6)
            ->assertJsonPath('data.library.default_loan_days', 30);

        // Single-section reset
        $this->postJson('/api/admin/workflow-policies/reset', ['section' => 'library'])
            ->assertOk()
            ->assertJsonPath('data.library.max_active_loans_per_student', 3)
            ->assertJsonPath('data.library.default_loan_days', 14);
    }

    public function test_cgi_igr_withholding_rate_cannot_be_altered(): void
    {
        Sanctum::actingAs($this->admin);

        $this->putJson('/api/admin/workflow-policies/hr_vacataires_clubs', [
            'default_vacataire_hourly_rate' => 450,
            'cgi_igr_rate_locked' => 5,
            'igr_rate' => 0,
        ])
            ->assertOk()
            ->assertJsonPath('section_data.default_vacataire_hourly_rate', 450)
            ->assertJsonPath('section_data.cgi_igr_rate_locked', 17)
            ->assertJsonPath('meta.cgi_igr_rate_locked', 17);

        $this->assertSame(
            17,
            app(WorkflowPolicyService::class)->getSection('hr_vacataires_clubs', $this->institution->id)['cgi_igr_rate_locked']
        );
    }

    public function test_exams_section_stays_synchronized_with_exam_policy_service(): void
    {
        Sanctum::actingAs($this->admin);

        $this->putJson('/api/admin/workflow-policies/exams', [
            'room_capacity_ratio' => 75,
            'proctors_per_room' => 2,
        ])
            ->assertOk()
            ->assertJsonPath('section_data.room_capacity_ratio', 75)
            ->assertJsonPath('section_data.proctors_per_room', 2);

        $examPolicy = app(ExamPolicyService::class)->get($this->institution->id);
        $this->assertSame(75, $examPolicy['room_capacity_ratio']);
        $this->assertSame(2, $examPolicy['proctors_per_room']);
    }

    public function test_library_policy_enforces_max_loans_and_default_due_date(): void
    {
        Sanctum::actingAs($this->admin);

        $this->putJson('/api/admin/workflow-policies/library', [
            'max_active_loans_per_student' => 1,
            'default_loan_days' => 21,
        ])->assertOk();

        $borrower = User::factory()->create(['institution_id' => $this->institution->id]);

        $book1 = Book::create([
            'institution_id' => $this->institution->id,
            'title' => 'Contrôle de Gestion',
            'isbn' => '978-0000000001',
            'author' => 'Auteur 1',
            'category' => 'Gestion',
            'total_copies' => 2,
            'available_copies' => 2,
        ]);
        BookCopy::create([
            'book_id' => $book1->id,
            'barcode' => 'BC-WF-001',
            'condition' => 'good',
            'is_available' => true,
        ]);

        $book2 = Book::create([
            'institution_id' => $this->institution->id,
            'title' => 'Fiscalité Marocaine',
            'isbn' => '978-0000000002',
            'author' => 'Auteur 2',
            'category' => 'Droit',
            'total_copies' => 2,
            'available_copies' => 2,
        ]);
        BookCopy::create([
            'book_id' => $book2->id,
            'barcode' => 'BC-WF-002',
            'condition' => 'good',
            'is_available' => true,
        ]);

        $first = $this->postJson('/api/admin/library/borrowings', [
            'user_id' => $borrower->id,
            'book_id' => $book1->id,
        ])->assertCreated();

        $dueDate = Carbon::parse($first->json('data.due_date'))->toDateString();
        $this->assertSame(now()->addDays(21)->toDateString(), $dueDate);

        // Second concurrent loan must be blocked because max_active_loans_per_student = 1
        $this->postJson('/api/admin/library/borrowings', [
            'user_id' => $borrower->id,
            'book_id' => $book2->id,
        ])->assertStatus(422);
    }

    public function test_deliberation_default_appeal_window_applies_on_grade_publish(): void
    {
        Sanctum::actingAs($this->admin);

        $this->putJson('/api/admin/workflow-policies/deliberation_grades', [
            'default_appeal_window_hours' => 72,
        ])->assertOk();

        $filiere = Filiere::create([
            'name' => 'Audit',
            'code' => 'AUD-WF',
            'type' => 'grande_ecole',
            'duration_years' => 5,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);
        $module = Module::create([
            'name' => 'Audit Interne',
            'code' => 'M-AUD-WF',
            'filiere_id' => $filiere->id,
            'semester_number' => 5,
            'coefficient' => 1,
            'credit_hours' => 40,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);
        $year = $this->ensureAcademicYear(['institution_id' => $this->institution->id]);
        $assessment = $this->createTestAssessment([
            'module_id' => $module->id,
            'academic_year_id' => $year->id,
            'type' => 'exam',
            'weight' => 100,
            'date' => now()->toDateString(),
        ]);

        $resp = $this->postJson('/api/admin/grade-publications', [
            'assessment_id' => $assessment->id,
        ])->assertOk();

        $pub = DB::table('grade_publications')->find($resp->json('publication.id'));
        $diffHours = Carbon::parse($pub->published_at)->diffInHours(Carbon::parse($pub->appeals_until));
        $this->assertEqualsWithDelta(72, $diffHours, 1);
    }

    public function test_guichet_max_pending_requests_policy_is_enforced(): void
    {
        Sanctum::actingAs($this->admin);

        $this->putJson('/api/admin/workflow-policies/guichet_documents', [
            'max_pending_requests_per_student' => 1,
        ])->assertOk();

        $student = $this->makeTestStudent([
            'institution_id' => $this->institution->id,
            'cne' => 'N998877665',
        ]);

        $type1 = DocumentType::create([
            'name' => 'Attestation de Scolarité',
            'code' => 'ATT_SCOL_WF',
            'view_name' => 'documents.attestation_scolarite',
            'is_active' => true,
        ]);
        $type2 = DocumentType::create([
            'name' => 'Relevé de Notes',
            'code' => 'REL_NOTES_WF',
            'view_name' => 'documents.transcript',
            'is_active' => true,
        ]);

        DocumentRequest::create([
            'student_id' => $student->id,
            'document_type_id' => $type1->id,
            'status' => 'pending',
            'requested_at' => now(),
        ]);

        $this->expectException(ValidationException::class);
        app(DocumentRequestService::class)->checkEligibility($student, $type2);
    }
}
