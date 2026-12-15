<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Liste Officielle de Présence — {{ $activity['title'] }}</title>
<style>
  @page { margin: 13mm 13mm 14mm 13mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 9.5px; line-height: 1.4; margin: 0; }
  .bar { height: 6px; background: #0c2340; border-bottom: 2.5px solid #c59b27; margin-bottom: 10px; }
  .banner { background: #0c2340; color: #fff; padding: 11px 14px; border-radius: 6px; margin-bottom: 12px; }
  .banner h1 { margin: 0; font-size: 13.5px; text-transform: uppercase; }
  .banner .sub { font-size: 9px; color: #fde68a; margin-top: 2px; }
  .tbl { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  .tbl th { background: #0c2340; color: #fff; font-size: 8.5px; text-transform: uppercase; padding: 6px; text-align: left; }
  .tbl td { border: 1px solid #cbd5e1; padding: 5px 6px; font-size: 9px; }
  .tbl tr:nth-child(even) td { background: #f8fafc; }
  .footer { text-align: center; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 10px; }
</style>
</head>
<body>
  <div class="bar"></div>
  <div class="banner">
    <h1>Feuille Officielle de Présence (Pointage QR Certifié)</h1>
    <div class="sub">{{ $activity['title'] }} · {{ $activity['club_name'] }} · Le {{ $activity['event_date'] }} ({{ $activity['location'] }}) · Total : {{ count($attendees) }} présent(s)</div>
  </div>

  <table class="tbl">
    <thead>
      <tr>
        <th style="width: 6%;">#</th>
        <th style="width: 26%;">Nom &amp; Prénom</th>
        <th style="width: 16%;">CNE / C.I.N</th>
        <th style="width: 24%;">Filière / Organisme</th>
        <th style="width: 12%;">Type</th>
        <th style="width: 16%;">Réf. Attestation</th>
      </tr>
    </thead>
    <tbody>
      @forelse($attendees as $i => $att)
        <tr>
          <td>{{ $i + 1 }}</td>
          <td><strong>{{ $att['full_name'] ?? '' }}</strong></td>
          <td>{{ $att['cne_or_cin'] ?? '' }}</td>
          <td>{{ $att['filiere_or_org'] ?? 'ENCG Fès' }}</td>
          <td>{{ ($att['attendee_type'] ?? 'student') === 'student' ? 'Étudiant' : 'Invité' }}</td>
          <td>{{ $att['ref'] ?? '' }}</td>
        </tr>
      @empty
        <tr><td colspan="6" style="text-align: center; color: #64748b;">Aucun participant pointé via QR pour le moment.</td></tr>
      @endforelse
    </tbody>
  </table>

  <div style="text-align: right; font-size: 9.5px; margin-top: 12px;">
    <strong>Certifié exact par le Service Communication &amp; Vie Associative — ENCG Fès</strong><br>
    Fès, le {{ $dateIssued }}
  </div>

  <div class="footer">
    ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · Justificatif officiel de présence (Conforme CNDP Loi 09-08)
  </div>
</body>
</html>
