<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\ExamSeating;
use App\Models\ExamSession;
use App\Models\ExamSurveillance;
use App\Models\Filiere;
use App\Models\Group;
use App\Models\Institution;
use App\Models\Module;
use App\Models\Professor;
use App\Models\Room;
use App\Models\Schedule;
use App\Models\Student;
use App\Models\StudentRegistration;
use App\Models\User;
use App\Services\Academic\ExamSchedulingGuardService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Verifies all 7 timetable & exam intelligence upgrades:
 * 1. Exam PDF disk cache (MISS -> HIT)
 * 2. Student double-booking conflict detection (rattrapage/dettes)
 * 3. Student & Professor Exam ICS export with 1h VALARM reminder
 * 4. Daily overload (>2 exams/day, <30m gap, >6h prof/day)
 * 5. Moroccan national holidays guard
 * 6. Targeted change-diff notifications (Ancien -> Nouveau)
 * 7. Room exam capacity 50% spacing rule
 */
class ExamAndTimetableIntelligenceTest extends TestCase
{
    use RefreshDatabase;

    private Institution $institution;

    private User $admin;

    private Filiere $filiere;

    private Module $module;

    private Room $room;

    private ExamSession $session;

    protected function setUp(): void
    {
        parent::setUp();

        $this->institution = Institution::firstOrCreate(
            ['id' => 1],
            ['name' => 'ENCG Fès', 'code' => 'ENCGFES', 'slug' => 'encg-fes-tt-intel']
        );
        $year = $this->ensureAcademicYear(['institution_id' => $this->institution->id]);

        $adminRole = Role::firstOrCreate(['name' => 'institution-admin', 'guard_name' => 'sanctum']);
        $this->admin = User::factory()->create(['institution_id' => $this->institution->id]);
        $this->admin->assignRole($adminRole);

        $this->filiere = Filiere::create([
            'name' => 'Gestion Financière',
            'code' => 'GFC-TT',
            'type' => 'grande_ecole',
            'duration_years' => 5,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);

        $this->module = Module::create([
            'name' => 'Audit Financier',
            'code' => 'M-AUD-1',
            'filiere_id' => $this->filiere->id,
            'semester_number' => 5,
            'coefficient' => 1,
            'credit_hours' => 40,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);

        $this->room = Room::create([
            'name' => 'Amphi Ibn Khaldoun',
            'code' => 'AMP-IK',
            'capacity' => 100,
            'type' => 'amphitheater',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);

        $semester = $this->makeTestSemester($year->id);

        $this->session = ExamSession::create([
            'name' => 'Session Ordinaire Printemps',
            'type' => 'normale',
            'academic_year_id' => $year->id,
            'semester_id' => $semester->id,
            'institution_id' => $this->institution->id,
            'start_date' => '2026-06-01',
            'end_date' => '2026-06-20',
        ]);
    }

    public function test_room_effective_exam_capacity_uses_50_percent_rule_and_respects_explicit_override(): void
    {
        $this->assertSame(50, $this->room->effectiveExamCapacity());

        $this->room->update(['exam_capacity' => 60]);
        $this->assertSame(60, $this->room->fresh()->effectiveExamCapacity());
    }

    public function test_moroccan_holidays_are_detected_and_blocked(): void
    {
        $guard = app(ExamSchedulingGuardService::class);
        $this->assertSame('Fête du Travail', $guard->holidayOn(Carbon::parse('2026-05-01')));
        $this->assertSame('Manifeste de l’Indépendance', $guard->holidayOn(Carbon::parse('2026-01-11')));
        $this->assertNull($guard->holidayOn(Carbon::parse('2026-06-10')));
    }

    public function test_student_double_booking_and_daily_overload_and_prof_load_are_detected(): void
    {
        $guard = app(ExamSchedulingGuardService::class);
        $groupA = Group::create(['name' => 'G1', 'filiere_id' => $this->filiere->id, 'academic_year_id' => $this->session->academic_year_id, 'semester_number' => 5]);
        $groupB = Group::create(['name' => 'G2-RAT', 'filiere_id' => $this->filiere->id, 'academic_year_id' => $this->session->academic_year_id, 'semester_number' => 5]);

        $studentUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'student_number' => 'ENCG-2026-TT01',
            'cne' => 'N180001122',
            'gender' => 'male',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        // Student is registered in S5 Group A and also S3 Group B (debt/rattrapage across semesters)
        StudentRegistration::create(['student_id' => $student->id, 'group_id' => $groupA->id, 'filiere_id' => $this->filiere->id, 'academic_year_id' => $this->session->academic_year_id, 'semester_number' => 5, 'registration_type' => 'normal']);
        StudentRegistration::create(['student_id' => $student->id, 'group_id' => $groupB->id, 'filiere_id' => $this->filiere->id, 'academic_year_id' => $this->session->academic_year_id, 'semester_number' => 3, 'registration_type' => 'debt']);

        // Exam 1 in Group A at 08:30–10:30
        Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $groupA->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-10',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        // Proposed exam in Group B overlapping at 09:00–11:00 must detect student double-booking
        $conflicts = $guard->detectStudentConflicts(
            Carbon::parse('2026-06-10 09:00'),
            Carbon::parse('2026-06-10 11:00'),
            $groupB->id,
            $this->institution->id
        );
        $this->assertCount(1, $conflicts);
        $this->assertSame($student->id, $conflicts[0]['student_id']);

        // Proposed exam in Group A at 10:45 (only 15 min after 10:30) triggers <30m gap warning
        $overload = $guard->detectDailyOverload(
            Carbon::parse('2026-06-10 10:45'),
            Carbon::parse('2026-06-10 12:45'),
            $groupA->id,
            $this->institution->id
        );
        $this->assertNotEmpty($overload);
        $this->assertStringContainsString('Battement insuffisant', $overload[0]);

        // Professor > 6h/day check on normal schedules
        $prof = $this->makeTestProfessor(['institution_id' => $this->institution->id]);
        Schedule::create([
            'institution_id' => $this->institution->id,
            'semester_id' => $this->session->semester_id,
            'academic_year_id' => $this->session->academic_year_id,
            'module_id' => $this->module->id,
            'professor_id' => $prof->id,
            'professor_type' => Professor::class,
            'room_id' => $this->room->id,
            'group_id' => $groupA->id,
            'day_of_week' => 1,
            'start_time' => '08:30',
            'end_time' => '13:30', // 5 hours
            'session_type' => 'CM',
            'is_active' => true,
        ]);
        $profWarning = $guard->checkProfessorDailyLoad($prof->id, 1, '14:30', '16:30'); // +2h = 7h > 6h
        $this->assertNotNull($profWarning);
        $this->assertStringContainsString('Charge journalière élevée', $profWarning);
    }

    public function test_exam_pdf_disk_cache_and_ics_exports_and_change_diff_notifications(): void
    {
        $group = Group::create(['name' => 'G1', 'filiere_id' => $this->filiere->id, 'academic_year_id' => $this->session->academic_year_id, 'semester_number' => 5]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);
        $profRole = Role::firstOrCreate(['name' => 'professor', 'guard_name' => 'sanctum']);

        $studentUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $studentUser->assignRole($studentRole);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'student_number' => 'ENCG-2026-TT02',
            'cne' => 'N180009988',
            'gender' => 'female',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $profUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $profUser->assignRole($profRole);

        $exam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-12',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        ExamSeating::create([
            'exam_id' => $exam->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 12,
            'status' => 'sent',
            'sent_at' => now(),
        ]);

        ExamSurveillance::create([
            'exam_id' => $exam->id,
            'professor_id' => $profUser->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant',
        ]);

        // 1. Exam Timetable PDF Disk Cache (?refresh=1 -> MISS, repeat -> HIT)
        Sanctum::actingAs($this->admin);
        $firstPdf = $this->get('/api/exams/timetable-pdf?session_type=NORMALE&refresh=1');
        $firstPdf->assertOk();
        $this->assertSame('MISS', $firstPdf->headers->get('X-PDF-Cache'));

        $secondPdf = $this->get('/api/exams/timetable-pdf?session_type=NORMALE');
        $secondPdf->assertOk();
        $this->assertSame('HIT', $secondPdf->headers->get('X-PDF-Cache'));

        // 2. Student Exam ICS export with 1h VALARM reminder
        Sanctum::actingAs($studentUser);
        $studentIcs = $this->get('/api/v1/student-portal/convocations/export-ics');
        $studentIcs->assertOk();
        $this->assertStringContainsString('text/calendar', (string) $studentIcs->headers->get('Content-Type'));
        $this->assertStringContainsString('TRIGGER:-PT60M', (string) $studentIcs->getContent());
        $this->assertStringContainsString('Audit Financier', (string) $studentIcs->getContent());

        // 3. Professor Surveillance ICS export with 1h VALARM reminder
        Sanctum::actingAs($profUser);
        $profIcs = $this->get('/api/professor/surveillances/export-ics');
        $profIcs->assertOk();
        $this->assertStringContainsString('TRIGGER:-PT60M', (string) $profIcs->getContent());

        // 4. Targeted Change Diff Notification (Ancien -> Nouveau)
        $notified = app(ExamSchedulingGuardService::class)->notifyExamChange(
            $exam,
            ['date' => '12/06/2026', 'start_time' => '08:30', 'room' => 'Amphi Ibn Khaldoun'],
            ['date' => '13/06/2026', 'start_time' => '10:30', 'room' => 'Salle B4']
        );
        $this->assertSame(2, $notified); // 1 student + 1 proctor
        $this->assertSame(2, DB::table('notifications')->count());
    }

    public function test_session_readiness_exposes_9_step_metrics_and_student_absence_declaration_preserves_seating_status(): void
    {
        $group = Group::create([
            'name' => 'G1',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);
        $profRole = Role::firstOrCreate(['name' => 'professor', 'guard_name' => 'sanctum']);

        $studentUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $studentUser->assignRole($studentRole);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'student_number' => 'ENCG-2026-ABS01',
            'cne' => 'N190001122',
            'gender' => 'male',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $profUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $profUser->assignRole($profRole);

        $exam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-15',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        $seating = ExamSeating::create([
            'exam_id' => $exam->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 7,
            'status' => 'sent',
            'sent_at' => now(),
        ]);

        ExamSurveillance::create([
            'exam_id' => $exam->id,
            'professor_id' => $profUser->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant',
            'confirmed_at' => now(),
        ]);

        // 1. Admin session readiness returns all new 9-step metrics
        Sanctum::actingAs($this->admin);
        $this->getJson("/api/exam-sessions/{$this->session->id}/readiness")
            ->assertOk()
            ->assertJsonStructure([
                'success',
                'data' => [
                    'session_id',
                    'exams',
                    'confirmed_proctors',
                    'published_grades_exams',
                    'open_appeals',
                    'pending_retakes',
                    'locked_exams',
                ],
            ])
            ->assertJsonPath('data.confirmed_proctors', 1)
            ->assertJsonPath('data.published_grades_exams', 0)
            ->assertJsonPath('data.open_appeals', 0)
            ->assertJsonPath('data.pending_retakes', 0);

        // 2. Student absence declaration records ExamIncident without mutating ExamSeating.status
        Sanctum::actingAs($studentUser);
        $this->postJson("/api/v1/student-portal/convocations/{$seating->id}/declare-absence", [
            'reason' => 'Certificat médical déposé suite à une hospitalisation.',
        ])->assertOk();

        $this->assertDatabaseHas('exam_incidents', [
            'exam_id' => $exam->id,
            'student_id' => $student->id,
            'type' => 'absence_declaree',
        ]);
        $this->assertSame('sent', $seating->fresh()->status);
    }

