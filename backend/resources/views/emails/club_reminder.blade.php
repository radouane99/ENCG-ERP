<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Relance Dossier Club — ENCG Fès</title>
</head>
<body style="margin:0; padding:0; background:#f1f5f9; font-family:Arial, Helvetica, sans-serif; color:#0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9; padding:24px 12px;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:14px; overflow:hidden; border:1px solid #e2e8f0;">
                    <tr>
                        <td style="background:#0c2340; padding:22px 26px; color:#ffffff;">
                            <div style="font-size:11px; font-weight:bold; letter-spacing:1.2px; text-transform:uppercase; color:#fbbf24;">
                                ENCG Fès · USMBA · Service Communication &amp; Vie Associative
                            </div>
                            <h1 style="margin:8px 0 0 0; font-size:19px; color:#ffffff;">
                                Relance de complétude de dossier
                            </h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 26px; font-size:14px; line-height:1.6;">
                            <p style="margin:0 0 12px 0;">Bonjour <strong>{{ $presidentName }}</strong>,</p>
                            <p style="margin:0 0 14px 0;">
                                Le Service Communication &amp; Vie Associative vous rappelle que le dossier de l’activité suivante pour le club
                                <strong>{{ $clubName }}</strong> nécessite votre action :
                            </p>
                            <div style="background:#fffbeb; border:1px solid #fcd34d; border-left:4px solid #f59e0b; border-radius:10px; padding:14px 16px; margin:16px 0;">
                                <div style="font-size:15px; font-weight:bold; color:#0c2340;">{{ $activityTitle }}</div>
                                <div style="font-size:12px; color:#64748b; margin-top:4px;">Date de l’événement : <strong>{{ $eventDate }}</strong></div>
                                <div style="font-size:13px; color:#92400e; font-weight:bold; margin-top:8px;">Objet : {{ $reasonLabel }}</div>
                                @if(!empty($customNote))
                                    <div style="font-size:12.5px; color:#334155; margin-top:6px;">{{ $customNote }}</div>
                                @endif
                            </div>
                            <p style="margin:0 0 18px 0;">
                                Merci de vous connecter à votre espace Bureau de Club afin de compléter les pièces manquantes (bilan de clôture, photos ou compléments demandés) pour finaliser l’archivage officiel.
                            </p>
                            <div style="text-align:center; margin:20px 0;">
                                <a href="{{ $portalUrl }}" style="display:inline-block; background:#0c2340; color:#fbbf24; text-decoration:none; font-weight:bold; font-size:13px; padding:12px 24px; border-radius:10px;">
                                    Ouvrir mon Espace Bureau de Club
                                </a>
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="background:#f8fafc; padding:14px 26px; font-size:11px; color:#64748b; text-align:center; border-top:1px solid #e2e8f0;">
                            ENCG Fès · Université Sidi Mohamed Ben Abdellah · Plateforme ERP Vie Associative
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
