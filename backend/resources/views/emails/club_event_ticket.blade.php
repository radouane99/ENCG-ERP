<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Confirmation d'Inscription — ENCG Fès</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f6fa; font-family:Arial, Helvetica, sans-serif; color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6fa; padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0B1F3F; padding:20px 24px; border-bottom:4px solid #DFA642;">
              <div style="font-size:11px; text-transform:uppercase; letter-spacing:1.2px; color:#DFA642; font-weight:bold;">
                ENCG FÈS &bull; {{ $clubName }}
              </div>
              <div style="font-size:20px; font-weight:bold; color:#ffffff; margin-top:4px;">
                Inscription Confirmée ✓
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px; font-size:14px;">Bonjour <strong>{{ $participantName }}</strong>,</p>
              <p style="margin:0 0 16px; font-size:13.5px; line-height:1.5; color:#334155;">
                Votre pré-inscription à l'événement <strong>{{ $eventTitle }}</strong> est bien confirmée. Présentez votre QR Code individuel ci-dessous à l'entrée pour un pointage rapide.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; margin-bottom:18px;">
                <tr>
                  <td style="padding:14px 16px; font-size:13px; line-height:1.6;">
                    <div><strong>📅 Date :</strong> {{ $eventDate }} ({{ $eventTime }})</div>
                    <div><strong>📍 Lieu :</strong> {{ $eventLocation }}</div>
                    <div><strong>🎟️ Code Billet :</strong> <span style="font-family:monospace; font-weight:bold; color:#0B1F3F;">{{ $ticketCode }}</span></div>
                  </td>
                </tr>
              </table>

              <div style="text-align:center; padding:16px; background-color:#ffffff; border:2px dashed #cbd5e1; border-radius:10px; margin-bottom:18px;">
                <div style="font-size:11px; text-transform:uppercase; color:#64748b; font-weight:bold; margin-bottom:8px;">
                  QR Code Individuel de Présence (À présenter à l'accueil)
                </div>
                <img src="{{ $qrDataUri }}" alt="QR Billet {{ $ticketCode }}" width="160" height="160" style="display:block; margin:0 auto 8px;" />
                <div style="font-family:monospace; font-size:13px; font-weight:bold; color:#0B1F3F;">{{ $ticketCode }}</div>
              </div>

              <div style="text-align:center; margin-top:16px;">
                <a href="{{ $eventUrl }}" style="display:inline-block; background-color:#0B1F3F; color:#ffffff; text-decoration:none; padding:10px 20px; border-radius:8px; font-size:13px; font-weight:bold;">
                  Accéder à la fiche événement
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc; padding:14px 24px; border-top:1px solid #e2e8f0; font-size:11px; color:#64748b; text-align:center;">
              École Nationale de Commerce et de Gestion de Fès — Université Sidi Mohamed Ben Abdellah<br>
              Conformité Loi 09-08 relative à la protection des données à caractère personnel.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
