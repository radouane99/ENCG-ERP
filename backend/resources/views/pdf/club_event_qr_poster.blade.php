<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Affiche QR Pointage — {{ $activity['title'] ?? 'Événement' }}</title>
  <style>
    body { font-family: 'DejaVu Sans', sans-serif; color: #0B1F3F; text-align: center; margin: 0; padding: 0; }
    .frame { border: 3px solid #0B1F3F; border-radius: 14px; padding: 24px 28px; margin-top: 8px; }
    .club-pill { display: inline-block; background: #FEF3C7; color: #92400E; border: 1.5px solid #DFA642; padding: 6px 18px; border-radius: 20px; font-size: 11pt; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; }
    .title { font-size: 23pt; font-weight: bold; color: #0B1F3F; margin: 4px 0 8px; line-height: 1.2; }
    .theme { font-size: 11.5pt; color: #475569; font-style: italic; margin-bottom: 14px; }
    .meta-bar { background: #0B1F3F; color: #ffffff; border-radius: 10px; padding: 12px 16px; margin: 0 auto 22px; font-size: 11pt; font-weight: bold; border-bottom: 4px solid #DFA642; }
    .meta-bar span { color: #DFA642; }
    .qr-wrap { display: inline-block; padding: 18px; background: #ffffff; border: 4px solid #DFA642; border-radius: 16px; margin: 6px auto 18px; }
    .qr-wrap img { width: 255px; height: 255px; display: block; }
    .cta { font-size: 16pt; font-weight: bold; color: #0B1F3F; margin: 6px 0 6px; text-transform: uppercase; }
    .sub { font-size: 11pt; color: #334155; max-width: 440px; margin: 0 auto 14px; line-height: 1.45; }
    .steps-table { width: 100%; border-collapse: separate; border-spacing: 10px 0; margin-top: 10px; }
    .step-cell { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 8px; width: 33.3%; font-size: 9.5pt; color: #1E293B; }
    .step-num { display: inline-block; width: 22px; height: 22px; line-height: 22px; border-radius: 11px; background: #0B1F3F; color: #DFA642; font-weight: bold; font-size: 10pt; margin-bottom: 4px; }
    .url-box { margin-top: 14px; font-size: 8.5pt; color: #64748B; font-family: monospace; }
  </style>
</head>
<body>
  <div class="frame">
    <div class="club-pill">{{ $club['name'] ?? ($activity['club_name'] ?? 'Club ENCG Fès') }}</div>
    <div class="title">{{ $activity['title'] ?? 'Événement ENCG Fès' }}</div>
    @if(!empty($activity['theme']))
      <div class="theme">« {{ $activity['theme'] }} »</div>
    @endif

    <div class="meta-bar">
      <span>Date :</span> {{ $activity['event_date'] ?? '—' }}
      &nbsp;&bull;&nbsp;
      <span>Horaire :</span> {{ $activity['start_time'] ?? '14:00' }} – {{ $activity['end_time'] ?? '18:00' }}
      &nbsp;&bull;&nbsp;
      <span>Lieu :</span> {{ $activity['location'] ?? 'ENCG Fès' }}
    </div>

    <div class="qr-wrap">
      <img src="{{ $qrBase64 }}" alt="QR Code Pointage" />
    </div>

    <div class="cta">Scannez à l'entrée avec votre téléphone</div>
    <div class="sub">
      Enregistrez votre présence en <strong>10 secondes</strong> (sans créer de compte) et récupérez immédiatement votre <strong>Attestation de Participation officielle PDF</strong>.
    </div>

    <table class="steps-table">
      <tr>
        <td class="step-cell">
          <div class="step-num">1</div><br>
          <strong>Scannez le QR</strong><br>
          Appareil photo du téléphone
        </td>
        <td class="step-cell">
          <div class="step-num">2</div><br>
          <strong>Validez votre nom</strong><br>
          Nom, CNE/CIN &amp; Filière
        </td>
        <td class="step-cell">
          <div class="step-num">3</div><br>
          <strong>Attestation PDF</strong><br>
          Téléchargement instantané
        </td>
      </tr>
    </table>

    <div class="url-box">{{ $checkinUrl }}</div>
  </div>
</body>
</html>
