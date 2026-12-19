<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Affiche QR Pointage — {{ $activity['title'] ?? 'Événement' }}</title>
  <style>
    body { font-family: 'DejaVu Sans', sans-serif; color: #0B1F3F; margin: 0; padding: 0; }
    .poster-outer {
      border: 2.5px solid #0B1F3F;
      border-radius: 14px;
      padding: 4px;
      margin-top: 6px;
      background: #ffffff;
    }
    .poster-inner {
      border: 1px solid #DFA642;
      border-radius: 10px;
      overflow: hidden;
    }
    .hero {
      background: #0B1F3F;
      color: #ffffff;
      text-align: center;
      padding: 18px 22px 16px;
      border-bottom: 4px solid #DFA642;
    }
    .club-badge {
      display: inline-block;
      background: #DFA642;
      color: #0B1F3F;
      padding: 4px 16px;
      border-radius: 14px;
      font-size: 9.5pt;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-bottom: 8px;
    }
    .event-title {
      font-size: 21pt;
      font-weight: bold;
      color: #ffffff;
      margin: 4px 0 4px;
      line-height: 1.2;
    }
    .event-theme {
      font-size: 10pt;
      color: #E2E8F0;
      font-style: italic;
      margin-top: 4px;
    }
    .info-table {
      width: 100%;
      border-collapse: collapse;
      background: #F8FAFC;
      border-bottom: 1.5px solid #E2E8F0;
    }
    .info-table td {
      width: 33.33%;
      text-align: center;
      padding: 9px 8px;
      border-right: 1px solid #E2E8F0;
      vertical-align: middle;
    }
    .info-table td:last-child { border-right: none; }
    .info-lbl {
      font-size: 7.2pt;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      color: #64748B;
      font-weight: bold;
    }
    .info-val {
      font-size: 10.5pt;
      font-weight: bold;
      color: #0B1F3F;
      margin-top: 2px;
    }
    .body-area {
      padding: 16px 22px 14px;
      text-align: center;
    }
    .qr-card-table {
      margin: 0 auto 14px;
      border-collapse: collapse;
      width: 280px;
      border: 3px solid #DFA642;
      border-radius: 12px;
      background: #ffffff;
    }
    .qr-card-header {
      background: #0B1F3F;
      color: #DFA642;
      font-size: 8.5pt;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 1px;
      padding: 7px 10px;
      text-align: center;
    }
    .qr-card-body {
      padding: 14px;
      text-align: center;
      background: #ffffff;
    }
    .cta-title {
      font-size: 14.5pt;
      font-weight: bold;
      color: #0B1F3F;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin: 2px 0 5px;
    }
    .cta-sub {
      font-size: 9.8pt;
      color: #334155;
      line-height: 1.45;
      margin: 0 auto 14px;
      width: 88%;
    }
    .steps-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 8px 0;
      margin: 0 auto 12px;
    }
    .step-box {
      width: 33.33%;
      background: #F8FAFC;
      border: 1.5px solid #CBD5E1;
      border-top: 3px solid #0B1F3F;
      border-radius: 8px;
      padding: 9px 8px;
      text-align: center;
      vertical-align: top;
    }
    .step-badge-table {
      margin: 0 auto 5px;
      border-collapse: collapse;
    }
    .step-badge-cell {
      width: 24px;
      height: 24px;
      background: #0B1F3F;
      color: #DFA642;
      font-weight: bold;
      font-size: 10pt;
      text-align: center;
      vertical-align: middle;
      border-radius: 12px;
    }
    .step-title {
      font-size: 9.5pt;
      font-weight: bold;
      color: #0B1F3F;
      margin-bottom: 2px;
    }
    .step-desc {
      font-size: 8.2pt;
      color: #475569;
    }
    .url-pill {
      background: #F1F5F9;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 8.2pt;
      font-family: monospace;
      color: #334155;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="poster-outer">
    <div class="poster-inner">
      {{-- Navy & Gold Hero --}}
      <div class="hero">
        @if(!empty($clubLogoBase64))
          <div style="margin-bottom: 8px;">
            <img src="{{ $clubLogoBase64 }}" alt="Logo Club" width="46" height="46" style="background:#ffffff; padding:3px; border-radius:8px; border:1.5px solid #DFA642;" />
          </div>
        @endif
        <div class="club-badge">{{ $club['name'] ?? ($activity['club_name'] ?? 'Club ENCG Fès') }}</div>
        <div class="event-title">{{ $activity['title'] ?? 'Événement ENCG Fès' }}</div>
        @if(!empty($activity['theme']))
          <div class="event-theme">« {{ $activity['theme'] }} »</div>
        @endif
      </div>

      {{-- 3-Column Event Meta Strip --}}
      <table class="info-table">
        <tr>
          <td>
            <div class="info-lbl">Date</div>
            <div class="info-val">{{ $activity['event_date'] ?? '—' }}</div>
          </td>
          <td>
            <div class="info-lbl">Horaire</div>
            <div class="info-val">{{ $activity['start_time'] ?? '14:00' }} – {{ $activity['end_time'] ?? '18:00' }}</div>
          </td>
          <td>
            <div class="info-lbl">Salle / Amphithéâtre</div>
            <div class="info-val">{{ $activity['location'] ?? 'ENCG Fès' }}</div>
          </td>
        </tr>
      </table>

      {{-- Main Visual (Event Poster + QR Code) & Instructions --}}
      <div class="body-area">
        @if(!empty($posterBase64))
          <table style="width:100%; border-collapse:separate; border-spacing:12px 0; margin:0 auto 12px;">
            <tr>
              <td style="width:52%; vertical-align:middle; text-align:center; background:#F8FAFC; border:2px solid #CBD5E1; border-radius:12px; padding:10px;">
                <div style="font-size:7.5pt; font-weight:bold; text-transform:uppercase; letter-spacing:0.8px; color:#64748B; margin-bottom:6px;">Affiche Officielle de l'Événement</div>
                <img src="{{ $posterBase64 }}" alt="Affiche Officielle" style="max-width:245px; max-height:270px; width:auto; height:auto; border-radius:8px; border:1px solid #E2E8F0; display:block; margin:0 auto;" />
              </td>
              <td style="width:48%; vertical-align:middle; text-align:center;">
                <table class="qr-card-table" style="width:235px; margin:0 auto;">
                  <tr>
                    <td class="qr-card-header">QR Code Officiel &bull; Pointage</td>
                  </tr>
                  <tr>
                    <td class="qr-card-body" style="padding:12px;">
                      <img src="{{ $eventQrBase64 }}" alt="QR Code Pointage" width="195" height="195" style="width:195px; height:195px; display:block; margin:0 auto;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        @else
          <table class="qr-card-table">
            <tr>
              <td class="qr-card-header">QR Code Officiel &bull; Pointage &amp; Inscription</td>
            </tr>
            <tr>
              <td class="qr-card-body">
                <img src="{{ $eventQrBase64 }}" alt="QR Code Pointage" width="235" height="235" style="width:235px; height:235px; display:block; margin:0 auto;" />
              </td>
            </tr>
          </table>
        @endif

        <div class="cta-title">Scannez à l'entrée avec votre téléphone</div>
        <div class="cta-sub">
          Enregistrez votre présence en <strong>10 secondes</strong> (sans créer de compte) et récupérez immédiatement votre <strong>Attestation de Participation officielle PDF</strong>.
        </div>

        <table class="steps-table">
          <tr>
            <td class="step-box">
              <table class="step-badge-table"><tr><td class="step-badge-cell">1</td></tr></table>
              <div class="step-title">Scannez le QR</div>
              <div class="step-desc">Avec l'appareil photo du téléphone</div>
            </td>
            <td class="step-box">
              <table class="step-badge-table"><tr><td class="step-badge-cell">2</td></tr></table>
              <div class="step-title">Validez votre nom</div>
              <div class="step-desc">Nom, CNE/CIN &amp; Filière</div>
            </td>
            <td class="step-box">
              <table class="step-badge-table"><tr><td class="step-badge-cell">3</td></tr></table>
              <div class="step-title">Attestation PDF</div>
              <div class="step-desc">Téléchargement instantané</div>
            </td>
          </tr>
        </table>

        <div class="url-pill">Lien direct : {{ $checkinUrl }}</div>
      </div>
    </div>
  </div>
</body>
</html>
