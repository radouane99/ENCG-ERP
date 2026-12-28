<?php

namespace App\Console\Commands;

use App\Models\ExamSeating;
use App\Models\ExamSurveillance;
use App\Models\User;
use App\Notifications\SystemNotification;
use App\Services\Academic\ExamPolicyService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class SendExamRemindersCommand extends Command
{
    protected $signature = 'exams:send-reminders {--mode=all : all|students|proctors}';

    protected $description = 'Envoie les rappels automatiques J-2 aux étudiants et J-1 (16h) pour les surveillants non confirmés.';

    public function handle(): int
    {
        $mode = strtolower((string) $this->option('mode'));
        if (! in_array($mode, ['all', 'students', 'proctors'], true)) {
            $this->error("Mode invalide : {$mode}. Utilisez all, students ou proctors.");

            return self::FAILURE;
        }

        $studentsNotified = 0;
        $proctorsNotified = 0;
        $adminsNotified = 0;

        if ($mode === 'all' || $mode === 'students') {
            $studentsNotified = $this->remindStudentsJ2();
        }

        if ($mode === 'all' || $mode === 'proctors') {
            [$proctorsNotified, $adminsNotified] = $this->remindUnconfirmedProctorsJ1();
        }

        $this->info("Rappels examens terminés : {$studentsNotified} étudiant(s) J-2, {$proctorsNotified} surveillant(s) J-1, {$adminsNotified} admin(s) alerté(s).");

        return self::SUCCESS;
    }

    private function remindStudentsJ2(): int
    {
        $daysBefore = (int) (app(ExamPolicyService::class)->get()['reminder_students_days_before'] ?? 2);
        $targetDate = now()->addDays($daysBefore)->toDateString();
        $seatings = ExamSeating::with(['student.user', 'exam.module', 'room'])
            ->whereHas('exam', fn ($q) => $q->whereDate('exam_date', $targetDate))
            ->where(fn ($q) => $q->whereNotNull('sent_at')->orWhereIn('status', ['sent', 'present', 'late']))
            ->get()
            ->groupBy('student_id');

        $count = 0;
        foreach ($seatings as $studentId => $rows) {
            $dedupKey = "exam_reminder_j2:{$targetDate}:{$studentId}";
            if (Cache::has($dedupKey)) {
                continue;
            }

            $user = $rows->first()?->student?->user;
            if (! $user) {
                continue;
            }

            $summary = $rows->map(function ($s) {
                $mod = $s->exam?->module?->name ?? 'Épreuve';
                $time = $s->exam?->start_time ? substr((string) $s->exam->start_time, 0, 5) : '—';
                $room = $s->room?->name ?? 'Salle à préciser';
                $seat = $s->seat_number ? "Place N° {$s->seat_number}" : '';

                return trim("{$mod} à {$time} ({$room} {$seat})");
            })->implode(' · ');

            $user->notify(new SystemNotification(
                "Rappel Examen (J-{$daysBefore})",
                'Vos épreuves du '.now()->addDays($daysBefore)->format('d/m/Y')." : {$summary}. Pensez à apporter votre convocation et carte d'étudiant/CIN.",
                'info',
                '/student/convocations'
            ));

            Cache::put($dedupKey, true, now()->addHours(48));
            $count++;
        }

        return $count;
    }

    /**
     * @return array{0: int, 1: int}
     */
    private function remindUnconfirmedProctorsJ1(): array
    {
        $daysBefore = (int) (app(ExamPolicyService::class)->get()['reminder_proctors_days_before'] ?? 1);
        $targetDate = now()->addDays($daysBefore)->toDateString();
        $unconfirmed = ExamSurveillance::with(['professor', 'exam.module', 'exam.examSession', 'room'])
            ->whereNull('confirmed_at')
            ->whereHas('exam', fn ($q) => $q->whereDate('exam_date', $targetDate))
            ->get();

        if ($unconfirmed->isEmpty()) {
            return [0, 0];
        }

        $proctorsNotified = 0;
        $byInstitution = [];

        foreach ($unconfirmed->groupBy('professor_id') as $profId => $rows) {
            $prof = $rows->first()?->professor;
            if (! $prof) {
                continue;
            }

            $instId = $rows->first()?->exam?->examSession?->institution_id ?? $prof->institution_id;
            $byInstitution[$instId][] = $prof->name ?: "Prof #{$profId}";

            $dedupKey = "exam_reminder_j1_prof:{$targetDate}:{$profId}";
            if (Cache::has($dedupKey)) {
                continue;
            }

            $summary = $rows->map(function ($s) {
                $mod = $s->exam?->module?->name ?? 'Épreuve';
                $time = $s->exam?->start_time ? substr((string) $s->exam->start_time, 0, 5) : '—';
                $room = $s->room?->name ?? '—';

                return "{$mod} ({$time}, {$room})";
            })->implode(' · ');

            $prof->notify(new SystemNotification(
                "Confirmation Urgente Surveillance (J-{$daysBefore})",
                "Vous n'avez pas encore confirmé votre surveillance du ".now()->addDays($daysBefore)->format('d/m/Y')." : {$summary}.",
                'warning',
                '/professor/proctoring'
            ));

            Cache::put($dedupKey, true, now()->addHours(48));
            $proctorsNotified++;
        }

        $adminsNotified = 0;
        foreach ($byInstitution as $instId => $names) {
            $adminDedupKey = "exam_reminder_j1_admin:{$targetDate}:{$instId}";
            if (Cache::has($adminDedupKey)) {
                continue;
            }

            $uniqueNames = array_values(array_unique($names));
            $preview = implode(', ', array_slice($uniqueNames, 0, 10));
            if (count($uniqueNames) > 10) {
                $preview .= '… (+'.(count($uniqueNames) - 10).')';
            }

            $admins = User::where('institution_id', $instId)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', ['super-admin', 'institution-admin', 'scolarite', 'director']))
                ->get();

            foreach ($admins as $admin) {
                $admin->notify(new SystemNotification(
                    "Alerte J-{$daysBefore} : Surveillants non confirmés",
                    count($uniqueNames).' surveillant(s) non confirmé(s) pour le '.now()->addDays($daysBefore)->format('d/m/Y')." : {$preview}.",
                    'warning',
                    '/admin/convocations'
                ));
                $adminsNotified++;
            }

            Cache::put($adminDedupKey, true, now()->addHours(48));
        }

        return [$proctorsNotified, $adminsNotified];
    }
}
