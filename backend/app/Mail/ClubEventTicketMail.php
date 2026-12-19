<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClubEventTicketMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $participantName,
        public string $clubName,
        public string $eventTitle,
        public string $eventDate,
        public string $eventTime,
        public string $eventLocation,
        public string $ticketCode,
        public string $qrDataUri,
        public string $eventUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[ENCG Fès] Confirmation d'inscription & QR Billet — {$this->eventTitle}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.club_event_ticket',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
