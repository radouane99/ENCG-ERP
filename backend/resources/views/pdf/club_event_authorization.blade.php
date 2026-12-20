<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
@php
  $primary = $certTheme['primary_color'] ?? '#0c2340';
  $accent = $certTheme['accent_color'] ?? '#c59b27';
@endphp
<title>Autorisation Officielle — {{ $activity['title'] ?? 'Événement Club' }}</title>
<style>
  @page { margin: 12mm 13mm 12mm 13mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 10px; line-height: 1.4; margin: 0; }
  .zellige-frieze { width: 100%; height: 11px; display: block; margin-bottom: 8px; border-radius: 3px; }
  .zellige-frieze-bottom { width: 100%; height: 9px; display: block; margin-top: 8px; border-radius: 3px; }
  .title-banner {
    background: {{ $primary }};
    color: #ffffff;
    padding: 11px 14px;
    border-radius: 7px;
    border-bottom: 3px solid {{ $accent }};
    margin-bottom: 11px;
  }
  .title-banner h1 { margin: 0; font-size: 13.5px; letter-spacing: 0.6px; text-transform: uppercase; }
  .title-banner .sub { font-size: 9px; color: #fde68a; margin-top: 3px; }
  .meta-grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .meta-grid td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
  .meta-label { font-size: 8px; text-transform: uppercase; color: #475569; font-weight: bold; display: block; margin-bottom: 2px; }
  .meta-val { font-size: 10px; font-weight: bold; color: {{ $primary }}; }
  .section-title {
    background: #f8fafc;
    border-left: 4px solid {{ $accent }};
    border-bottom: 1px solid #e2e8f0;
    padding: 5px 9px;
    font-size: 10px;
    font-weight: bold;
    color: {{ $primary }};
    margin: 10px 0 6px 0;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }
  .checklist-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .checklist-table td { border: 1px solid #e2e8f0; padding: 5px 8px; width: 25%; font-size: 9.2px; }
  .chk-yes { color: #047857; font-weight: bold; }
  .chk-no { color: #94a3b8; }
  .data-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .data-table th { background: {{ $primary }}; color: #ffffff; font-size: 8.5px; text-transform: uppercase; padding: 6px 7px; text-align: left; }
  .data-table td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 9.2px; }
  .data-table tr:nth-child(even) td { background: #f8fafc; }
  .badge-ok { display: inline-block; padding: 2px 7px; border-radius: 10px; background: #dcfce7; color: #166534; font-weight: bold; font-size: 8.5px; }
  .badge-warn { display: inline-block; padding: 2px 7px; border-radius: 10px; background: #fef3c7; color: #92400e; font-weight: bold; font-size: 8.5px; }
  .footer-sign { width: 100%; border-collapse: collapse; margin-top: 12px; }
  .footer-sign td { width: 33.3%; vertical-align: top; text-align: center; padding: 5px; }
  .sign-box { border: 1px dashed #94a3b8; border-radius: 6px; height: 64px; margin-top: 4px; text-align: center; padding-top: 4px; }
  .small-note { font-size: 8px; color: #64748b; margin-top: 8px; text-align: center; }
</style>
</head>
<body>
  @if(!empty($zelligeFriezeBase64))
    <img src="{{ $zelligeFriezeBase64 }}" class="zellige-frieze" alt="Zellige Fassi">
  @endif

  <div class="title-banner">
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td>
          <div style="font-size: 8px; text-transform: uppercase; letter-spacing: 1px; color: #fde68a; font-weight: bold;">
            ENCG Fès (USMBA) · Service Communication &amp; Vie Associative
          </div>
          <h1>Autorisation Officielle d'Organisation &amp; Fiche Logistique</h1>
          <div class="sub">Réf. {{ $ref }} &nbsp;|&nbsp; Émise le {{ $dateIssued }} &nbsp;|&nbsp; À présenter au Service Logistique &amp; Sécurité Portail</div>
        </td>
        <td style="width: 56px; text-align: right;">
          @if(!empty($clubLogoBase64))
            <img src="{{ $clubLogoBase64 }}" style="height: 44px; width: 44px; object-fit: contain; background: #fff; border-radius: 7px; padding: 2px;" alt="Club">
          @endif
        </td>
      </tr>
    </table>
  </div>

  <table class="meta-grid">
    <tr>
      <td style="width: 55%;">
        <span class="meta-label">Intitulé de l'Événement</span>
        <span class="meta-val">{{ $activity['title'] }}</span>
      </td>
      <td style="width: 45%;">
        <span class="meta-label">Club Organisateur</span>
        <span class="meta-val">{{ $club['name'] ?? $activity['club_name'] }}</span>
        @if(!empty($club['slogan']))
          <div style="font-size: 8px; color: #64748b; font-style: italic;">« {{ $club['slogan'] }} »</div>
        @endif
      </td>
    </tr>
    <tr>
      <td>
        <span class="meta-label">Date &amp; Horaire</span>
        <span class="meta-val">{{ $activity['event_date'] }} &nbsp;({{ $activity['start_time'] ?? '14:00' }} — {{ $activity['end_time'] ?? '18:00' }})</span>
      </td>
      <td>
        <span class="meta-label">Lieu / Amphithéâtre</span>
        <span class="meta-val">{{ $activity['location'] }}</span>
      </td>
    </tr>
    <tr>
      <td>
        <span class="meta-label">Statut d'Autorisation &amp; Affiche Officielle</span>
        <span class="badge-ok">{{ strtoupper($activity['status'] ?? 'APPROUVÉ') }}</span>
        &nbsp;
        <span class="{{ ($activity['poster_status'] ?? '') === 'approved' ? 'badge-ok' : 'badge-warn' }}">
          Affiche : {{ ($activity['poster_status'] ?? '') === 'approved' ? 'VALIDÉE CHARTE ENCG' : 'EN ATTENTE' }}
        </span>
      </td>
      <td>
        <span class="meta-label">Public Attendu &amp; Budget Estimé</span>
        <span class="meta-val">{{ (int) ($activity['expected_participants'] ?? 0) }} participants &nbsp;|&nbsp; {{ number_format((float) ($activity['estimated_budget_dh'] ?? 0), 2, ',', ' ') }} DH</span>
      </td>
    </tr>
  </table>

  @php $log = $activity['logistics'] ?? []; @endphp
  <div class="section-title">1. Fiche Besoins Logistiques &amp; Techniques</div>
  <table class="checklist-table">
    <tr>
      <td>Sonorisation : <span class="{{ !empty($log['sono']) ? 'chk-yes' : 'chk-no' }}">{{ !empty($log['sono']) ? 'OUI ✓' : 'Non' }}</span></td>
      <td>Micros : <strong>{{ (int) ($log['micros_count'] ?? 0) }}</strong></td>
      <td>Vidéoprojecteur : <span class="{{ !empty($log['projector']) ? 'chk-yes' : 'chk-no' }}">{{ !empty($log['projector']) ? 'OUI ✓' : 'Non' }}</span></td>
      <td>Pupitre : <span class="{{ !empty($log['podium']) ? 'chk-yes' : 'chk-no' }}">{{ !empty($log['podium']) ? 'OUI ✓' : 'Non' }}</span></td>
    </tr>
    <tr>
      <td>Tables : <strong>{{ (int) ($log['tables_count'] ?? 0) }}</strong></td>
      <td>Chaises : <strong>{{ (int) ($log['chairs_count'] ?? 0) }}</strong></td>
      <td>Banderoles / Roll-up : <span class="{{ !empty($log['banners']) ? 'chk-yes' : 'chk-no' }}">{{ !empty($log['banners']) ? 'OUI ✓' : 'Non' }}</span></td>
      <td>Pause Café : <span class="{{ !empty($log['coffee_break']) ? 'chk-yes' : 'chk-no' }}">{{ !empty($log['coffee_break']) ? 'OUI ✓' : 'Non' }}</span></td>
    </tr>
  </table>
  @if(!empty($log['notes']))
    <div style="font-size: 9px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid {{ $primary }}; padding: 5px 8px; border-radius: 4px; margin-bottom: 8px;">
      <strong>Consignes logistiques :</strong> {{ $log['notes'] }}
    </div>
  @endif

  <div class="section-title">2. Liste Sécurité Portail — Invités Externes &amp; Intervenants Autorisés</div>
  @php
    $guests = is_array($activity['external_guests'] ?? null) ? $activity['external_guests'] : [];
    $speakers = is_array($activity['speakers'] ?? null) ? $activity['speakers'] : [];
    $seenNames = [];
    $securityRows = [];
    foreach ($guests as $g) {
      $key = mb_strtolower(trim((string) ($g['full_name'] ?? '')));
      if ($key !== '') {
        $seenNames[$key] = true;
        $securityRows[] = [
          'name' => $g['full_name'] ?? '',
          'cin' => ($g['cin'] ?? '') ?: 'Invité externe',
          'org' => ($g['organization'] ?? '') ?: '—',
          'plate' => ($g['vehicle_plate'] ?? '') ?: 'Piéton',
        ];
      }
    }
    foreach ($speakers as $sp) {
      $key = mb_strtolower(trim((string) ($sp['name'] ?? '')));
      if ($key !== '' && !isset($seenNames[$key])) {
        $seenNames[$key] = true;
        $securityRows[] = [
          'name' => $sp['name'] ?? '',
          'cin' => 'Intervenant ('.(($sp['role'] ?? '') ?: 'Conférencier').')',
          'org' => ($sp['organization'] ?? $sp['affiliation'] ?? '') ?: '—',
          'plate' => 'Accès VIP Portail',
        ];
      }
    }
  @endphp
  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 30%;">Nom &amp; Prénom</th>
        <th style="width: 22%;">C.I.N / Qualité</th>
        <th style="width: 28%;">Organisme / Entreprise</th>
        <th style="width: 20%;">Matricule Véhicule</th>
      </tr>
    </thead>
    <tbody>
      @forelse($securityRows as $row)
        <tr>
          <td><strong>{{ $row['name'] }}</strong></td>
          <td>{{ $row['cin'] }}</td>
          <td>{{ $row['org'] }}</td>
          <td>{{ $row['plate'] }}</td>
        </tr>
      @empty
        <tr>
          <td colspan="4" style="text-align: center; color: #64748b; font-style: italic;">Aucun invité externe déclaré — Événement strictement interne aux étudiants ENCG Fès.</td>
        </tr>
      @endforelse
    </tbody>
  </table>

  <table class="footer-sign">
    <tr>
      <td>
        <div style="font-weight: bold; color: {{ $primary }}; font-size: 9.2px;">Le Président du Club</div>
        <div style="font-size: 8px; color: #64748b;">{{ $club['president_name'] ?? 'Bureau Exécutif' }}</div>
        <div class="sign-box">
          @if(!empty($clubStampBase64))
            <img src="{{ $clubStampBase64 }}" style="height: 54px; max-width: 110px; object-fit: contain;" alt="Cachet Club">
          @endif
        </div>
      </td>
      <td>
        <div style="font-weight: bold; color: {{ $primary }}; font-size: 9.2px;">Agent Communication &amp; Clubs</div>
        <div style="font-size: 8px; color: #64748b;">Visa Conformité &amp; Logistique</div>
        <div class="sign-box">
          @if(!empty($qrBase64))
            <img src="{{ $qrBase64 }}" style="height: 54px;" alt="QR">
          @endif
        </div>
      </td>
      <td>
        <div style="font-weight: bold; color: {{ $primary }}; font-size: 9.2px;">La Direction — ENCG Fès</div>
        <div style="font-size: 8px; color: #64748b;">Cachet &amp; Accord Définitif</div>
        <div class="sign-box"></div>
      </td>
    </tr>
  </table>

  @if(!empty($zelligeFriezeBase64))
    <img src="{{ $zelligeFriezeBase64 }}" class="zellige-frieze-bottom" alt="Zellige Fassi">
  @endif

  <div class="small-note">
    ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · Route d'Immouzer, B.P. A81, Fès · Réf. {{ $ref }}
  </div>
</body>
</html>
