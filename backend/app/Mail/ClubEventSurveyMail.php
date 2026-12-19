<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClubEventSurveyMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $participantName,
        public string $clubName,
        public string $eventTitle,
        public string $eventDate,
        public string $surveyUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[ENCG Fès] Votre avis compte — Évaluation de « {$this->eventTitle} »",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.club_event_survey',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
