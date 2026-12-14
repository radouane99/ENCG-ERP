<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Votre Carte Professionnelle est prête — ENCG Fès</title>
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
              <h1 style="margin:0 0 12px 0;font-size:18px;color:#006233;">
                Votre Carte Professionnelle est prête au retrait
              </h1>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                Bonjour <strong>{{ $fullName }}</strong>,
              </p>
              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#334155;">
                Votre <strong>Carte Professionnelle officielle</strong> (PVC CR80) a été éditée et activée dans le registre sécurisé de l’ENCG Fès. Vous pouvez venir la retirer dès à présent.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;margin-bottom:20px;">
                <tr>
                  <td style="padding:14px 18px;font-size:13px;line-height:1.7;color:#0A1E3D;">
                    <div><strong>N° de carte :</strong> <span style="font-family:monospace;color:#133A72;font-weight:bold;">{{ $cardNumber }}</span></div>
                    <div><strong>Cadre / Grade :</strong> {{ $cadre }}</div>
                    <div><strong>Lieu de retrait :</strong> {{ $pickupLocation }}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:0;font-size:12px;line-height:1.6;color:#64748B;">
                Merci de vous munir de votre Carte Nationale d’Identité (C.I.N) lors du retrait.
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
