<?php

namespace Tests\Feature;

use App\Jobs\SendConvocationEmailsBatchJob;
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
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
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
            'exam_date' => now()->toDateString(),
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

    public function test_async_convocation_email_batch_tracks_failures_and_retries_only_failed_recipients(): void
    {
        Mail::fake();
        Queue::fake();

        $group = Group::create([
            'name' => 'G1-ASYNC',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);

        $userOk = User::factory()->create(['institution_id' => $this->institution->id, 'email' => 'ok-student@encg-fes.ac.ma']);
        $userOk->assignRole($studentRole);
        $studentOk = Student::create([
            'user_id' => $userOk->id,
            'student_number' => 'ENCG-2026-AS01',
            'cne' => 'N190004401',
            'gender' => 'female',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $userNoMail = User::factory()->create(['institution_id' => $this->institution->id, 'email' => 'missing@encg-fes.ac.ma']);
        $userNoMail->assignRole($studentRole);
        $studentNoMail = Student::create([
            'user_id' => $userNoMail->id,
            'student_number' => 'ENCG-2026-AS02',
            'cne' => 'N190004402',
            'gender' => 'male',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);

        $exam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => '2026-06-17',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        $seatOk = ExamSeating::create([
            'exam_id' => $exam->id,
            'student_id' => $studentOk->id,
            'room_id' => $this->room->id,
            'seat_number' => 1,
            'status' => 'sent',
            'sent_at' => null,
        ]);
        $seatFail = ExamSeating::create([
            'exam_id' => $exam->id,
            'student_id' => $studentNoMail->id,
            'room_id' => $this->room->id,
            'seat_number' => 2,
            'status' => 'sent',
            'sent_at' => null,
        ]);

        Sanctum::actingAs($this->admin);
        $res = $this->postJson("/api/exam-planning/session/{$this->session->id}/queue-batch-emails", [
            'target_type' => 'students',
            'ids' => [$seatOk->id, $seatFail->id],
        ])->assertStatus(202);

        $batchId = $res->json('data.batch_id');
        $this->assertNotEmpty($batchId);

        Queue::assertPushed(SendConvocationEmailsBatchJob::class, function ($job) use ($batchId) {
            return $job->batchId === $batchId && $job->targetType === 'students';
        });

        // Simulate missing email on student 2 so job captures a failure and sends student 1
        DB::table('users')->where('id', $userNoMail->id)->update(['email' => '']);
        (new SendConvocationEmailsBatchJob($batchId, $this->admin->id, $this->session->id, 'students', [$seatOk->id, $seatFail->id]))->handle();

        $statusRes = $this->getJson("/api/exam-planning/session/{$this->session->id}/email-batch-status?batch_id={$batchId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed_with_errors')
            ->assertJsonPath('data.sent', 1)
            ->assertJsonPath('data.failed', 1);

        $this->assertSame([$seatFail->id], $statusRes->json('data.failed_items.0.ids'));

        // Retry ONLY failed recipients
        $retryRes = $this->postJson("/api/exam-planning/session/{$this->session->id}/retry-failed-emails", [
            'batch_id' => $batchId,
        ])->assertStatus(202);

        $retryBatchId = $retryRes->json('data.batch_id');
        Queue::assertPushed(SendConvocationEmailsBatchJob::class, function ($job) use ($retryBatchId, $seatFail) {
            return $job->batchId === $retryBatchId && $job->ids === [$seatFail->id];
        });
    }

    public function test_emergency_proctor_replacement_filters_conflicts_rotates_qr_and_notifies_both(): void
    {
        $group = Group::create([
            'name' => 'G1-REP',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $profRole = Role::firstOrCreate(['name' => 'professor', 'guard_name' => 'sanctum']);

        $profCurrent = User::factory()->create(['institution_id' => $this->institution->id]);
        $profCurrent->assignRole($profRole);
        $profBusy = User::factory()->create(['institution_id' => $this->institution->id]);
        $profBusy->assignRole($profRole);
        $profFree = User::factory()->create(['institution_id' => $this->institution->id]);
        $profFree->assignRole($profRole);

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
        $room2 = Room::create([
            'name' => 'Salle B10',
            'code' => 'SB10',
            'capacity' => 60,
            'type' => 'classroom',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);
        $overlappingExam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $room2->id,
            'type' => 'final',
            'exam_date' => '2026-06-18',
            'start_time' => '09:00',
            'duration_minutes' => 120,
        ]);

        $surv = ExamSurveillance::create([
            'exam_id' => $exam->id,
            'professor_id' => $profCurrent->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant Principal',
            'qr_token' => 'OLD-QR-TOKEN',
            'confirmed_at' => now(),
            'signed_at' => now(),
        ]);
        ExamSurveillance::create([
            'exam_id' => $overlappingExam->id,
            'professor_id' => $profBusy->id,
            'room_id' => $room2->id,
            'role' => 'Surveillant',
        ]);

        Sanctum::actingAs($this->admin);
        $listRes = $this->getJson("/api/exam-planning/{$exam->id}/available-replacements")->assertOk();
        $ids = collect($listRes->json('data'))->pluck('id')->all();
        $this->assertContains($profFree->id, $ids);
        $this->assertNotContains($profCurrent->id, $ids);
        $this->assertNotContains($profBusy->id, $ids);

        $this->postJson("/api/exam-planning/{$exam->id}/replace-proctor", [
            'surveillance_id' => $surv->id,
            'replacement_professor_id' => $profFree->id,
            'reason' => 'Empêchement médical de dernière minute',
        ])->assertOk();

        $freshSurv = $surv->fresh();
        $this->assertSame($profFree->id, $freshSurv->professor_id);
        $this->assertNotSame('OLD-QR-TOKEN', $freshSurv->qr_token);
        $this->assertNull($freshSurv->confirmed_at);
        $this->assertNull($freshSurv->signed_at);
        $this->assertSame(2, DB::table('notifications')->count());
    }

    public function test_split_exam_across_rooms_enforces_capacity_splits_alphabetically_and_filters_door_sign(): void
    {
        $group = Group::create([
            'name' => 'G1-SPLIT',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);

        $roomA = Room::create([
            'name' => 'Salle Alpha',
            'code' => 'SAL-A',
            'capacity' => 6,
            'exam_capacity' => 2,
            'type' => 'classroom',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);
        $roomB = Room::create([
            'name' => 'Salle Beta',
            'code' => 'SAL-B',
            'capacity' => 6,
            'exam_capacity' => 2,
            'type' => 'classroom',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);
        $roomTiny = Room::create([
            'name' => 'Salle Tiny',
            'code' => 'SAL-T',
            'capacity' => 2,
            'exam_capacity' => 1,
            'type' => 'classroom',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);

        $exam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $roomA->id,
            'type' => 'final',
            'exam_date' => '2026-06-19',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        $names = [['Zaki', 'Ali'], ['Amine', 'Sara'], ['Karimi', 'Youssef'], ['Bennani', 'Lina']];
        foreach ($names as $i => [$last, $first]) {
            $u = User::factory()->create([
                'institution_id' => $this->institution->id,
                'first_name' => $first,
                'last_name' => $last,
                'name' => "{$first} {$last}",
            ]);
            $u->assignRole($studentRole);
            $s = Student::create([
                'user_id' => $u->id,
                'student_number' => 'ENCG-2026-SP0'.($i + 1),
                'cne' => 'N19000550'.($i + 1),
                'gender' => 'female',
                'status' => 'active',
                'institution_id' => $this->institution->id,
            ]);
            ExamSeating::create([
                'exam_id' => $exam->id,
                'student_id' => $s->id,
                'room_id' => $roomA->id,
                'seat_number' => $i + 1,
                'status' => 'draft',
            ]);
        }

        Sanctum::actingAs($this->admin);

        // Insufficient combined capacity (2 + 1 = 3 < 4 students) -> 422
        $this->postJson("/api/exam-planning/{$exam->id}/split-rooms", [
            'room_ids' => [$roomA->id, $roomTiny->id],
        ])->assertStatus(422);

        // Sufficient capacity (2 + 2 = 4) -> split alphabetically (Amine, Bennani -> A | Karimi, Zaki -> B)
        $res = $this->postJson("/api/exam-planning/{$exam->id}/split-rooms", [
            'room_ids' => [$roomA->id, $roomB->id],
        ])->assertOk();

        $this->assertSame(2, $res->json('allocations.0.assigned_count'));
        $this->assertSame(2, $res->json('allocations.1.assigned_count'));

        $roomASeats = ExamSeating::with('student.user')->where('exam_id', $exam->id)->where('room_id', $roomA->id)->orderBy('seat_number')->get();
        $roomBSeats = ExamSeating::with('student.user')->where('exam_id', $exam->id)->where('room_id', $roomB->id)->orderBy('seat_number')->get();

        $this->assertSame(['Amine', 'Bennani'], $roomASeats->map(fn ($s) => $s->student->user->last_name)->all());
        $this->assertSame([1, 2], $roomASeats->pluck('seat_number')->all());
        $this->assertSame(['Karimi', 'Zaki'], $roomBSeats->map(fn ($s) => $s->student->user->last_name)->all());
        $this->assertSame([1, 2], $roomBSeats->pluck('seat_number')->all());

        // Scoped door sign PDF works with ?room_id=
        $pdfRes = $this->get("/api/exam-planning/{$exam->id}/door-sign?room_id={$roomB->id}&refresh=1");
        $pdfRes->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfRes->headers->get('Content-Type'));
    }

    public function test_kit_salle_zip_custody_chain_equity_report_and_reminders_cron(): void
    {
        $group = Group::create([
            'name' => 'G1-KIT',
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
            'student_number' => 'ENCG-2026-KIT01',
            'cne' => 'N190006601',
            'gender' => 'female',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);
        $prof1 = User::factory()->create(['institution_id' => $this->institution->id]);
        $prof1->assignRole($profRole);
        $prof2 = User::factory()->create(['institution_id' => $this->institution->id]);
        $prof2->assignRole($profRole);

        // Exam 2 days from now (for J-2 student reminder)
        $examJ2 = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => now()->addDays(2)->toDateString(),
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);
        $seatingJ2 = ExamSeating::create([
            'exam_id' => $examJ2->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 1,
            'status' => 'present',
            'is_present' => true,
            'sent_at' => now(),
        ]);
        ExamSurveillance::create([
            'exam_id' => $examJ2->id,
            'professor_id' => $prof1->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant Principal',
            'confirmed_at' => now(),
        ]);

        // Exam 1 day from now with UNCONFIRMED proctor (for J-1 alert)
        $examJ1 = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => now()->addDay()->toDateString(),
            'start_time' => '10:45',
            'duration_minutes' => 90,
        ]);
        ExamSurveillance::create([
            'exam_id' => $examJ1->id,
            'professor_id' => $prof2->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant',
            'confirmed_at' => null,
        ]);

        // 1. Kit Salle ZIP contains 4 PDF files
        Sanctum::actingAs($this->admin);
        $zipRes = $this->get("/api/exam-planning/{$examJ2->id}/room-kit-zip")->assertOk();
        $this->assertStringContainsString('application/zip', (string) $zipRes->headers->get('Content-Type'));
        $zipPath = $zipRes->baseResponse->getFile()->getPathname();
        $zip = new \ZipArchive;
        $this->assertTrue($zip->open($zipPath) === true);
        $this->assertSame(4, $zip->numFiles);
        $zip->close();

        // 2. Chain of custody transition
        $this->postJson("/api/exams/{$examJ2->id}/custody-transition", [
            'step' => 'handed_to_scolarite',
            'recipient_name' => 'Service Scolarité ENCG',
            'copies_count' => 1,
            'notes' => 'Enveloppe scellée intacte',
        ])->assertOk()->assertJsonPath('custody_status', 'handed_to_scolarite');
        $this->assertCount(1, $examJ2->fresh()->custody_log);

        // 3. Proctor Equity Report
        $eq = $this->getJson("/api/exam-planning/session/{$this->session->id}/proctor-equity")->assertOk();
        $this->assertSame(2, $eq->json('summary.total_proctors'));
        $this->assertSame(50.0, (float) $eq->json('summary.confirmation_rate'));

        // 4. Student Attendance Certificate PDF
        Sanctum::actingAs($studentUser);
        $certRes = $this->get("/api/v1/student-portal/convocations/{$seatingJ2->id}/attendance-certificate?refresh=1")->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $certRes->headers->get('Content-Type'));

        // 5. Cron Reminders J-2 / J-1 (deduplicated on second run)
        DB::table('notifications')->delete();
        $this->artisan('exams:send-reminders --mode=all')->assertExitCode(0);
        $firstCount = DB::table('notifications')->count();
        $this->assertSame(3, $firstCount); // 1 student J-2 + 1 unconfirmed prof J-1 + 1 admin alert J-1
        $this->artisan('exams:send-reminders --mode=all')->assertExitCode(0);
        $this->assertSame($firstCount, DB::table('notifications')->count());
    }

    public function test_48h_absence_justification_and_pv_copies_consistency_guard(): void
    {
        $group = Group::create([
            'name' => 'G1-48H',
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
            'student_number' => 'ENCG-2026-J48',
            'cne' => 'N190007701',
            'gender' => 'male',
            'status' => 'active',
            'institution_id' => $this->institution->id,
        ]);
        $profUser = User::factory()->create(['institution_id' => $this->institution->id]);
        $profUser->assignRole($profRole);

        // Old exam (>48h past) -> must reject justification
        $oldExam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => now()->subDays(5)->toDateString(),
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);
        $oldSeat = ExamSeating::create([
            'exam_id' => $oldExam->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 1,
            'status' => 'absent',
            'is_present' => false,
            'sent_at' => now()->subDays(6),
        ]);

        // Recent exam (ended 5h ago, within 48h) -> accepted + PV lock guard
        $recentExam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $this->room->id,
            'type' => 'final',
            'exam_date' => now()->subHours(6)->toDateString(),
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);
        $recentSeat = ExamSeating::create([
            'exam_id' => $recentExam->id,
            'student_id' => $student->id,
            'room_id' => $this->room->id,
            'seat_number' => 1,
            'status' => 'present',
            'is_present' => true,
            'sent_at' => now()->subDay(),
        ]);
        ExamSurveillance::create([
            'exam_id' => $recentExam->id,
            'professor_id' => $profUser->id,
            'room_id' => $this->room->id,
            'role' => 'Surveillant Principal',
            'signed_at' => now(),
            'signature_hash' => 'HASH-TEST',
        ]);

        // 1. >48h rejected with 422
        Sanctum::actingAs($studentUser);
        $this->postJson("/api/v1/student-portal/convocations/{$oldSeat->id}/declare-absence", [
            'reason' => 'Certificat tardif au-delà de 48h.',
        ])->assertStatus(422);

        // 2. Within 48h accepted and pending
        $this->postJson("/api/v1/student-portal/convocations/{$recentSeat->id}/declare-absence", [
            'reason' => 'Hospitalisation documentée dans les 48h.',
        ])->assertOk();

        $incidentId = DB::table('exam_incidents')->where('exam_id', $recentExam->id)->value('id');
        $this->assertNotNull($incidentId);

        // 3. Scolarité approval auto-creates ResitEligibility
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/exam-absences/justifications/{$incidentId}/decide", [
            'decision' => 'approved',
            'note' => 'Certificat conforme',
        ])->assertOk();
        $this->assertDatabaseHas('resit_eligibilities', [
            'student_id' => $student->id,
            'module_id' => $this->module->id,
            'is_eligible' => true,
            'status' => 'Accordé',
        ]);

        // 4. PV Lock copies consistency guard (mismatch without reason -> 422; with reason -> 200)
        $this->postJson("/api/exams/{$recentExam->id}/pv/lock", [
            'copies_collected' => 0,
            'copies_discrepancy_reason' => 'court',
        ])->assertStatus(422);

        $this->postJson("/api/exams/{$recentExam->id}/pv/lock", [
            'copies_collected' => 0,
            'copies_discrepancy_reason' => 'Abandon en cours d’épreuve sans remise de copie.',
        ])->assertOk()
            ->assertJsonPath('copies_collected', 0);
    }

    public function test_exam_policy_is_configurable_and_applies_dynamically_with_reset(): void
    {
        Sanctum::actingAs($this->admin);

        // 1. Default policy is 50% capacity ratio
        $this->getJson('/api/exam-planning/policy')
            ->assertOk()
            ->assertJsonPath('data.room_capacity_ratio', 50)
            ->assertJsonPath('data.proctors_per_room', 3)
            ->assertJsonPath('data.absence_justification_hours', 48);

        $this->assertSame(50, $this->room->fresh()->effectiveExamCapacity());

        // 2. Admin updates policy via UI API -> ratio 80%, custom slot, 72h absence window
        $this->putJson('/api/exam-planning/policy', [
            'room_capacity_ratio' => 80,
            'proctors_per_room' => 2,
            'absence_justification_hours' => 72,
            'slots' => [
                ['start' => '09:00', 'duration' => 120, 'label' => 'Matin Custom'],
                ['start' => '15:00', 'duration' => 90, 'label' => 'Après-midi Custom'],
            ],
        ])->assertOk()
            ->assertJsonPath('data.room_capacity_ratio', 80)
            ->assertJsonPath('data.slots.0.end', '11:00');

        // Room without explicit exam_capacity immediately reflects 80% of 100 = 80
        $this->assertSame(80, $this->room->fresh()->effectiveExamCapacity());

        // 3. Reset restores official ENCG defaults (50%)
        $this->postJson('/api/exam-planning/policy/reset')
            ->assertOk()
            ->assertJsonPath('data.room_capacity_ratio', 50)
            ->assertJsonPath('data.proctors_per_room', 3);

        $this->assertSame(50, $this->room->fresh()->effectiveExamCapacity());

        // 4. Non-admin roles MUST receive HTTP 403 on policy endpoints (scolarite can still read /slots)
        foreach (['scolarite', 'professor', 'student'] as $roleName) {
            $role = Role::firstOrCreate(['name' => $roleName, 'guard_name' => 'sanctum']);
            $nonAdmin = User::factory()->create(['institution_id' => $this->institution->id]);
            $nonAdmin->assignRole($role);
            Sanctum::actingAs($nonAdmin);

            $this->getJson('/api/exam-planning/policy')->assertForbidden();
            $this->putJson('/api/exam-planning/policy', ['room_capacity_ratio' => 90])->assertForbidden();
            $this->postJson('/api/exam-planning/policy/reset')->assertForbidden();

            if ($roleName === 'scolarite') {
                $this->getJson('/api/exam-planning/slots')->assertOk();
            }
        }
    }

    public function test_interactive_repartition_studio_supports_strategies_single_move_and_bulk_reindex(): void
    {
        $group = Group::create([
            'name' => 'G1-REPSTUDIO',
            'filiere_id' => $this->filiere->id,
            'academic_year_id' => $this->session->academic_year_id,
            'semester_number' => 5,
        ]);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);

        $r1 = Room::create([
            'name' => 'Salle Rep 1',
            'code' => 'SR1',
            'capacity' => 6,
            'exam_capacity' => 3,
            'type' => 'classroom',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);
        $r2 = Room::create([
            'name' => 'Salle Rep 2',
            'code' => 'SR2',
            'capacity' => 6,
            'exam_capacity' => 3,
            'type' => 'classroom',
            'institution_id' => $this->institution->id,
            'is_available' => true,
        ]);

        $exam = Exam::create([
            'exam_session_id' => $this->session->id,
            'module_id' => $this->module->id,
            'group_id' => $group->id,
            'room_id' => $r1->id,
            'type' => 'final',
            'exam_date' => '2026-06-22',
            'start_time' => '08:30',
            'duration_minutes' => 120,
        ]);

        $seatIds = [];
        foreach ([['Zaki', 'Ali', 'C004'], ['Amine', 'Sara', 'C001'], ['Bennani', 'Lina', 'C002'], ['Karimi', 'Youssef', 'C003']] as $i => [$last, $first, $cne]) {
            $u = User::factory()->create([
                'institution_id' => $this->institution->id,
                'first_name' => $first,
                'last_name' => $last,
                'name' => "{$first} {$last}",
            ]);
            $u->assignRole($studentRole);
            $s = Student::create([
                'user_id' => $u->id,
                'student_number' => 'ENCG-2026-RS0'.($i + 1),
                'cne' => $cne,
                'gender' => 'male',
                'status' => 'active',
                'institution_id' => $this->institution->id,
            ]);
            $seat = ExamSeating::create([
                'exam_id' => $exam->id,
                'student_id' => $s->id,
                'room_id' => $r1->id,
                'seat_number' => $i + 1,
                'status' => 'draft',
            ]);
            $seatIds[] = $seat->id;
        }

        Sanctum::actingAs($this->admin);

        // 1. fill_first + CNE order -> 3 students (C001, C002, C003) in Room 1, 1 student (C004) in Room 2
        $split = $this->postJson("/api/exam-planning/{$exam->id}/split-rooms", [
            'room_ids' => [$r1->id, $r2->id],
            'order_mode' => 'cne',
            'strategy' => 'fill_first',
        ])->assertOk();
        $this->assertSame(3, $split->json('allocations.0.assigned_count'));
        $this->assertSame(1, $split->json('allocations.1.assigned_count'));

        // 2. Repartition studio GET returns rooms & allocations
        $this->getJson("/api/exam-planning/{$exam->id}/repartition")
            ->assertOk()
            ->assertJsonPath('data.total_seated', 4)
            ->assertJsonCount(2, 'data.allocations');

        // 3. Single move of 1 student from Room 1 to Room 2
        $r1FirstSeatId = ExamSeating::where('exam_id', $exam->id)->where('room_id', $r1->id)->value('id');
        $this->postJson("/api/exam-planning/{$exam->id}/repartition/move-student", [
            'seating_id' => $r1FirstSeatId,
            'target_room_id' => $r2->id,
        ])->assertOk();
        $this->assertSame(2, ExamSeating::where('exam_id', $exam->id)->where('room_id', $r2->id)->count());

        // 4. Bulk move remaining 2 students from Room 1 to Room 2 and verify clean 1..4 seat numbering
        $remainingIds = ExamSeating::where('exam_id', $exam->id)->where('room_id', $r1->id)->pluck('id')->all();
        $this->postJson("/api/exam-planning/{$exam->id}/repartition/bulk-move", [
            'seating_ids' => $remainingIds,
            'target_room_id' => $r2->id,
        ])->assertOk()->assertJsonPath('moved_count', 2);

        $r2Seats = ExamSeating::where('exam_id', $exam->id)->where('room_id', $r2->id)->orderBy('seat_number')->pluck('seat_number')->all();
        $this->assertSame([1, 2, 3, 4], $r2Seats);
    }
}
