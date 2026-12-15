<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClubCommunicationMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(
        public string $clubName,
        public string $mailSubject,
        public string $headline,
        public string $bodyText,
        public ?string $actionLabel = null,
        public ?string $actionUrl = null,
        public ?string $deadline = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: '[ENCG Fès — Clubs] '.$this->mailSubject,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.club_communication',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
