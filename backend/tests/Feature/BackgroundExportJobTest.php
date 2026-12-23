<?php

namespace Tests\Feature;

use App\Jobs\RunExportJob;
use App\Models\DocumentType;
use App\Models\ExportJob;
use App\Models\Filiere;
use App\Models\Institution;
use App\Models\Student;
use App\Models\StudentPathway;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class BackgroundExportJobTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Filiere $filiere;

    protected function setUp(): void
    {
        parent::setUp();

        $institution = Institution::firstOrCreate(
            ['id' => 1],
            ['name' => 'ENCG Fès', 'code' => 'ENCGFES', 'slug' => 'encg-fes-export-test']
        );
        $year = $this->ensureAcademicYear(['institution_id' => $institution->id]);

        $this->filiere = Filiere::firstOrCreate(
            ['code' => 'GFC-EXP'],
            ['name' => 'Gestion Financière', 'type' => 'grande_ecole', 'duration_years' => 5, 'institution_id' => $institution->id, 'is_active' => true]
        );

        $adminRole = Role::firstOrCreate(['name' => 'institution-admin', 'guard_name' => 'sanctum']);
        $this->admin = User::factory()->create(['institution_id' => $institution->id]);
        $this->admin->assignRole($adminRole);

        $studentUser = User::factory()->create([
            'first_name' => 'Yasmine', 'last_name' => 'Alaoui', 'institution_id' => $institution->id,
        ]);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'student_number' => 'ENCG-2026-EXP01',
            'cne' => 'N140007788',
            'gender' => 'female',
            'status' => 'active',
            'institution_id' => $institution->id,
        ]);
        StudentPathway::create([
            'student_id' => $student->id,
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $year->id,
            'current_semester' => 1,
            'is_current' => true,
        ]);

        DocumentType::firstOrCreate(
            ['code' => 'ATT_SCOL'],
            ['name' => 'Attestation de Scolarité', 'view_name' => 'documents.attestation_scolarite', 'is_active' => true]
        );
    }

    public function test_async_bulk_export_is_queued_and_returns_202(): void
    {
        Queue::fake();
        Sanctum::actingAs($this->admin);

        $response = $this->getJson("/api/admin/students/bulk-export-zip?async=1&document_type=ATT_SCOL&filiere_id={$this->filiere->id}");

        $response->assertStatus(202)
            ->assertJsonPath('data.status', ExportJob::STATUS_QUEUED)
            ->assertJsonPath('data.total', 1);

        Queue::assertPushed(RunExportJob::class);
        $this->assertDatabaseHas('export_jobs', ['user_id' => $this->admin->id, 'type' => ExportJob::TYPE_DOCUMENTS_ZIP]);
    }

    public function test_background_export_completes_and_only_owner_can_download(): void
    {
        Queue::fake();
        Sanctum::actingAs($this->admin);

        $uuid = $this->getJson("/api/admin/students/bulk-export-zip?async=1&document_type=ATT_SCOL&filiere_id={$this->filiere->id}")
            ->assertStatus(202)
            ->json('data.id');

        $export = ExportJob::where('uuid', $uuid)->firstOrFail();
        app()->call([new RunExportJob($export->id), 'handle']);

        $export->refresh();
        $this->assertSame(ExportJob::STATUS_COMPLETED, $export->status, (string) $export->error);
        $this->assertSame(1, $export->progress);
        $this->assertTrue(Storage::disk(ExportJob::DISK)->exists($export->file_path));

        $this->getJson("/api/export-jobs/{$uuid}")
            ->assertOk()
            ->assertJsonPath('data.status', ExportJob::STATUS_COMPLETED)
            ->assertJsonPath('data.percent', 100);

        $download = $this->get("/api/export-jobs/{$uuid}/download");
        $download->assertOk();
        $this->assertStringContainsString('zip', (string) $download->headers->get('Content-Type'));

        // Another staff member cannot see or download someone else's export.
        $other = User::factory()->create(['institution_id' => $this->admin->institution_id]);
        $other->assignRole('institution-admin');
        Sanctum::actingAs($other);
        $this->getJson("/api/export-jobs/{$uuid}")->assertNotFound();
        $this->get("/api/export-jobs/{$uuid}/download")->assertNotFound();

        Storage::disk(ExportJob::DISK)->delete($export->file_path);
    }
}
