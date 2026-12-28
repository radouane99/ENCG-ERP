<?php

namespace App\Console\Commands;

use App\Mail\ClubActivityDecisionMail;
use App\Models\Institution;
use App\Models\User;
use App\Notifications\ClubCommunicationAgentNotification;
use App\Notifications\ClubStudentNotification;
use App\Services\Core\WorkflowPolicyService;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;

class SendClubEventRemindersCommand extends Command
{
    protected $signature = 'encg:clubs-reminders {--dry-run : Afficher les rappels sans envoyer}';

    protected $description = 'Envoie les rappels automatiques J-2 avant événement et relances Bilan/Archivage J+3 après événement (Cahier des Charges §7.1)';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $today = Carbon::today();
        $j2Count = 0;
        $j3Count = 0;

        $agents = User::whereHas('roles', fn ($q) => $q->whereIn('name', ['communication-clubs', 'admin', 'super-admin', 'director']))->get();
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');

        foreach (Institution::all() as $institution) {
            $settings = is_array($institution->settings) ? $institution->settings : [];
            $store = is_array($settings['clubs_communication_hub_v1'] ?? null) ? $settings['clubs_communication_hub_v1'] : null;
            if (! $store || empty($store['activities'])) {
                continue;
            }

            $profiles = is_array($store['profiles'] ?? null) ? $store['profiles'] : [];
            $clubPolicy = app(WorkflowPolicyService::class)->getSection('hr_vacataires_clubs', (int) $institution->id);
            $reminderDaysBefore = (int) ($clubPolicy['club_reminder_days_before'] ?? 2);
            $bilanFollowupDays = (int) ($clubPolicy['club_bilan_followup_days'] ?? 3);
            $modified = false;

            foreach ($store['activities'] as &$act) {
                $status = (string) ($act['status'] ?? '');
                $eventDateStr = (string) ($act['event_date'] ?? '');
                if ($eventDateStr === '' || ! in_array($status, ['approved', 'completed'], true)) {
                    continue;
                }

                try {
                    $eventDate = Carbon::parse($eventDateStr)->startOfDay();
                } catch (\Throwable) {
                    continue;
                }

                $diffDays = (int) $today->diffInDays($eventDate, false);
                $clubId = (string) ($act['club_id'] ?? 0);
                $clubName = (string) ($act['club_name'] ?? 'Club ENCG Fès');
                $title = (string) ($act['title'] ?? 'Activité');
                $prof = is_array($profiles[$clubId] ?? null) ? $profiles[$clubId] : [];
                $presEmails = array_values(array_unique(array_filter([
                    trim((string) ($prof['president_email'] ?? '')),
                    trim((string) ($prof['vice_president_email'] ?? '')),
                ])));

                // 1. Rappel J-X avant l'événement (selon politique zéro-code)
                if ($status === 'approved' && $diffDays >= 1 && $diffDays <= $reminderDaysBefore && empty($act['reminder_j2_sent'])) {
                    $j2Count++;
                    $this->line("[J-{$diffDays}] Rappel événement : {$clubName} — {$title} ({$eventDateStr})");
                    if (! $dryRun) {
                        $msg = "Rappel : l'événement « {$title} » aura lieu le {$eventDateStr} ({$act['location']}). Vérifiez la salle, la logistique et le QR Code de pointage.";
                        $this->notifyClubUsers($presEmails, $clubName, "Rappel J-{$diffDays} : {$title}", $msg, 'approved', $frontendUrl);
                        if ($agents->isNotEmpty()) {
                            Notification::send($agents, new ClubCommunicationAgentNotification(
                                "Rappel J-{$diffDays} : {$title}",
                                "{$clubName} — {$eventDateStr} ({$act['location']})",
                                $clubName,
                                'club_reminder_j2',
                                '/dashboard'
                            ));
                        }
                        $act['reminder_j2_sent'] = now()->toIso8601String();
                        $modified = true;
                    }
                }

                // 2. Relance Bilan & Archivage J+X après l'événement si non archivé
                if ($diffDays <= -$bilanFollowupDays && empty($act['is_archived']) && empty($act['reminder_j3_sent'])) {
                    $j3Count++;
                    $this->line('[J+'.abs($diffDays)."] Relance bilan/archivage : {$clubName} — {$title} ({$eventDateStr})");
                    if (! $dryRun) {
                        $msg = "L'événement « {$title} » du {$eventDateStr} est terminé. Merci de compléter la Fiche de Clôture (Phase 3), ajouter les photos et archiver le dossier pour générer le Rapport Post-Événement PDF.";
                        $this->notifyClubUsers($presEmails, $clubName, "Relance Bilan & Archivage : {$title}", $msg, 'changes_requested', $frontendUrl);
                        if ($agents->isNotEmpty()) {
                            Notification::send($agents, new ClubCommunicationAgentNotification(
                                "Bilan en attente : {$title}",
                                "{$clubName} — Événement du {$eventDateStr} non encore archivé.",
                                $clubName,
                                'club_reminder_j3',
                                '/dashboard'
                            ));
                        }
                        $act['reminder_j3_sent'] = now()->toIso8601String();
                        $modified = true;
                    }
                }
            }
            unset($act);

            if ($modified && ! $dryRun) {
                $settings['clubs_communication_hub_v1'] = $store;
                $institution->settings = $settings;
                $institution->save();
            }
        }

        $this->info("Rappels traités : {$j2Count} rappel(s) J-2, {$j3Count} relance(s) Bilan J+3.");

        return self::SUCCESS;
    }

    private function notifyClubUsers(array $emails, string $clubName, string $title, string $message, string $mailStatus, string $frontendUrl): void
    {
        if (empty($emails)) {
            return;
        }
        $users = User::whereIn('email', $emails)->get();
        if ($users->isNotEmpty()) {
            Notification::send($users, new ClubStudentNotification($title, $message, $clubName, 'club_reminder', '/student/mon-club'));
        }
        try {
            Mail::to($emails)->send(new ClubActivityDecisionMail(
                $clubName,
                $title,
                $mailStatus,
                $title,
                $message,
                $frontendUrl.'/student/mon-club'
            ));
        } catch (\Throwable) {
            // Non-blocking
        }
    }
}
