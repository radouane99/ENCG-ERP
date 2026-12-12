<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Filiere;
use App\Models\Institution;
use App\Models\Student;
use App\Models\StudentCard;
use App\Models\StudentPathway;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Permission;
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

    public function test_student_update_persists_arabic_names_academic_email_and_first_enrollment_year(): void
    {
        $admin = $this->actingAdmin();
        $perm = Permission::findOrCreate('students.edit', 'sanctum');
        $admin->givePermissionTo($perm);

        $student = $this->createStudent('N144400111');

        $this->putJson("/api/students/{$student->uuid}", [
            'first_name_ar' => 'منصف',
            'last_name_ar' => 'عاصم',
            'academic_email' => 'moncef.aaasim@usmba.ac.ma',
            'first_enrollment_year' => '2024-2025',
        ])
            ->assertOk()
            ->assertJsonPath('data.first_name_ar', 'منصف')
            ->assertJsonPath('data.last_name_ar', 'عاصم')
            ->assertJsonPath('data.academic_email', 'moncef.aaasim@usmba.ac.ma')
            ->assertJsonPath('data.first_enrollment_year', '2024-2025');

        $fresh = $student->fresh();
        $this->assertSame('منصف', $fresh->first_name_ar);
        $this->assertSame('عاصم', $fresh->last_name_ar);
        $this->assertSame('moncef.aaasim@usmba.ac.ma', $fresh->academic_email);
        $this->assertSame('2024-2025', $fresh->first_enrollment_year);
    }

    public function test_student_cards_index_returns_dynamic_7_cell_enrollment_history_and_global_stats(): void
    {
        $this->actingAdmin();
        $student = $this->createStudent('N145500222');

        $y1 = AcademicYear::create([
            'institution_id' => 1,
            'label' => '2024-2025',
            'start_year' => 2024,
            'end_year' => 2025,
            'start_date' => '2024-09-01',
            'end_date' => '2025-07-31',
            'is_current' => false,
        ]);
        $y2 = AcademicYear::create([
            'institution_id' => 1,
            'label' => '2026-2027',
            'start_year' => 2026,
            'end_year' => 2027,
            'start_date' => '2026-09-01',
            'end_date' => '2027-07-31',
            'is_current' => true,
        ]);

        $filiereAp = Filiere::create([
            'institution_id' => 1,
            'code' => 'TC',
            'name' => 'Tronc Commun (AP)',
            'type' => 'grande_ecole',
            'duration_years' => 2,
        ]);
        $filiereDencg = Filiere::create([
            'institution_id' => 1,
            'code' => 'GFC',
            'name' => 'Gestion Financière et Comptable',
            'type' => 'grande_ecole',
            'duration_years' => 3,
        ]);

        StudentPathway::create([
            'student_id' => $student->id,
            'filiere_id' => $filiereAp->id,
            'academic_year_id' => $y1->id,
            'current_semester' => 1,
            'is_current' => false,
        ]);
        StudentPathway::create([
            'student_id' => $student->id,
            'filiere_id' => $filiereDencg->id,
            'academic_year_id' => $y2->id,
            'current_semester' => 6,
            'is_current' => true,
        ]);

        StudentCard::create([
            'student_id' => $student->user_id,
            'card_number' => 'ENCG-2026-00042',
            'qr_token' => 'CARD-HIST-TEST-001',
            'academic_year' => '2026-2027',
            'status' => 'active',
            'expires_at' => now()->addYear(),
        ]);

        $response = $this->getJson('/api/student-cards')
            ->assertOk()
            ->assertJsonPath('stats.total_students', 1)
            ->assertJsonPath('stats.active_count', 1);

        $history = $response->json('data.0.student.enrollment_history');
        $this->assertCount(1, $history['ap_cells']);
        $this->assertCount(1, $history['dencg_cells']);
        $this->assertSame('TC', $history['ap_cells'][0]['filiere']);
        $this->assertSame('GFC', $history['dencg_cells'][0]['filiere']);
    }

    public function test_universal_verify_validates_student_card_qr_and_totp_and_rejects_invalid(): void
    {
        $student = $this->createStudent('N146600333');
        $card = StudentCard::create([
            'student_id' => $student->user_id,
            'card_number' => 'ENCG-2026-00099',
            'qr_token' => 'CARD-VERIFY-XYZ999',
            'academic_year' => '2026-2027',
            'status' => 'active',
            'expires_at' => now()->addYear(),
        ]);

        // 1. Static QR token
        $this->postJson('/api/documents/universal-verify', [
            'code' => 'CARD-VERIFY-XYZ999',
        ])
            ->assertOk()
            ->assertJsonPath('is_valid', true)
            ->assertJsonPath('data.digital_identifier', 'ENCG-2026-00099')
            ->assertJsonPath('data.cne', 'N146600333');

        // 2. Valid dynamic TOTP token
        $windowNow = (int) floor(time() / 30);
        $validTotp = substr(hash_hmac('sha256', $card->qr_token.'-'.$windowNow, config('app.key', 'encg-erp-secret')), 0, 8);
        $this->postJson('/api/documents/universal-verify', [
            'code' => $card->qr_token.'.'.$validTotp,
        ])
            ->assertOk()
            ->assertJsonPath('is_valid', true);

        // 3. Forged/expired TOTP token
        $this->postJson('/api/documents/universal-verify', [
            'code' => $card->qr_token.'.deadbeef',
        ])
            ->assertStatus(403)
            ->assertJsonPath('is_valid', false);

        // 4. Revoked card
        $card->update(['status' => 'revoked']);
        $this->postJson('/api/documents/universal-verify', [
            'code' => 'CARD-VERIFY-XYZ999',
        ])
            ->assertStatus(403)
            ->assertJsonPath('is_valid', false);
    }

    public function test_calibrated_cr80_student_cards_pdf_batch_export_returns_pdf(): void
    {
        $this->actingAdmin();
        $student = $this->createStudent('N147700444');
        StudentCard::create([
            'student_id' => $student->user_id,
            'card_number' => 'ENCG-2026-00123',
            'qr_token' => 'CARD-PDF-TEST-001',
            'academic_year' => '2026-2027',
            'status' => 'active',
            'expires_at' => now()->addYear(),
        ]);

        // 1. Default direct PVC CR80 landscape duplex (Page 1 = Recto, Page 2 = Verso)
        $response = $this->post('/api/student-cards/export-pdf', [
            'student_ids' => [$student->user_id],
            'print_mode' => 'full',
            'layout' => 'cr80_duplex',
        ]);

        $response->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
        $pdfContent = $response->getContent();
        $this->assertStringStartsWith('%PDF', $pdfContent);
        // Exactly 2 pages (Page 1 Recto, Page 2 Verso) in CR80 landscape dimensions, without A4 footer stamp overlay
        $this->assertSame(2, preg_match_all('/\/Type\s*\/Page\b/', $pdfContent));
        $this->assertStringContainsString('242.65', $pdfContent);
        $this->assertStringNotContainsString('ID PDF :', $pdfContent);

        // 2. A4 landscape cut-sheet layout
        $a4Response = $this->post('/api/student-cards/export-pdf', [
            'student_ids' => [$student->user_id],
            'print_mode' => 'full',
            'layout' => 'a4_sheet',
        ]);
        $a4Response->assertOk();
        $this->assertStringStartsWith('%PDF', $a4Response->getContent());
    }
}
