<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ClubCertificateMail extends Mailable
{
    use Queueable;
    use SerializesModels;

    public function __construct(
        public string $recipientName,
        public string $clubName,
        public string $activityTitle,
        public string $eventDate,
        public string $location,
        public string $certificateType,
        public string $certRef,
        public string $verifyUrl,
        public string $pdfBytes,
        public string $pdfFilename,
    ) {}

    public function envelope(): Envelope
    {
        $label = $this->certificateType === 'speaker'
            ? 'Certificat de Remerciement'
            : 'Attestation de Participation';

        return new Envelope(
            subject: "[ENCG Fès · {$this->clubName}] Votre {$label} — {$this->activityTitle}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.club_certificate',
        );
    }

    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => $this->pdfBytes, $this->pdfFilename)
                ->withMime('application/pdf'),
        ];
    }
}
