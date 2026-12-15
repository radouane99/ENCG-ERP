<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class ClubStudentNotification extends Notification
{
    use Queueable;

    public function __construct(
        public string $title,
        public string $message,
        public string $clubName,
        public string $category = 'club_update',
        public string $actionUrl = '/student/mon-club',
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'title' => $this->title,
            'message' => $this->message,
            'body' => $this->message,
            'club_name' => $this->clubName,
            'type' => $this->category,
            'url' => $this->actionUrl,
            'action_url' => $this->actionUrl,
        ];
    }
}
