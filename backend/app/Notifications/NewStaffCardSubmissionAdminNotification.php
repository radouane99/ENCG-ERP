<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class NewStaffCardSubmissionAdminNotification extends Notification
{
    use Queueable;

    public function __construct(
        public readonly string $submissionId,
        public readonly string $fullName,
        public readonly string $cadre,
        public readonly string $service,
        public readonly bool $hasPhoto = false,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $photoTag = $this->hasPhoto ? 'avec photo 35×45 mm' : 'sans photo';

        return [
            'title' => 'Nouvelle fiche Carte Professionnelle',
            'message' => "{$this->fullName} ({$this->cadre} · {$this->service}) a soumis son dossier {$photoTag}.",
            'type' => 'staff_card_submission',
            'action_url' => '/admin/staff-cards',
            'submission_id' => $this->submissionId,
            'has_photo' => $this->hasPhoto,
        ];
    }
}
