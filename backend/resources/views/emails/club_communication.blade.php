<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>{{ $mailSubject }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="height:6px;background-color:#c59b27;"></td>
    </tr>
    <tr>
      <td style="background-color:#0c2340;padding:22px 26px;color:#ffffff;">
        <div style="font-size:11px;font-weight:bold;letter-spacing:1px;color:#fde68a;text-transform:uppercase;">
          ENCG FÈS — SERVICE COMMUNICATION &amp; VIE ASSOCIATIVE
        </div>
        <h1 style="margin:6px 0 0 0;font-size:19px;line-height:1.3;color:#ffffff;">{{ $headline }}</h1>
        <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">Club destinataire : <strong>{{ $clubName }}</strong></div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;font-size:14px;line-height:1.65;color:#1e293b;">
        <p style="margin:0 0 14px 0;white-space:pre-line;">{{ $bodyText }}</p>

        @if(!empty($deadline))
          <div style="margin:14px 0;padding:10px 14px;background-color:#fef9e7;border-left:4px solid #c59b27;border-radius:6px;font-size:13px;color:#92400e;">
            <strong>Échéance souhaitée :</strong> {{ $deadline }}
          </div>
        @endif

        @if(!empty($actionUrl) && !empty($actionLabel))
          <div style="margin:22px 0;text-align:center;">
            <a href="{{ $actionUrl }}" style="display:inline-block;padding:12px 24px;background-color:#0c2340;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;border-radius:10px;">
              {{ $actionLabel }}
            </a>
          </div>
          <div style="font-size:11px;color:#64748b;word-break:break-all;text-align:center;">
            Lien direct : {{ $actionUrl }}
          </div>
        @endif
      </td>
    </tr>
    <tr>
      <td style="background-color:#f8fafc;padding:14px 26px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
        École Nationale de Commerce et de Gestion — Fès (USMBA) · Message automatique officiel ENCG ERP.
      </td>
    </tr>
  </table>
</body>
</html>
