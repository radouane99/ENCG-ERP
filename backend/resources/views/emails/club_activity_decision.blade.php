<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>{{ $decisionLabel }} — ENCG Fès</title>
</head>
<body style="margin:0; padding:0; background-color:#f4f6fa; font-family:Arial, Helvetica, sans-serif; color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f6fa; padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px; width:100%; background:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0B1F3F; padding:22px 28px; border-bottom:4px solid #DFA642;">
              <div style="font-size:11px; text-transform:uppercase; letter-spacing:1.2px; color:#DFA642; font-weight:bold;">
                ENCG Fès · Service Communication &amp; Vie Associative
              </div>
              <div style="font-size:20px; font-weight:bold; color:#ffffff; margin-top:6px;">
                {{ $decisionLabel }}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px; font-size:14px; line-height:1.6; color:#334155;">
              <p style="margin:0 0 14px;">Bonjour,</p>
              <p style="margin:0 0 14px;">
                Le Service Communication &amp; Vie Associative de l'ENCG Fès vient de mettre à jour le dossier du club
                <strong style="color:#0B1F3F;">{{ $clubName }}</strong> concernant :
              </p>
              <div style="background:#f8fafc; border-left:4px solid {{ $decisionStatus === 'approved' ? '#059669' : ($decisionStatus === 'rejected' ? '#e11d48' : '#d97706') }}; padding:14px 16px; border-radius:6px; margin:16px 0;">
                <div style="font-size:15px; font-weight:bold; color:#0B1F3F;">{{ $activityTitle }}</div>
                <div style="font-size:12px; font-weight:bold; margin-top:4px; color:{{ $decisionStatus === 'approved' ? '#047857' : ($decisionStatus === 'rejected' ? '#be123c' : '#b45309') }};">
                  Statut : {{ $decisionLabel }}
                </div>
                @if(!empty($adminNote))
                  <div style="font-size:13px; color:#475569; margin-top:8px;">
                    <strong>Note de l'Agent Communication :</strong> {{ $adminNote }}
                  </div>
                @endif
              </div>

              @if($decisionStatus === 'approved')
                <p style="margin:0 0 18px;">
                  Les étapes <strong>Phase 2 (QR Code de présence, Autorisation officielle PDF, Suivi en direct)</strong>
                  et <strong>Phase 3 (Clôture, Certificats &amp; Rapport Post-Événement)</strong> sont désormais débloquées dans votre espace <em>Mon Club</em>.
                </p>
              @elseif($decisionStatus === 'changes_requested')
                <p style="margin:0 0 18px;">
                  Merci de consulter la remarque ci-dessus et de compléter votre dossier dans votre espace <em>Mon Club</em> pour finaliser la validation.
                </p>
              @endif

              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0 8px;">
                <tr>
                  <td style="background-color:#0B1F3F; border-radius:8px;">
                    <a href="{{ $actionUrl }}" style="display:inline-block; padding:12px 22px; color:#DFA642; text-decoration:none; font-size:13px; font-weight:bold;">
                      Ouvrir mon espace Club →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc; padding:14px 28px; border-top:1px solid #e2e8f0; font-size:11px; color:#64748b; text-align:center;">
              ENCG Fès — Université Sidi Mohamed Ben Abdellah · Portail ERP Officiel
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
