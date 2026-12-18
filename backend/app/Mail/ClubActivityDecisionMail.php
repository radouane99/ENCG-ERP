<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClubActivityDecisionMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $clubName,
        public string $activityTitle,
        public string $decisionStatus,
        public string $decisionLabel,
        public string $adminNote = '',
        public string $actionUrl = 'https://erp.irsale.fr/student/mon-club',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[ENCG Fès Clubs] {$this->decisionLabel} — {$this->activityTitle}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.club_activity_decision',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
