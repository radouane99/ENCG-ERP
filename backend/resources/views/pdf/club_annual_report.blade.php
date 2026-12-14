<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Rapport Annuel de la Vie Associative — ENCG Fès ({{ $academicYear }})</title>
<style>
  @page { margin: 13mm 13mm 14mm 13mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 9.8px; line-height: 1.4; margin: 0; }
  .zellige-bar { height: 6px; background: #0c2340; border-bottom: 2.5px solid #c59b27; margin-bottom: 10px; }
  .header-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .header-table td { vertical-align: middle; }
  .hero { background: #0c2340; color: #ffffff; padding: 12px 15px; border-radius: 6px; margin-bottom: 12px; }
  .hero h1 { margin: 0; font-size: 15px; text-transform: uppercase; letter-spacing: 0.5px; }
  .hero .sub { font-size: 9.5px; color: #e2c265; margin-top: 3px; }
  .kpi-table { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; }
  .kpi-card { background: #f8fafc; border: 1px solid #cbd5e1; border-top: 3px solid #0c2340; border-radius: 5px; padding: 8px; text-align: center; width: 25%; }
  .kpi-num { font-size: 15px; font-weight: bold; color: #0c2340; }
  .kpi-lbl { font-size: 8px; text-transform: uppercase; color: #475569; margin-top: 2px; }
  .section-title { background: #f1f5f9; border-left: 4px solid #c59b27; padding: 5px 9px; font-size: 10.5px; font-weight: bold; color: #0c2340; margin: 12px 0 6px 0; text-transform: uppercase; }
  .data-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .data-table th { background: #0c2340; color: #ffffff; font-size: 8.5px; text-transform: uppercase; padding: 5px 6px; text-align: left; }
  .data-table td { border: 1px solid #cbd5e1; padding: 5px 6px; font-size: 9px; }
  .data-table tr:nth-child(even) td { background: #f8fafc; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .rank-badge { display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; border-radius: 50%; background: #0c2340; color: #fff; font-weight: bold; font-size: 8.5px; }
  .rank-1 { background: #c59b27; color: #0c2340; }
  .photo-grid { width: 100%; border-collapse: separate; border-spacing: 6px; margin-top: 4px; }
  .photo-cell { width: 33.3%; border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px; text-align: center; vertical-align: top; }
  .photo-cell img { width: 100%; height: 82px; object-fit: cover; border-radius: 3px; }
  .photo-cap { font-size: 7.8px; color: #475569; margin-top: 3px; }
  .sign-table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  .sign-table td { width: 50%; text-align: center; vertical-align: top; }
  .sign-space { height: 50px; }
  .footer-note { text-align: center; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 10px; }
</style>
</head>
<body>
  <div class="zellige-bar"></div>

  <table class="header-table">
    <tr>
      <td style="width: 24%;">
        @if(!empty($ministryLogoBase64))
          <img src="{{ $ministryLogoBase64 }}" style="height: 40px;" alt="MESRSI">
        @else
          <div style="font-size: 8.5px; font-weight: bold; color: #0c2340;">ROYAUME DU MAROC<br>MESRSI</div>
        @endif
      </td>
      <td style="width: 52%; text-align: center;">
        <div style="font-size: 8.5px; color: #475569; font-weight: bold;">UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH — FÈS</div>
        <div style="font-size: 11.5px; color: #0c2340; font-weight: bold;">ÉCOLE NATIONALE DE COMMERCE ET DE GESTION — FÈS</div>
        <div style="font-size: 8.5px; color: #b48a1e; font-weight: bold;">SERVICE COMMUNICATION &amp; VIE ASSOCIATIVE</div>
      </td>
      <td style="width: 24%; text-align: right;">
        @if(!empty($encgLogoBase64))
          <img src="{{ $encgLogoBase64 }}" style="height: 40px;" alt="ENCG Fès">
        @endif
      </td>
    </tr>
  </table>

  <div class="hero">
    <h1>Rapport Officiel de la Vie Associative &amp; Bilan des Clubs</h1>
    <div class="sub">Année Universitaire {{ $academicYear }} &nbsp;|&nbsp; Édité le {{ $dateIssued }} &nbsp;|&nbsp; Destiné à la Direction &amp; au Conseil d'Établissement</div>
  </div>

  <table class="kpi-table">
    <tr>
      <td class="kpi-card">
        <div class="kpi-num">{{ $kpis['active_clubs'] ?? 0 }} / {{ $kpis['total_clubs'] ?? 0 }}</div>
        <div class="kpi-lbl">Clubs Actifs</div>
      </td>
      <td class="kpi-card">
        <div class="kpi-num">{{ $kpis['completed_activities'] ?? 0 }} / {{ $kpis['total_activities'] ?? 0 }}</div>
        <div class="kpi-lbl">Événements Réalisés</div>
      </td>
      <td class="kpi-card">
        <div class="kpi-num">{{ number_format((int) ($kpis['total_participants'] ?? 0), 0, ',', ' ') }}</div>
        <div class="kpi-lbl">Participants Impactés</div>
      </td>
      <td class="kpi-card">
        <div class="kpi-num">{{ number_format((float) ($kpis['total_spent_dh'] ?? 0), 0, ',', ' ') }} DH</div>
        <div class="kpi-lbl">Dépensé / {{ number_format((float) ($kpis['total_budget_dh'] ?? 0), 0, ',', ' ') }} DH</div>
      </td>
    </tr>
  </table>

  <div class="section-title">1. Classement des Clubs les Plus Actifs &amp; Exécution Budgétaire</div>
  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 6%;">Rang</th>
        <th style="width: 28%;">Club &amp; Genre</th>
        <th class="num" style="width: 9%;">Score</th>
        <th class="num" style="width: 10%;">Activités</th>
        <th class="num" style="width: 11%;">Participants</th>
        <th class="num" style="width: 12%;">Budget Total</th>
        <th class="num" style="width: 12%;">Dépensé</th>
        <th class="num" style="width: 12%;">Reliquat</th>
      </tr>
    </thead>
    <tbody>
      @forelse($clubs as $c)
        <tr>
          <td style="text-align: center;">
            <span class="rank-badge {{ ($c['rank'] ?? 9) === 1 ? 'rank-1' : '' }}">{{ $c['rank'] ?? '-' }}</span>
          </td>
          <td>
            <strong>{{ $c['name'] }}</strong><br>
            <span style="font-size: 8px; color: #64748b;">{{ $c['category'] ?? 'Associatif' }}</span>
          </td>
          <td class="num"><strong>{{ $c['activity_score'] ?? 0 }}</strong></td>
          <td class="num">{{ $c['activities_completed'] ?? 0 }} / {{ $c['activities_total'] ?? 0 }}</td>
          <td class="num">{{ $c['total_participants'] ?? 0 }}</td>
          <td class="num">{{ number_format((float) ($c['total_budget_dh'] ?? 0), 0, ',', ' ') }} DH</td>
          <td class="num">{{ number_format((float) ($c['total_spent_dh'] ?? 0), 0, ',', ' ') }} DH</td>
          <td class="num"><strong>{{ number_format((float) ($c['remaining_budget_dh'] ?? 0), 0, ',', ' ') }} DH</strong></td>
        </tr>
      @empty
        <tr><td colspan="8" style="text-align: center; color: #64748b;">Aucun club enregistré.</td></tr>
      @endforelse
    </tbody>
  </table>

  <div class="section-title">2. Synthèse des Événements &amp; Intervenants</div>
  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 13%;">Date</th>
        <th style="width: 28%;">Événement</th>
        <th style="width: 20%;">Club</th>
        <th style="width: 13%;">Statut</th>
        <th class="num" style="width: 12%;">Participants</th>
        <th class="num" style="width: 14%;">Coût Réel</th>
      </tr>
    </thead>
    <tbody>
      @forelse(array_slice($activities, 0, 14) as $act)
        <tr>
          <td>{{ $act['event_date'] ?? '—' }}</td>
          <td><strong>{{ $act['title'] }}</strong><br><span style="font-size: 8px; color: #64748b;">{{ $act['location'] ?? '' }}</span></td>
          <td>{{ $act['club_name'] ?? '' }}</td>
          <td>{{ strtoupper($act['status'] ?? '') }}</td>
          <td class="num">{{ (int) ($act['participants_count'] ?? 0) + (int) ($act['external_guests_count'] ?? 0) }}</td>
          <td class="num">{{ number_format((float) ($act['total_spent_dh'] ?? 0), 0, ',', ' ') }} DH</td>
        </tr>
      @empty
        <tr><td colspan="6" style="text-align: center; color: #64748b;">Aucune activité déclarée pour le moment.</td></tr>
      @endforelse
    </tbody>
  </table>

  @if(!empty($featuredPhotos))
    <div class="section-title">3. Rétrospective Photographique des Événements</div>
    <table class="photo-grid">
      <tr>
        @foreach(array_slice($featuredPhotos, 0, 3) as $ph)
          <td class="photo-cell">
            <img src="{{ $ph['src'] }}" alt="Photo">
            <div class="photo-cap"><strong>{{ $ph['club'] }}</strong> — {{ $ph['caption'] }}</div>
          </td>
        @endforeach
      </tr>
    </table>
  @endif

  <table class="sign-table">
    <tr>
      <td>
        <div style="font-weight: bold; color: #0c2340;">Responsable Communication &amp; Vie Associative</div>
        <div class="sign-space"></div>
        <div style="font-size: 8.5px; color: #64748b;">Signature &amp; Visa</div>
      </td>
      <td>
        <div style="font-weight: bold; color: #0c2340;">Le Directeur de l'ENCG Fès</div>
        <div class="sign-space"></div>
        <div style="font-size: 8.5px; color: #64748b;">Cachet &amp; Approbation</div>
      </td>
    </tr>
  </table>

  <div class="footer-note">
    ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · Rapport Officiel de la Vie Associative ({{ $academicYear }})
  </div>
</body>
</html>
