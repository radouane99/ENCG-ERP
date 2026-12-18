<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Rapport Post-Événement — {{ $activity['title'] ?? 'Activité' }}</title>
  <style>
    body { font-family: 'DejaVu Sans', sans-serif; font-size: 9.5pt; color: #1e293b; line-height: 1.45; }
    .banner { background: #0B1F3F; color: #fff; padding: 14px 18px; border-radius: 6px; border-left: 5px solid #DFA642; margin-bottom: 14px; }
    .banner-tag { font-size: 7.5pt; text-transform: uppercase; letter-spacing: 1px; color: #DFA642; font-weight: bold; }
    .banner-title { font-size: 14pt; font-weight: bold; margin: 4px 0 2px; }
    .banner-sub { font-size: 8.5pt; color: #cbd5e1; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    .meta-table td { border: 1px solid #cbd5e1; padding: 6px 9px; font-size: 8.5pt; vertical-align: top; }
    .meta-label { font-size: 7pt; text-transform: uppercase; color: #64748b; font-weight: bold; display: block; margin-bottom: 2px; }
    .meta-val { font-weight: bold; color: #0B1F3F; }
    .section { margin-bottom: 12px; page-break-inside: avoid; }
    .section-title { font-size: 10pt; font-weight: bold; color: #0B1F3F; border-bottom: 1.5px solid #DFA642; padding-bottom: 3px; margin-bottom: 6px; text-transform: uppercase; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 8px 11px; font-size: 9pt; }
    .data-table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 8.5pt; }
    .data-table th { background: #0B1F3F; color: #fff; padding: 5px 8px; text-align: left; font-size: 7.8pt; text-transform: uppercase; }
    .data-table td { border: 1px solid #cbd5e1; padding: 5px 8px; }
    .kpi-table { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 4px -6px 8px; }
    .kpi-cell { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 5px; padding: 8px; text-align: center; width: 25%; }
    .kpi-num { font-size: 14pt; font-weight: bold; color: #0B1F3F; }
    .kpi-lbl { font-size: 7pt; text-transform: uppercase; color: #475569; font-weight: bold; }
    .badge { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 7.5pt; font-weight: bold; }
    .badge-ok { background: #dcfce7; color: #166534; }
    .badge-wait { background: #fef3c7; color: #92400e; }
    .sig-table { width: 100%; border-collapse: collapse; margin-top: 18px; page-break-inside: avoid; }
    .sig-table td { width: 33.3%; text-align: center; vertical-align: top; padding: 10px; border: 1px solid #cbd5e1; height: 78px; font-size: 8pt; }
    .sig-title { font-weight: bold; color: #0B1F3F; text-transform: uppercase; font-size: 7.5pt; margin-bottom: 6px; }
  </style>
</head>
<body>
  <div class="banner">
    <div class="banner-tag">DOSSIER ÉVÉNEMENT &bull; RAPPORT POST-ÉVÉNEMENT OFFICIEL &bull; RÉF : {{ $ref }}</div>
    <div class="banner-title">{{ $activity['title'] ?? 'Activité Associative' }}</div>
    <div class="banner-sub">
      Organisateur : {{ $club['name'] ?? ($activity['club_name'] ?? 'Club ENCG Fès') }}
      &bull; Année Universitaire : {{ $activity['academic_year'] ?? '2026/2027' }}
      &bull; Édité le {{ $dateIssued }}
    </div>
  </div>

  {{-- 1 & 2. Présentation, Thématique & Objectifs --}}
  <div class="section">
    <div class="section-title">1. Présentation, Thématique &amp; Objectifs</div>
    <div class="box">
      @if(!empty($activity['theme']))
        <p style="margin:0 0 5px;"><strong>Thématique :</strong> {{ $activity['theme'] }}</p>
      @endif
      @if(!empty($activity['objectives']))
        <p style="margin:0 0 5px;"><strong>Objectifs :</strong> {{ $activity['objectives'] }}</p>
      @endif
      <p style="margin:0;"><strong>Description :</strong> {{ $activity['description'] ?: 'Activité para-estudiantine organisée sous l\'égide de l\'ENCG Fès.' }}</p>
    </div>
  </div>

  {{-- 3. Informations Générales --}}
  <div class="section">
    <div class="section-title">2. Informations Générales &amp; Encadrement</div>
    <table class="meta-table">
      <tr>
        <td style="width:25%;"><span class="meta-label">Typologie</span><span class="meta-val">{{ $activity['type'] ?? 'Événement' }}</span></td>
        <td style="width:25%;"><span class="meta-label">Date effective</span><span class="meta-val">{{ $bilan['actual_date'] ?: ($activity['event_date'] ?? '—') }}</span></td>
        <td style="width:25%;"><span class="meta-label">Horaires / Durée</span><span class="meta-val">{{ $activity['start_time'] ?? '14:00' }} – {{ $activity['end_time'] ?? '18:00' }} @if(!empty($activity['duration_label']))({{ $activity['duration_label'] }})@endif</span></td>
        <td style="width:25%;"><span class="meta-label">Localisation</span><span class="meta-val">{{ $activity['location'] ?? 'ENCG Fès' }}</span></td>
      </tr>
      <tr>
        <td><span class="meta-label">Responsable / Président</span><span class="meta-val">{{ $club['president_name'] ?? ($activity['submitted_by'] ?? 'Bureau du Club') }}</span></td>
        <td><span class="meta-label">Enseignant Encadrant</span><span class="meta-val">{{ $activity['supervisor_name'] ?: 'Non renseigné' }}</span></td>
        <td><span class="meta-label">Public Cible</span><span class="meta-val">{{ $activity['target_audience'] ?: 'Étudiants ENCG Fès' }}</span></td>
        <td><span class="meta-label">Partenaires &amp; Sponsors</span><span class="meta-val">{{ $activity['sponsors'] ?: 'Aucun sponsor déclaré' }}</span></td>
      </tr>
    </table>
  </div>

  {{-- 4. Intervenants & Personnalités --}}
  <div class="section">
    <div class="section-title">3. Intervenants &amp; Personnalités Présentes ({{ count($activity['speakers'] ?? []) }})</div>
    @if(!empty($activity['speakers']))
      <table class="data-table">
        <thead>
          <tr>
            <th>Nom &amp; Prénom</th>
            <th>Fonction / Statut</th>
            <th>Établissement / Organisme</th>
            <th>Pays</th>
          </tr>
        </thead>
        <tbody>
          @foreach($activity['speakers'] as $sp)
            <tr>
              <td><strong>{{ $sp['name'] ?? '—' }}</strong></td>
              <td>{{ $sp['role'] ?? 'Intervenant' }}</td>
              <td>{{ $sp['organization'] ?? ($sp['affiliation'] ?? '—') }}</td>
              <td>{{ $sp['country'] ?? 'Maroc' }}</td>
            </tr>
          @endforeach
        </tbody>
      </table>
    @else
      <div class="box">Aucun intervenant externe ou interne spécifié dans la fiche.</div>
    @endif
  </div>

  {{-- 5. Suivi Opérationnel & Déroulement --}}
  <div class="section">
    <div class="section-title">4. Déroulement Opérationnel &amp; Logistique</div>
    @php
      $stepsLabels = [
        'accueil' => 'Accueil & Enregistrement',
        'ouverture' => 'Allocutions d\'ouverture',
        'interventions' => 'Interventions & Conférences',
        'ateliers' => 'Ateliers & Panels',
        'qa' => 'Questions-Réponses',
        'cloture' => 'Clôture officielle',
      ];
      $chk = is_array($activity['phase2_checklist'] ?? null) ? $activity['phase2_checklist'] : [];
    @endphp
    <div class="box">
      @foreach($stepsLabels as $k => $lbl)
        <span class="badge {{ !empty($chk[$k]) ? 'badge-ok' : 'badge-wait' }}" style="margin-right:4px; margin-bottom:4px;">
          {{ !empty($chk[$k]) ? '✓' : '○' }} {{ $lbl }}
        </span>
      @endforeach
      @if(!empty($activity['phase2_incidents']))
        <p style="margin:6px 0 0; font-size:8.5pt;"><strong>Incidents / Ajustements signalés :</strong> {{ $activity['phase2_incidents'] }}</p>
      @endif
    </div>
  </div>

  {{-- 6. Participation & Présences --}}
  <div class="section">
    <div class="section-title">5. Statistiques de Participation &amp; Budget</div>
    @php
      $realParticipants = (int) ($bilan['actual_participants'] ?: ($activity['participants_count'] ?: ($activity['checked_in_count'] ?? 0)));
      $expected = (int) ($activity['expected_participants'] ?? 0);
      $checkedIn = (int) ($activity['checked_in_count'] ?? 0);
      $spent = (float) ($activity['total_spent_dh'] ?? 0);
      $evalScore = (float) ($bilan['evaluation_score'] ?: ($activity['avg_rating'] ?? 0));
    @endphp
    <table class="kpi-table">
      <tr>
        <td class="kpi-cell"><div class="kpi-num">{{ $realParticipants }}</div><div class="kpi-lbl">Participants réels</div></td>
        <td class="kpi-cell"><div class="kpi-num">{{ $checkedIn }}</div><div class="kpi-lbl">Pointages QR / Liste</div></td>
        <td class="kpi-cell"><div class="kpi-num">{{ number_format($spent, 0, ',', ' ') }} DH</div><div class="kpi-lbl">Dépenses engagées</div></td>
        <td class="kpi-cell"><div class="kpi-num">{{ $evalScore > 0 ? number_format($evalScore, 1).'/5' : '—' }}</div><div class="kpi-lbl">Évaluation globale</div></td>
      </tr>
    </table>
  </div>

  {{-- 7 & 8. Résultats, Difficultés & Recommandations --}}
  <div class="section">
    <div class="section-title">6. Résultats Obtenus, Impact &amp; Perspectives</div>
    <div class="box">
      <p style="margin:0 0 6px;"><strong>Résultats &amp; Impact :</strong> {{ $bilan['results_obtained'] ?: ($activity['expected_impact'] ?: 'Objectifs pédagogiques et associatifs atteints.') }}</p>
      @if(!empty($bilan['difficulties']))
        <p style="margin:0 0 6px;"><strong>Difficultés rencontrées :</strong> {{ $bilan['difficulties'] }}</p>
      @endif
      @if(!empty($bilan['recommendations']))
        <p style="margin:0;"><strong>Recommandations &amp; Perspectives :</strong> {{ $bilan['recommendations'] }}</p>
      @endif
    </div>
  </div>

  {{-- 9. Pièces archivées & Signatures --}}
  <div class="section">
    <div class="section-title">7. Pièces Archivées au Dossier Numérique</div>
    <div class="box" style="font-size:8.5pt;">
      Photos archivées : <strong>{{ $activity['photos_count'] ?? 0 }}</strong> &bull;
      Affiche officielle : <strong>{{ !empty($activity['poster_url']) ? 'Archivée ('.$activity['poster_status'].')' : 'Non jointe' }}</strong> &bull;
      Justificatifs financiers : <strong>{{ count($activity['expenses'] ?? []) }} dépense(s)</strong> &bull;
      Statut d'archivage : <strong>{{ !empty($activity['is_archived']) ? 'Archivé officiellement' : strtoupper($activity['status'] ?? 'EN COURS') }}</strong>
    </div>
  </div>

  <table class="sig-table">
    <tr>
      <td>
        <div class="sig-title">Le Président du Club</div>
        <div>{{ $club['president_name'] ?? 'Bureau Exécutif' }}</div>
      </td>
      <td>
        <div class="sig-title">Service Communication &amp; Vie Associative</div>
        <div>Visa &amp; Archivage Numérique</div>
      </td>
      <td>
        <div class="sig-title">Direction de l'ENCG Fès</div>
        <div>Cachet de l'Établissement</div>
      </td>
    </tr>
  </table>
</body>
</html>
