<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8">
  <title>Rapport Post-Événement — {{ $activity['title'] ?? 'Activité' }}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page { size: A4 portrait; margin: 1.8cm 1.8cm 1.8cm 1.8cm; }
    body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; color: #1e293b; line-height: 1.45; }
    .header-box { border-bottom: 3px solid #0B1F3F; padding-bottom: 8px; margin-bottom: 14px; text-align: center; }
    .header-inst { font-size: 9pt; font-weight: bold; color: #0B1F3F; text-transform: uppercase; letter-spacing: 0.5px; }
    .header-sub { font-size: 8.5pt; color: #475569; margin-top: 2px; }
    .banner { background-color: #0B1F3F; color: #ffffff; padding: 12px 16px; border-left: 5px solid #DFA642; margin-bottom: 14px; }
    .banner-tag { font-size: 8pt; color: #DFA642; font-weight: bold; text-transform: uppercase; }
    .banner-title { font-size: 15pt; font-weight: bold; margin: 4px 0; color: #ffffff; }
    .banner-meta { font-size: 9pt; color: #e2e8f0; }
    h2 { font-size: 11.5pt; color: #0B1F3F; border-bottom: 1.5px solid #DFA642; padding-bottom: 3px; margin: 14px 0 6px; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 9.5pt; }
    th { background-color: #0B1F3F; color: #ffffff; padding: 6px 8px; text-align: left; border: 1px solid #0B1F3F; }
    td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
    .lbl { font-size: 8pt; color: #64748b; text-transform: uppercase; font-weight: bold; }
    .val { font-weight: bold; color: #0B1F3F; }
    .box { background-color: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 12px; margin-bottom: 8px; }
  </style>
</head>
<body>
  <div class="header-box">
    <div class="header-inst">ROYAUME DU MAROC &bull; UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH &bull; ENCG FÈS</div>
    <div class="header-sub">École Nationale de Commerce et de Gestion de Fès — Service Communication &amp; Vie Associative</div>
  </div>

  <div class="banner">
    <div class="banner-tag">RAPPORT POST-ÉVÉNEMENT INSTITUTIONNEL &bull; RÉF : {{ $ref }}</div>
    <div class="banner-title">{{ $activity['title'] ?? 'Activité Associative' }}</div>
    <div class="banner-meta">
      Organisateur : {{ $club['name'] ?? ($activity['club_name'] ?? 'Club ENCG Fès') }}
      &bull; Année Universitaire : {{ $activity['academic_year'] ?? '2026/2027' }}
      &bull; Édité le {{ $dateIssued }}
    </div>
  </div>

  <h2>1. Présentation &amp; Contexte de l'Événement</h2>
  <div class="box">
    <p>{{ $activity['description'] ?: 'Activité académique, culturelle ou associative organisée sous l\'égide de l\'ENCG Fès.' }}</p>
  </div>

  <h2>2. Objectifs &amp; Thématique</h2>
  <div class="box">
    <p><strong>Thématique :</strong> {{ $activity['theme'] ?: 'Non renseignée' }}</p>
    <p><strong>Objectifs :</strong> {{ $activity['objectives'] ?: 'Renforcement des compétences, rayonnement de l\'ENCG Fès et dynamisation de la vie estudiantine.' }}</p>
  </div>

  <h2>3. Informations Générales</h2>
  <table>
    <tr>
      <td><div class="lbl">Typologie</div><div class="val">{{ $activity['type'] ?? 'Événement' }}</div></td>
      <td><div class="lbl">Date effective</div><div class="val">{{ $bilan['actual_date'] ?: ($activity['event_date'] ?? '—') }}</div></td>
      <td><div class="lbl">Horaires</div><div class="val">{{ $activity['start_time'] ?? '14:00' }} – {{ $activity['end_time'] ?? '18:00' }}</div></td>
      <td><div class="lbl">Localisation</div><div class="val">{{ $activity['location'] ?? 'ENCG Fès' }}</div></td>
    </tr>
    <tr>
      <td><div class="lbl">Responsable</div><div class="val">{{ $club['president_name'] ?? ($activity['submitted_by'] ?? 'Bureau du Club') }}</div></td>
      <td><div class="lbl">Encadrant</div><div class="val">{{ $activity['supervisor_name'] ?: 'Non renseigné' }}</div></td>
      <td><div class="lbl">Public Cible</div><div class="val">{{ $activity['target_audience'] ?: 'Étudiants ENCG Fès' }}</div></td>
      <td><div class="lbl">Partenaires</div><div class="val">{{ $activity['sponsors'] ?: 'Aucun sponsor déclaré' }}</div></td>
    </tr>
  </table>

  <h2>4. Présentation des Intervenants &amp; Personnalités Présentes</h2>
  @if(!empty($activity['speakers']))
    <table>
      <thead>
        <tr>
          <th>Nom &amp; Prénom</th>
          <th>Fonction</th>
          <th>Établissement / Organisme</th>
          <th>Intervention / Bio</th>
        </tr>
      </thead>
      <tbody>
        @foreach($activity['speakers'] as $sp)
          <tr>
            <td><strong>{{ $sp['name'] ?? '—' }}</strong></td>
            <td>{{ $sp['role'] ?? 'Intervenant' }}</td>
            <td>{{ $sp['organization'] ?? ($sp['affiliation'] ?? '—') }} ({{ $sp['country'] ?? 'Maroc' }})</td>
            <td>{{ trim(($sp['talk_title'] ?? '').(!empty($sp['bio']) ? ' — '.$sp['bio'] : '')) ?: '—' }}</td>
          </tr>
        @endforeach
      </tbody>
    </table>
  @else
    <div class="box">Aucun intervenant spécifié dans la fiche.</div>
  @endif

  <h2>5. Déroulement &amp; Principales Interventions</h2>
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
    <p><strong>Étapes réalisées :</strong>
      @foreach($stepsLabels as $k => $lbl)
        [{{ !empty($chk[$k]) ? 'X' : ' ' }}] {{ $lbl }} &nbsp;
      @endforeach
    </p>
    @if(!empty($activity['phase2_incidents']))
      <p><strong>Incidents / Ajustements :</strong> {{ $activity['phase2_incidents'] }}</p>
    @endif
  </div>

  <h2>6. Nombre &amp; Profil des Participants</h2>
  @php
    $realParticipants = (int) ($bilan['actual_participants'] ?: ($activity['participants_count'] ?: ($activity['checked_in_count'] ?? 0)));
    $regCount = (int) ($activity['registrations_count'] ?? 0);
    $checkedIn = (int) ($activity['checked_in_count'] ?? 0);
    $rate = (float) ($activity['attendance_rate_pct'] ?? 0);
    $spent = (float) ($activity['total_spent_dh'] ?? 0);
    $evalScore = (float) ($bilan['evaluation_score'] ?: ($activity['avg_rating'] ?? 0));
  @endphp
  <table>
    <tr>
      <td style="text-align:center;"><div class="lbl">Pré-inscrits</div><div class="val" style="font-size:13pt;">{{ $regCount }}</div></td>
      <td style="text-align:center;"><div class="lbl">Présents (Pointés)</div><div class="val" style="font-size:13pt;">{{ $checkedIn }}</div></td>
      <td style="text-align:center;"><div class="lbl">Participants Réels</div><div class="val" style="font-size:13pt;">{{ $realParticipants }}</div></td>
      <td style="text-align:center;"><div class="lbl">Taux Présence / Note</div><div class="val" style="font-size:13pt;">{{ $regCount > 0 ? $rate.'%' : ($evalScore > 0 ? number_format($evalScore, 1).'/5' : '—') }}</div></td>
    </tr>
  </table>
  <p style="font-size:9pt; color:#475569;">Budget engagé : <strong>{{ number_format($spent, 0, ',', ' ') }} DH</strong> &bull; Évaluation moyenne : <strong>{{ $evalScore > 0 ? number_format($evalScore, 1).'/5' : 'Non évaluée' }}</strong></p>

  <h2>7. Résultats &amp; Principales Conclusions</h2>
  <div class="box">
    <p>{{ $bilan['results_obtained'] ?: ($activity['expected_impact'] ?: 'Objectifs atteints conformément à la programmation annuelle du club.') }}</p>
  </div>

  <h2>8. Photographies, Supports &amp; Archives Multimédias</h2>
  <div class="box">
    <p>
      Photographies archivées : <strong>{{ $activity['photos_count'] ?? 0 }}</strong> &bull;
      Documents / Supports PPT-PDF : <strong>{{ count($activity['media_docs'] ?? []) }}</strong> &bull;
      Affiche officielle : <strong>{{ !empty($activity['poster_url']) ? 'Archivée' : 'Non jointe' }}</strong> &bull;
      Pièces financières : <strong>{{ count($activity['expenses'] ?? []) }}</strong>
    </p>
  </div>

  <h2>9. Difficultés, Recommandations &amp; Perspectives</h2>
  <div class="box">
    <p><strong>Difficultés rencontrées :</strong> {{ $bilan['difficulties'] ?: 'Aucune difficulté majeure signalée.' }}</p>
    <p><strong>Recommandations &amp; Perspectives :</strong> {{ $bilan['recommendations'] ?: 'Capitaliser sur cette édition pour la prochaine année universitaire.' }}</p>
  </div>

  <table style="margin-top:18px;">
    <tr>
      <td style="width:33%; height:70px; text-align:center;"><strong>Le Président du Club</strong><br><br>{{ $club['president_name'] ?? 'Bureau Exécutif' }}</td>
      <td style="width:33%; height:70px; text-align:center;"><strong>Service Communication</strong><br><br>Visa &amp; Archivage</td>
      <td style="width:33%; height:70px; text-align:center;"><strong>Direction ENCG Fès</strong><br><br>Fès, le {{ $dateIssued }}</td>
    </tr>
  </table>
</body>
</html>
