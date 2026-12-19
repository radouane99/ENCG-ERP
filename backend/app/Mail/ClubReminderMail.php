<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClubReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $clubName,
        public string $presidentName,
        public string $activityTitle,
        public string $eventDate,
        public string $reasonLabel,
        public string $customNote,
        public string $portalUrl
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[ENCG Fès · Service Communication] Relance dossier : {$this->activityTitle}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.club_reminder',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
