<?php

namespace Tests\Feature;

use App\Models\Institution;
use App\Models\Student;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class Scolarite360Test extends TestCase
{
    use RefreshDatabase;

    private function actingAdmin(): User
    {
        $admin = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $admin->assignRole(Role::findOrCreate('admin', 'sanctum'));
        Sanctum::actingAs($admin);

        return $admin;
    }

    private function createStudent(string $cne = 'N147102858'): Student
    {
        $user = User::factory()->create([
            'institution_id' => 1,
            'is_active' => true,
            'first_name' => 'Moncef',
            'last_name' => 'Aaasim',
            'email' => 'moncef@gmail.com',
            'cin' => 'CD465665',
        ]);

        return Student::create([
            'institution_id' => 1,
            'user_id' => $user->id,
            'student_number' => 'APG-'.rand(10000, 99999),
            'cne' => $cne,
            'gender' => 'M',
        ]);
    }

    public function test_director_stamp_can_be_configured_only_by_admin_or_director(): void
    {
        Storage::fake('public');
        Institution::findOrFail(1);

        $studentUser = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $studentUser->assignRole(Role::findOrCreate('student', 'sanctum'));
        Sanctum::actingAs($studentUser);
        $this->postJson('/api/admin/director-stamp', ['director_name' => 'Test'])->assertForbidden();

        $this->actingAdmin();
        $this->postJson('/api/admin/director-stamp', [
            'director_name' => 'Pr. EDDAKIR ABDELLATIF',
            'director_title' => 'Le Directeur',
        ])
            ->assertOk()
            ->assertJsonPath('data.director_name', 'Pr. EDDAKIR ABDELLATIF');

        $this->getJson('/api/admin/director-stamp')
            ->assertOk()
            ->assertJsonPath('data.director_name', 'Pr. EDDAKIR ABDELLATIF');
    }

    public function test_dossier_withdrawal_lifecycle_and_return(): void
    {
        $this->actingAdmin();
        $this->createStudent('N147102858');

        $created = $this->postJson('/api/admin/dossier-withdrawals', [
            'student_cne' => 'N147102858',
            'type' => 'provisional',
            'document_type' => 'bac_original',
            'reason' => 'Dossier bourse / légalisation',
            'expected_return_at' => now()->addDays(7)->toDateString(),
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'out');

        $id = $created->json('data.id');

        $this->getJson('/api/admin/dossier-withdrawals')
            ->assertOk()
            ->assertJsonPath('stats.out', 1);

        $this->patchJson("/api/admin/dossier-withdrawals/{$id}/return")
            ->assertOk()
            ->assertJsonPath('data.status', 'returned');
    }

    public function test_atomic_academic_email_import_rejects_all_if_one_row_invalid_and_updates_when_valid(): void
    {
        $this->actingAdmin();
        $student = $this->createStudent('N136171198');

        $invalidCsv = UploadedFile::fake()->createWithContent(
            'emails_bad.csv',
            "CNE,EMAIL_ACADEMIQUE\nN136171198,hatim@usmba.ac.ma\nN999999999,unknown@usmba.ac.ma\n"
        );
        $this->post('/api/admin/students/import-academic-emails', ['file' => $invalidCsv], ['Accept' => 'application/json'])
            ->assertStatus(422);
        $this->assertNull($student->fresh()->academic_email);

        $validCsv = UploadedFile::fake()->createWithContent(
            'emails_ok.csv',
            "CNE,EMAIL_ACADEMIQUE\nN136171198,hatim.elbouchikhi@usmba.ac.ma\n"
        );
        $this->post('/api/admin/students/import-academic-emails', ['file' => $validCsv], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('updated', 1);

        $this->assertSame('hatim.elbouchikhi@usmba.ac.ma', $student->fresh()->academic_email);
        $this->assertSame('moncef@gmail.com', $student->fresh()->email);
    }

    public function test_enote_decisions_csv_import_updates_students(): void
    {
        $this->actingAdmin();
        $student = $this->createStudent('S132319775');

        $csv = UploadedFile::fake()->createWithContent(
            'enote.csv',
            "CNE,DECISION\nS132319775,Admis\n"
        );

        $this->post('/api/admin/reinscriptions/import-enote', ['file' => $csv], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('updated', 1);

        $this->assertSame('Admis', $student->fresh()->enote_decision);
    }
}
