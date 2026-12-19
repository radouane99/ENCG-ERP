<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Fiche Technique &amp; Logistique — {{ $activity['title'] ?? 'Activité' }}</title>
  <style>
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9pt; color: #1e293b; line-height: 1.4; }
    .banner { background: #0B1F3F; color: #fff; padding: 12px 16px; border-radius: 6px; border-left: 5px solid #DFA642; margin-bottom: 12px; }
    .banner-tag { font-size: 7.2pt; text-transform: uppercase; letter-spacing: 1px; color: #DFA642; font-weight: bold; }
    .banner-title { font-size: 13.5pt; font-weight: bold; margin: 3px 0 2px; }
    .banner-sub { font-size: 8.2pt; color: #cbd5e1; }
    .section { margin-bottom: 11px; page-break-inside: avoid; }
    .section-title { font-size: 9.5pt; font-weight: bold; color: #0B1F3F; border-bottom: 1.5px solid #DFA642; padding-bottom: 2px; margin-bottom: 6px; text-transform: uppercase; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    .meta-table td { border: 1px solid #cbd5e1; padding: 5px 8px; font-size: 8.2pt; vertical-align: top; }
    .meta-label { font-size: 6.8pt; text-transform: uppercase; color: #64748b; font-weight: bold; display: block; margin-bottom: 1px; }
    .meta-val { font-weight: bold; color: #0B1F3F; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 8.2pt; }
    .data-table th { background: #0B1F3F; color: #fff; padding: 5px 7px; text-align: left; font-size: 7.4pt; text-transform: uppercase; }
    .data-table td { border: 1px solid #cbd5e1; padding: 5px 7px; vertical-align: top; }
    .pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 7.4pt; font-weight: bold; margin: 0 4px 4px 0; }
    .pill-on { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .pill-off { background: #f8fafc; color: #94a3b8; border: 1px solid #e2e8f0; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 7px 10px; font-size: 8.5pt; }
    .sig-table { width: 100%; border-collapse: collapse; margin-top: 14px; page-break-inside: avoid; }
    .sig-table td { width: 33.3%; text-align: center; vertical-align: top; padding: 8px; border: 1px solid #cbd5e1; height: 70px; font-size: 7.8pt; }
    .sig-title { font-weight: bold; color: #0B1F3F; text-transform: uppercase; font-size: 7.2pt; margin-bottom: 5px; }
  </style>
</head>
<body>
  <div class="banner">
    <div class="banner-tag">DOSSIER LOGISTIQUE &amp; TECHNIQUE &bull; RÉF : {{ $ref }} &bull; STATUT : {{ strtoupper($activity['status'] ?? 'VALIDE') }}</div>
    <div class="banner-title">{{ $activity['title'] ?? 'Événement ENCG Fès' }}</div>
    <div class="banner-sub">
      Organisateur : {{ $club['name'] ?? ($activity['club_name'] ?? 'Club ENCG Fès') }}
      &bull; Date : {{ $activity['event_date'] ?? '—' }} ({{ $activity['start_time'] ?? '14:00' }} – {{ $activity['end_time'] ?? '18:00' }})
      &bull; Lieu : {{ $activity['location'] ?? 'ENCG Fès' }}
    </div>
  </div>

  {{-- 1. Identification & Responsabilités --}}
  <div class="section">
    <div class="section-title">1. Fiche d'Identification &amp; Suivi des Responsabilités</div>
    <table class="meta-table">
      <tr>
        <td style="width:25%;"><span class="meta-label">Typologie</span><span class="meta-val">{{ $activity['type'] ?? 'Événement' }}</span></td>
        <td style="width:25%;"><span class="meta-label">Public Cible</span><span class="meta-val">{{ $activity['target_audience'] ?: 'Étudiants ENCG Fès' }}</span></td>
        <td style="width:25%;"><span class="meta-label">Capacité / Prévision</span><span class="meta-val">{{ !empty($activity['max_capacity']) ? $activity['max_capacity'].' places max' : (($activity['expected_participants'] ?? 0).' prévus') }}</span></td>
        <td style="width:25%;"><span class="meta-label">Budget Estimé</span><span class="meta-val">{{ number_format((float) ($activity['estimated_budget_dh'] ?? 0), 0, ',', ' ') }} DH</span></td>
      </tr>
      <tr>
        <td><span class="meta-label">Responsable Club</span><span class="meta-val">{{ $club['president_name'] ?? ($activity['submitted_by'] ?? 'Bureau Exécutif') }}</span></td>
        <td><span class="meta-label">Enseignant Encadrant</span><span class="meta-val">{{ $activity['supervisor_name'] ?: 'Non renseigné' }}</span></td>
        <td><span class="meta-label">Clôture Inscriptions</span><span class="meta-val">{{ $activity['registration_deadline'] ?: 'Ouvert jusqu\'au jour J' }}</span></td>
        <td><span class="meta-label">Partenaires / Sponsors</span><span class="meta-val">{{ $activity['sponsors'] ?: 'Aucun sponsor déclaré' }}</span></td>
      </tr>
    </table>
    @if(!empty($activity['theme']) || !empty($activity['objectives']))
      <div class="box">
        @if(!empty($activity['theme']))<strong>Thématique :</strong> {{ $activity['theme'] }}<br>@endif
        @if(!empty($activity['objectives']))<strong>Objectifs :</strong> {{ $activity['objectives'] }}@endif
      </div>
    @endif
  </div>

  {{-- 2. Besoins Logistiques, Techniques & Communication --}}
  @php
    $log = is_array($activity['logistics'] ?? null) ? $activity['logistics'] : [];
    $techMap = [
      'sound_system' => 'Sonorisation & Micros',
      'projector' => 'Vidéoprojecteur & Écran',
      'videoconference' => 'Visioconférence / Streaming',
      'furniture' => 'Mobilier & Aménagement',
      'vip_welcome' => 'Accueil VIP / Invités',
      'coffee_break' => 'Pause-café / Restauration',
      'transport_lodging' => 'Transport & Hébergement',
      'security_badges' => 'Badges Sécurité & Accès',
      'lighting' => 'Éclairage Scénique',
      'wifi_guest' => 'Accès Wi-Fi Invités',
    ];
    $comMap = [
      'poster_design' => 'Conception Affiche & Visuels',
      'social_media' => 'Publication Réseaux Sociaux',
      'press_release' => 'Communiqué de Presse',
      'official_invitation' => 'Invitation Officielle',
      'media_coverage' => 'Couverture Médiatique',
      'photo_video' => 'Reportage Photo & Vidéo',
    ];
  @endphp
  <div class="section">
    <div class="section-title">2. Besoins Logistiques &amp; Techniques</div>
    <div class="box">
      @foreach($techMap as $k => $lbl)
        <span class="pill {{ !empty($log[$k]) ? 'pill-on' : 'pill-off' }}">{{ !empty($log[$k]) ? '✓' : '○' }} {{ $lbl }}</span>
      @endforeach
      @if(!empty($log['notes']))
        <p style="margin:6px 0 0; font-size:8pt;"><strong>Précisions logistiques :</strong> {{ $log['notes'] }}</p>
      @endif
    </div>
  </div>

  <div class="section">
    <div class="section-title">3. Besoins en Communication &amp; Couverture Médiatique</div>
    <div class="box">
      @foreach($comMap as $k => $lbl)
        <span class="pill {{ !empty($log[$k]) ? 'pill-on' : 'pill-off' }}">{{ !empty($log[$k]) ? '✓' : '○' }} {{ $lbl }}</span>
      @endforeach
    </div>
  </div>

  {{-- 4. Programme Prévisionnel --}}
  <div class="section">
    <div class="section-title">4. Programme Prévisionnel ({{ count($activity['program_schedule'] ?? []) }} séquences)</div>
    @if(!empty($activity['program_schedule']))
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:18%;">Horaire</th>
            <th style="width:45%;">Séquence / Intervention</th>
            <th style="width:37%;">Intervenant / Modérateur</th>
          </tr>
        </thead>
        <tbody>
          @foreach($activity['program_schedule'] as $slot)
            <tr>
              <td><strong>{{ $slot['time'] ?? '—' }}</strong></td>
              <td>{{ $slot['title'] ?? '—' }}</td>
              <td>{{ $slot['speaker'] ?? '—' }}</td>
            </tr>
          @endforeach
        </tbody>
      </table>
    @else
      <div class="box">Programme détaillé en cours de finalisation ({{ $activity['start_time'] ?? '14:00' }} – {{ $activity['end_time'] ?? '18:00' }}).</div>
    @endif
  </div>

  {{-- 5. Intervenants & Invités Externes --}}
  <div class="section">
    <div class="section-title">5. Intervenants &amp; Accès Invités Externes</div>
    @if(!empty($activity['speakers']))
      <table class="data-table" style="margin-bottom:6px;">
        <thead>
          <tr>
            <th>Intervenant</th>
            <th>Fonction &amp; Organisme</th>
            <th>Titre de l'intervention</th>
          </tr>
        </thead>
        <tbody>
          @foreach($activity['speakers'] as $sp)
            <tr>
              <td><strong>{{ $sp['name'] ?? '—' }}</strong></td>
              <td>{{ $sp['role'] ?? 'Intervenant' }} — {{ $sp['organization'] ?? ($sp['affiliation'] ?? '—') }}</td>
              <td>{{ $sp['talk_title'] ?? '—' }}</td>
            </tr>
          @endforeach
        </tbody>
      </table>
    @endif
    @if(!empty($activity['external_guests']))
      <table class="data-table">
        <thead>
          <tr>
            <th>Invité Externe (Contrôle Accès)</th>
            <th>CIN / Passeport</th>
            <th>Organisme</th>
            <th>Matricule Véhicule</th>
          </tr>
        </thead>
        <tbody>
          @foreach($activity['external_guests'] as $g)
            <tr>
              <td><strong>{{ $g['full_name'] ?? '—' }}</strong></td>
              <td>{{ $g['cin'] ?? '—' }}</td>
              <td>{{ $g['organization'] ?? '—' }}</td>
              <td>{{ $g['vehicle_plate'] ?? '—' }}</td>
            </tr>
          @endforeach
        </tbody>
      </table>
    @elseif(empty($activity['speakers']))
      <div class="box">Aucun intervenant ou invité externe déclaré à ce stade.</div>
    @endif
  </div>

  <table class="sig-table">
    <tr>
      <td>
        <div class="sig-title">Le Responsable du Club</div>
        <div>{{ $club['president_name'] ?? 'Bureau Exécutif' }}</div>
      </td>
      <td>
        <div class="sig-title">Service Communication &amp; Logistique</div>
        <div>Visa &amp; Disponibilité Moyens</div>
      </td>
      <td>
        <div class="sig-title">Direction ENCG Fès</div>
        <div>Édité le {{ $dateIssued }}</div>
      </td>
    </tr>
  </table>
</body>
</html>