    public function test_convocation_pdf_cache_enforces_authorization_before_serving_cached_files(): void
    {
        $group = Group::create([
            'name' => 'G1-AUTH',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);
        $profRole = Role::firstOrCreate(['name' => 'professor', 'guard_name' => 'sanctum']);

        $studentUserA = User::factory()->create(['institution_id' => $this->institution->id]);
        $studentUserA->assignRole($studentRole);
        $studentA = Student::create([
            'user_id' => $studentUserA->id,
            'student_number' => 'ENCG-2026-AUTHA',
            'cne' => 'N190002201',
            'gender' => 'female',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $studentUserB = User::factory()->create(['institution_id' => $this->institution->id]);
        $studentUserB->assignRole($studentRole);
        Student::create([
            'user_id' => $studentUserB->id,
            'student_number' => 'ENCG-2026-AUTHB',
            'cne' => 'N190002202',
            'gender' => 'male',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $profUserA = User::factory()->create(['institution_id' => $this->institution->id]);
        $profUserA->assignRole($profRole);
        $profUserB = User::factory()->create(['institution_id' => $this->institution->id]);
        $profUserB->assignRole($profRole);

        $exam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-18',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        $seatA = ExamSeating::create([
            'exam_id' => $exam->id,
            'student_id' => $studentA->id,
            'room_id' => $this->room->id,
            'seat_number' => 4,
            'status' => 'sent',
            'sent_at' => now(),
        ]);

        $survA = ExamSurveillance::create([
            'exam_id' => $exam->id,
            'professor_id' => $profUserA->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant',
        ]);

        // Warm the PDF disk cache as authorized admin/owners first
        Sanctum::actingAs($this->admin);
        $this->get("/api/exam-planning/student/{$seatA->id}/preview?refresh=1")->assertOk();
        $this->get("/api/exam-planning/surveillant/{$survA->id}/preview?refresh=1")->assertOk();
        $this->get("/api/exam-planning/surveillant/{$survA->id}/download")->assertOk();

        // Unauthorized Professor B MUST receive 403 even though PDF is cached on disk
        Sanctum::actingAs($profUserB);
        $this->get("/api/professor/surveillances/{$survA->id}/pdf")->assertForbidden();
        $this->get("/api/exam-planning/surveillant/{$survA->id}/preview")->assertForbidden();

        // Unauthorized Student B MUST receive 403 even though PDF is cached on disk
        Sanctum::actingAs($studentUserB);
        $this->get("/api/exam-planning/student/{$seatA->id}/preview")->assertForbidden();
        $this->get("/api/exam-planning/student/{$seatA->id}/download")->assertForbidden();

        // Authorized owners still receive their own PDFs
        Sanctum::actingAs($profUserA);
        $this->get("/api/professor/surveillances/{$survA->id}/pdf")->assertOk();
    }

    public function test_student_convocation_pdf_cache_invalidates_when_another_exam_in_session_changes(): void
    {
        $group = Group::create([
            'name' => 'G1-CACHE',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);

        $studentUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $studentUser->assignRole($studentRole);
        $student = Student::create([
            'user_id' => $studentUser->id,
            'student_number' => 'ENCG-2026-CACHE1',
            'cne' => 'N190003301',
            'gender' => 'female',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $module2 = Module::create([
            'name' => 'Contrôle de Gestion',
            'code' => 'M-CDG-2',
            'filiere_id' => $this->filiere->id,
            'semester_number' => 5,
            'coefficient' => 1,
            'credit_hours' => 40,
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);

        $exam1 = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-14',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);
        $exam2 = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $module2->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-16',
            'start_time' => '14:30',
            'duration_minutes' => 120,
        ]);

        $seat1 = ExamSeating::create([
            'exam_id' => $exam1->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 9,
            'status' => 'sent',
            'sent_at' => now(),
        ]);
        ExamSeating::create([
            'exam_id' => $exam2->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 14,
            'status' => 'sent',
            'sent_at' => now(),
        ]);

        Sanctum::actingAs($this->admin);
        $first = $this->get("/api/exam-planning/student/{$seat1->id}/download?refresh=1");
        $first->assertOk();
        $this->assertSame('MISS', $first->headers->get('X-PDF-Cache'));

        $second = $this->get("/api/exam-planning/student/{$seat1->id}/download");
        $second->assertOk();
        $this->assertSame('HIT', $second->headers->get('X-PDF-Cache'));

        // Mutate exam 2 (NOT exam 1) and advance updated_at so the fingerprint changes
        DB::table('exams')->where('id', $exam2->id)->update([
            'exam_date' => '2026-06-19',
            'updated_at' => now()->addMinutes(5),
        ]);

        $third = $this->get("/api/exam-planning/student/{$seat1->id}/download");
        $third->assertOk();
        $this->assertSame('MISS', $third->headers->get('X-PDF-Cache'));
    }
}
