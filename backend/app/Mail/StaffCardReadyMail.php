<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class StaffCardReadyMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $fullName,
        public readonly string $cardNumber,
        public readonly string $cadre,
        public readonly string $pickupLocation = 'Secrétariat Général / Bureau des Ressources Humaines — ENCG Fès',
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'ENCG Fès — Votre Carte Professionnelle est prête au retrait',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.staff-card-ready',
        );
    }

    /**
     * @return array<int, \Illuminate\Mail\Mailables\Attachment>
     */
    public function attachments(): array
    {
        return [];
    }
}
