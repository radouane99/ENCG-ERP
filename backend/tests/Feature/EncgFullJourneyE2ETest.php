<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\DocumentType;
use App\Models\Filiere;
use App\Models\Professor;
use App\Models\Student;
use App\Models\StudentCard;
use App\Models\StudentPathway;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class EncgFullJourneyE2ETest extends TestCase
{
    use RefreshDatabase;

    public function test_student_card_and_universal_public_qr_verification_journey(): void
    {
        $year = AcademicYear::firstOrCreate(
            ['label' => '2026-2027'],
            [
                'institution_id' => 1,
                'start_year' => 2026,
                'end_year' => 2027,
                'start_date' => '2026-09-01',
                'end_date' => '2027-07-31',
                'is_current' => true,
            ]
        );
        $filiere = Filiere::firstOrCreate(
            ['code' => 'TC'],
            ['institution_id' => 1, 'name' => 'Tronc Commun', 'type' => 'grande_ecole', 'duration_years' => 5, 'is_active' => true]
        );

        $studentUser = User::factory()->create([
            'institution_id' => 1,
            'is_active' => true,
            'first_name' => 'Salma',
            'last_name' => 'Benjelloun',
            'cin' => 'CD778899',
        ]);
        $studentUser->assignRole(Role::findOrCreate('student', 'sanctum'));

        $student = Student::create([
            'institution_id' => 1,
            'user_id' => $studentUser->id,
            'student_number' => 'APG-2026-901',
            'cne' => 'N130990011',
            'first_name_ar' => 'سلمى',
            'last_name_ar' => 'بنجلون',
            'academic_email' => 'salma.benjelloun@usmba.ac.ma',
            'gender' => 'F',
            'status' => 'active',
        ]);

        StudentPathway::create([
            'student_id' => $student->id,
            'filiere_id' => $filiere->id,
            'academic_year_id' => $year->id,
            'current_semester' => 1,
            'is_current' => true,
        ]);

        $token = 'ENCG-CARD-'.Str::upper(Str::random(12));
        StudentCard::create([
            'student_id' => $studentUser->id,
            'card_number' => 'ENCG-2026-901',
            'qr_token' => $token,
            'academic_year' => '2026-2027',
            'status' => 'active',
            'expires_at' => now()->addYear(),
        ]);

        // 1. Student accesses personal dashboard stats
        Sanctum::actingAs($studentUser);
        $this->getJson('/api/dashboard/student/stats')
            ->assertOk()
            ->assertJsonPath('success', true);

        // 2. Public verifier checks student card QR code via Universal Verify
        $verify = $this->postJson('/api/documents/universal-verify', ['code' => $token]);
        $verify->assertOk()
            ->assertJsonPath('is_valid', true)
            ->assertJsonPath('data.digital_identifier', 'ENCG-2026-901')
            ->assertJsonPath('data.cne', 'N130990011');
    }

    public function test_permanent_vs_vacataire_strict_legal_document_segregation(): void
    {
        // Vacataire teacher
        $vacUser = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $vacUser->assignRole(Role::findOrCreate('vacataire', 'sanctum'));
        Professor::create([
            'institution_id' => 1,
            'user_id' => $vacUser->id,
            'contract_type' => 'vacataire',
            'is_active' => true,
        ]);

        Sanctum::actingAs($vacUser);

        // Vacataire MUST receive 403 on Permanent civil-servant documents
        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_travail',
            'purpose' => 'Banque',
        ])->assertStatus(403);

        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_salaire',
            'purpose' => 'Crédit',
        ])->assertStatus(403);

        // Vacataire CAN request Attestation d'Heures de Vacation & IGR 17%
        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_vacation',
            'purpose' => 'Justification heures S1',
        ])->assertSuccessful();

        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_igr_vacation',
            'purpose' => 'Déclaration fiscale CGI Art. 73-II-F',
        ])->assertSuccessful();

        // Permanent professor
        $permUser = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $permUser->assignRole(Role::findOrCreate('professor', 'sanctum'));
        Professor::create([
            'institution_id' => 1,
            'user_id' => $permUser->id,
            'contract_type' => 'permanent',
            'is_active' => true,
        ]);

        Sanctum::actingAs($permUser);

        // Permanent professor MUST receive 403 on Vacataire-only documents
        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_vacation',
            'purpose' => 'Test',
        ])->assertStatus(403);

        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_igr_vacation',
            'purpose' => 'Test',
        ])->assertStatus(403);

        // Permanent professor CAN request Attestation de Travail
        $this->postJson('/api/professor-portal/documents', [
            'document_type' => 'attestation_travail',
            'purpose' => 'Dossier administratif',
        ])->assertSuccessful();
    }

    public function test_admin_guichet_and_pilotage_endpoints_work_end_to_end(): void
    {
        $admin = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $admin->assignRole(Role::findOrCreate('admin', 'sanctum'));
        Sanctum::actingAs($admin);

        DocumentType::firstOrCreate(
            ['code' => 'ATT_SCOL'],
            [
                'name' => 'Attestation de Scolarité',
                'view_name' => 'pdf.attestation_scolarite',
                'is_active' => true,
            ]
        );

        $this->getJson('/api/dashboard/stats?refresh=1')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->getJson('/api/dashboard/pilotage/metrics')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['success', 'data' => ['kpis', 'charts']]);
    }

    public function test_codebase_never_uses_mail_raw_for_resend_compatibility(): void
    {
        $violations = [];
        foreach (File::allFiles(app_path()) as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }
            $lines = file($file->getPathname()) ?: [];
            foreach ($lines as $idx => $line) {
                $trimmed = ltrim($line);
                if (str_starts_with($trimmed, '*') || str_starts_with($trimmed, '//')) {
                    continue;
                }
                if (str_contains($line, 'Mail::raw(')) {
                    $violations[] = $file->getRelativePathname().':'.($idx + 1);
                }
            }
        }

        $this->assertSame([], $violations, 'Mail::raw() is forbidden with Resend transport.');
    }
}
