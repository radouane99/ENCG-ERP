<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Questionnaire de Satisfaction — ENCG Fès</title>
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
                Merci pour votre participation ! ⭐
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px; font-size:14px;">Bonjour <strong>{{ $participantName }}</strong>,</p>
              <p style="margin:0 0 16px; font-size:13.5px; line-height:1.6; color:#334155;">
                Nous vous remercions d'avoir participé à l'événement <strong>« {{ $eventTitle }} »</strong> organisé le {{ $eventDate }} à l'ENCG Fès.
              </p>
              <p style="margin:0 0 20px; font-size:13.5px; line-height:1.6; color:#334155;">
                Afin d'améliorer continuellement la qualité de nos activités académiques et associatives, nous vous invitons à donner votre note (30 secondes) :
              </p>
              <div style="text-align:center; margin:20px 0;">
                <a href="{{ $surveyUrl }}" style="display:inline-block; background-color:#DFA642; color:#0B1F3F; text-decoration:none; padding:12px 26px; border-radius:10px; font-size:14px; font-weight:bold;">
                  ⭐ Évaluer l'événement maintenant
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc; padding:14px 24px; border-top:1px solid #e2e8f0; font-size:11px; color:#64748b; text-align:center;">
              École Nationale de Commerce et de Gestion de Fès — Université Sidi Mohamed Ben Abdellah<br>
              Service Communication &amp; Vie Associative
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
