<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class NewClubActivityAdminNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly string $activityId,
        public readonly string $clubName,
        public readonly string $title,
        public readonly float $estimatedBudget,
        public readonly string $eventDate,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $budgetStr = number_format($this->estimatedBudget, 0, ',', ' ');

        return [
            'title' => "Nouvelle demande d'activité : {$this->clubName}",
            'message' => "{$this->clubName} demande l'autorisation pour « {$this->title} » le {$this->eventDate} (budget prévisionnel : {$budgetStr} DH).",
            'type' => 'club_activity_request',
            'action_url' => '/admin/clubs-communication',
            'activity_id' => $this->activityId,
        ];
    }
}
