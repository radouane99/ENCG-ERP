<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Certificat Officiel — ENCG Fès</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0c2340;padding:24px 28px;border-bottom:4px solid #c59b27;text-align:center;">
              <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#fbbf24;font-weight:bold;">
                Royaume du Maroc · USMBA · ENCG Fès
              </div>
              <div style="font-size:20px;font-weight:bold;color:#ffffff;margin-top:6px;">
                {{ $certificateType === 'speaker' ? 'Certificat de Remerciement' : 'Attestation de Participation' }}
              </div>
              <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">
                {{ $clubName }} · Service Communication &amp; Vie Associative
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">
                Bonjour <strong>{{ $recipientName }}</strong>,
              </p>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.65;color:#334155;">
                @if($certificateType === 'speaker')
                  L'École Nationale de Commerce et de Gestion de Fès et le club <strong>{{ $clubName }}</strong> vous adressent leurs sincères remerciements pour votre précieuse intervention lors de l'événement :
                @else
                  L'École Nationale de Commerce et de Gestion de Fès et le club <strong>{{ $clubName }}</strong> ont le plaisir de vous transmettre votre attestation officielle de participation à l'événement :
                @endif
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border-left:4px solid #c59b27;border-radius:6px;margin:16px 0 20px 0;">
                <tr>
                  <td style="padding:14px 18px;">
                    <div style="font-size:15px;font-weight:bold;color:#0c2340;">« {{ $activityTitle }} »</div>
                    <div style="font-size:12px;color:#475569;margin-top:5px;">
                      Date : <strong>{{ $eventDate }}</strong> · Lieu : <strong>{{ $location }}</strong>
                    </div>
                    <div style="font-size:11px;color:#64748b;margin-top:6px;font-family:monospace;">
                      Réf. Authentique : <strong>{{ $certRef }}</strong>
                    </div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px 0;font-size:13px;line-height:1.6;color:#475569;">
                Votre document officiel au format PDF (avec cachet et QR Code d'authenticité) est joint directement à cet email. Vous pouvez également vérifier son authenticité en ligne à tout moment :
              </p>

              <div style="text-align:center;margin:22px 0;">
                <a href="{{ $verifyUrl }}" style="display:inline-block;background-color:#0c2340;color:#fbbf24;text-decoration:none;font-size:13px;font-weight:bold;padding:12px 24px;border-radius:8px;">
                  Vérifier l'authenticité en ligne
                </a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="background-color:#f8fafc;padding:16px 28px;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#64748b;">
              ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · Route d'Immouzer, B.P. A81, Fès<br>
              Ce message a été envoyé automatiquement depuis le Portail Officiel ENCG Fès.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
