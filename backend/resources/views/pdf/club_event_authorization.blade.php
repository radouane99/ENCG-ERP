<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Autorisation d'Organisation & Fiche Logistique — {{ $activity['title'] ?? 'Événement Club' }}</title>
<style>
  @page { margin: 14mm 14mm 14mm 14mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.4; margin: 0; }
  .zellige-bar { height: 6px; background: #0c2340; border-bottom: 2.5px solid #c59b27; margin-bottom: 10px; }
  .header-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .header-table td { vertical-align: middle; }
  .title-banner { background: #0c2340; color: #ffffff; padding: 10px 14px; border-radius: 6px; margin-bottom: 12px; }
  .title-banner h1 { margin: 0; font-size: 14px; letter-spacing: 0.5px; text-transform: uppercase; }
  .title-banner .sub { font-size: 9.5px; color: #e2c265; margin-top: 3px; }
  .meta-grid { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  .meta-grid td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
  .meta-label { font-size: 8.5px; text-transform: uppercase; color: #475569; font-weight: bold; display: block; margin-bottom: 2px; }
  .meta-val { font-size: 10.5px; font-weight: bold; color: #0c2340; }
  .section-title { background: #f1f5f9; border-left: 4px solid #0c2340; padding: 5px 9px; font-size: 11px; font-weight: bold; color: #0c2340; margin: 12px 0 6px 0; text-transform: uppercase; }
  .checklist-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .checklist-table td { border: 1px solid #e2e8f0; padding: 5px 8px; width: 25%; font-size: 9.8px; }
  .chk-yes { color: #047857; font-weight: bold; }
  .chk-no { color: #94a3b8; }
  .data-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .data-table th { background: #0c2340; color: #ffffff; font-size: 9px; text-transform: uppercase; padding: 6px 7px; text-align: left; }
  .data-table td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 9.5px; }
  .badge-ok { display: inline-block; padding: 2px 7px; border-radius: 10px; background: #dcfce7; color: #166534; font-weight: bold; font-size: 9px; }
  .badge-warn { display: inline-block; padding: 2px 7px; border-radius: 10px; background: #fef3c7; color: #92400e; font-weight: bold; font-size: 9px; }
  .footer-sign { width: 100%; border-collapse: collapse; margin-top: 16px; }
  .footer-sign td { width: 33.3%; vertical-align: top; text-align: center; padding: 6px; }
  .sign-box { border: 1px dashed #94a3b8; border-radius: 6px; height: 64px; margin-top: 5px; }
  .small-note { font-size: 8.5px; color: #64748b; margin-top: 10px; border-top: 1px solid #e2e8f0; padding-top: 5px; text-align: center; }
</style>
</head>
<body>
  <div class="zellige-bar"></div>

  <table class="header-table">
    <tr>
      <td style="width: 24%;">
        @if(!empty($ministryLogoBase64))
          <img src="{{ $ministryLogoBase64 }}" style="height: 44px;" alt="MESRSI">
        @else
          <div style="font-size: 9px; font-weight: bold; color: #0c2340;">ROYAUME DU MAROC<br>MESRSI</div>
        @endif
      </td>
      <td style="width: 52%; text-align: center;">
        <div style="font-size: 9px; color: #475569; font-weight: bold;">UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH — FÈS</div>
        <div style="font-size: 12px; color: #0c2340; font-weight: bold; margin-top: 2px;">ÉCOLE NATIONALE DE COMMERCE ET DE GESTION — FÈS</div>
        <div style="font-size: 9px; color: #b48a1e; font-weight: bold; margin-top: 2px;">SERVICE COMMUNICATION &amp; VIE ASSOCIATIVE</div>
      </td>
      <td style="width: 24%; text-align: right;">
        @if(!empty($encgLogoBase64))
          <img src="{{ $encgLogoBase64 }}" style="height: 44px;" alt="ENCG Fès">
        @elseif(!empty($clubLogoBase64))
          <img src="{{ $clubLogoBase64 }}" style="height: 44px;" alt="Club">
        @endif
      </td>
    </tr>
  </table>

  <div class="title-banner">
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td>
          <h1>Autorisation Officielle d'Organisation &amp; Fiche Logistique</h1>
          <div class="sub">Réf. {{ $ref }} &nbsp;|&nbsp; Émise le {{ $dateIssued }} &nbsp;|&nbsp; À présenter au Service Logistique &amp; Sécurité Portail</div>
        </td>
        <td style="width: 56px; text-align: right;">
          @if(!empty($clubLogoBase64))
            <img src="{{ $clubLogoBase64 }}" style="height: 42px; width: 42px; object-fit: contain; background: #fff; border-radius: 6px; padding: 2px;" alt="Club">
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
          <div style="font-size: 8.5px; color: #64748b; font-style: italic;">« {{ $club['slogan'] }} »</div>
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
          Affiche : {{ ($activity['poster_status'] ?? '') === 'approved' ? 'VALIDÉE CHARTE ENCG' : 'EN ATTENTE / NON SOUMISE' }}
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
    <div style="font-size: 9.5px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 6px 8px; border-radius: 4px; margin-bottom: 8px;">
      <strong>Consignes logistiques :</strong> {{ $log['notes'] }}
    </div>
  @endif

  <div class="section-title">2. Liste Sécurité Portail — Invités Externes &amp; Intervenants Autorisés</div>
  @php
    $guests = is_array($activity['external_guests'] ?? null) ? $activity['external_guests'] : [];
    $speakers = is_array($activity['speakers'] ?? null) ? $activity['speakers'] : [];
  @endphp
  <table class="data-table">
    <thead>
      <tr>
        <th style="width: 30%;">Nom &amp; Prénom</th>
        <th style="width: 18%;">C.I.N / Qualité</th>
        <th style="width: 32%;">Organisme / Entreprise</th>
        <th style="width: 20%;">Matricule Véhicule</th>
      </tr>
    </thead>
    <tbody>
      @foreach($guests as $g)
        <tr>
          <td><strong>{{ $g['full_name'] ?? '' }}</strong></td>
          <td>{{ $g['cin'] ?: 'Invité externe' }}</td>
          <td>{{ $g['organization'] ?: '—' }}</td>
          <td>{{ $g['vehicle_plate'] ?: 'Piéton' }}</td>
        </tr>
      @endforeach
      @foreach($speakers as $sp)
        <tr>
          <td><strong>{{ $sp['name'] ?? '' }}</strong></td>
          <td>Intervenant ({{ $sp['role'] ?: 'Conférencier' }})</td>
          <td>{{ $sp['organization'] ?: '—' }}</td>
          <td>Accès VIP Portail</td>
        </tr>
      @endforeach
      @if(count($guests) === 0 && count($speakers) === 0)
        <tr>
          <td colspan="4" style="text-align: center; color: #64748b; font-style: italic;">Aucun invité externe déclaré — Événement strictement interne aux étudiants ENCG Fès.</td>
        </tr>
      @endif
    </tbody>
  </table>

  <table class="footer-sign">
    <tr>
      <td>
        <div style="font-weight: bold; color: #0c2340; font-size: 9.5px;">Le Président du Club</div>
        <div style="font-size: 8.5px; color: #64748b;">{{ $club['president_name'] ?? 'Bureau Exécutif' }}</div>
        <div class="sign-box"></div>
      </td>
      <td>
        <div style="font-weight: bold; color: #0c2340; font-size: 9.5px;">Agent Communication &amp; Clubs</div>
        <div style="font-size: 8.5px; color: #64748b;">Visa Conformité &amp; Logistique</div>
        <div class="sign-box" style="padding-top: 4px;">
          @if(!empty($qrBase64))
            <img src="{{ $qrBase64 }}" style="height: 54px;" alt="QR">
          @endif
        </div>
      </td>
      <td>
        <div style="font-weight: bold; color: #0c2340; font-size: 9.5px;">La Direction — ENCG Fès</div>
        <div style="font-size: 8.5px; color: #64748b;">Cachet &amp; Accord Définitif</div>
        <div class="sign-box"></div>
      </td>
    </tr>
  </table>

  <div class="small-note">
    ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · Route d'Immouzer, B.P. A81, Fès · Document officiel généré par ENCG ERP ({{ $ref }}).
  </div>
</body>
</html>
