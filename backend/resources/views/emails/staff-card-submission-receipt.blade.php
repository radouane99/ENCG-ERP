<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Confirmation dossier Carte Professionnelle — ENCG Fès</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7FB;font-family:Arial,Helvetica,sans-serif;color:#0A1E3D;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F7FB;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #DCE5F0;">
          <tr>
            <td style="background-color:#0B1F3F;padding:20px 28px;border-bottom:4px solid #DFA642;">
              <div style="font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#F4D37E;">
                Royaume du Maroc · MESRSI · USMBA Fès
              </div>
              <div style="font-size:18px;font-weight:bold;color:#FFFFFF;margin-top:4px;">
                École Nationale de Commerce et de Gestion — Fès
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:18px;color:#0B1F3F;">
                Accusé de réception — Dossier Carte Professionnelle
              </h1>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                Bonjour <strong>{{ $fullName }}</strong>,
              </p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#334155;">
                Nous confirmons la bonne réception de votre fiche d’identité et de votre photo 35×45 mm pour l’établissement de votre <strong>Carte Professionnelle d’État</strong>. Vos données ont été chiffrées (AES-256) et transmises à l’Administration.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F0F9F4;border:1px solid #B7E4C7;border-radius:8px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 18px;font-size:13px;line-height:1.7;color:#0A1E3D;">
                    <div><strong>Référence de dossier :</strong> <span style="font-family:monospace;color:#006233;">{{ $submissionRef }}</span></div>
                    <div><strong>Cadre / Grade :</strong> {{ $cadre }}</div>
                    <div><strong>Service :</strong> {{ $service }}</div>
                    <div><strong>Date de transmission :</strong> {{ $submittedAt }}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 12px 0;font-size:12px;line-height:1.6;color:#64748B;">
                Conformément à la <strong>Loi 09-08 (CNDP)</strong>, vos données personnelles sont strictement réservées à la fabrication et à la vérification d’authenticité de votre carte professionnelle.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0B1F3F;padding:14px 28px;font-size:11px;color:#CBD5E1;text-align:center;">
              ENCG Fès · Route d’Immouzer, B.P. A81 · www.encg.usmba.ac.ma
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
