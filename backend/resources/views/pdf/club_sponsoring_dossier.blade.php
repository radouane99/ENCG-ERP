<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Dossier de Sponsoring — {{ $club['name'] }}</title>
<style>
  @page { margin: 13mm 14mm 14mm 14mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 9.8px; line-height: 1.45; margin: 0; }
  .top-bar { height: 7px; background: #0c2340; border-bottom: 3px solid #c59b27; margin-bottom: 12px; }
  .cover-box { background: #0c2340; color: #ffffff; padding: 16px 18px; border-radius: 8px; margin-bottom: 14px; }
  .cover-box h1 { margin: 4px 0 2px 0; font-size: 18px; text-transform: uppercase; letter-spacing: 0.6px; }
  .cover-box .kicker { font-size: 8.5px; color: #e2c265; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; }
  .cover-box .slogan { font-size: 10.5px; color: #cbd5e1; font-style: italic; margin-top: 3px; }
  .stats-table { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 0 -6px 12px -6px; }
  .stat-card { background: #f8fafc; border: 1px solid #cbd5e1; border-top: 3px solid #c59b27; border-radius: 6px; padding: 8px; text-align: center; width: 25%; }
  .stat-val { font-size: 15px; font-weight: bold; color: #0c2340; }
  .stat-lbl { font-size: 8px; text-transform: uppercase; color: #475569; }
  .sec-title { background: #f1f5f9; border-left: 4px solid #0c2340; padding: 5px 10px; font-size: 10.5px; font-weight: bold; color: #0c2340; text-transform: uppercase; margin: 12px 0 6px 0; }
  .packs-table { width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 10px -8px; }
  .pack-col { width: 33.3%; border: 1px solid #cbd5e1; border-radius: 6px; padding: 9px; vertical-align: top; background: #ffffff; }
  .pack-gold { border-top: 4px solid #c59b27; background: #fffbeb; }
  .pack-silver { border-top: 4px solid #64748b; }
  .pack-bronze { border-top: 4px solid #b45309; }
  .pack-name { font-size: 11px; font-weight: bold; color: #0c2340; text-transform: uppercase; }
  .pack-price { font-size: 13px; font-weight: bold; color: #b48a1e; margin: 3px 0 6px 0; }
  .pack-list { margin: 0; padding-left: 14px; font-size: 8.8px; color: #334155; }
  .pack-list li { margin-bottom: 3px; }
  .photo-row { width: 100%; border-collapse: separate; border-spacing: 6px; }
  .photo-row td { width: 33.3%; border: 1px solid #e2e8f0; border-radius: 5px; padding: 3px; text-align: center; }
  .photo-row img { width: 100%; height: 76px; object-fit: cover; border-radius: 3px; }
  .contact-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; margin-top: 12px; }
  .footer { text-align: center; font-size: 8px; color: #64748b; margin-top: 12px; border-top: 1px solid #e2e8f0; padding-top: 5px; }
</style>
</head>
<body>
  <div class="top-bar"></div>

  <div class="cover-box">
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="width: 75%; vertical-align: middle;">
          <div class="kicker">Dossier Officiel de Partenariat &amp; Sponsoring · {{ $academicYear }}</div>
          <h1>{{ $club['name'] }}</h1>
          <div style="font-size: 9.5px; color: #e2c265; font-weight: bold;">ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · {{ $club['category'] }}</div>
          @if(!empty($club['slogan']))
            <div class="slogan">« {{ $club['slogan'] }} »</div>
          @endif
        </td>
        <td style="width: 25%; text-align: right; vertical-align: middle;">
          @if(!empty($clubLogoBase64))
            <img src="{{ $clubLogoBase64 }}" style="height: 58px; max-width: 80px; object-fit: contain; background: #fff; border-radius: 8px; padding: 4px;" alt="Club">
          @elseif(!empty($encgLogoBase64))
            <img src="{{ $encgLogoBase64 }}" style="height: 52px; background: #fff; border-radius: 8px; padding: 4px;" alt="ENCG">
          @endif
        </td>
      </tr>
    </table>
  </div>

  <table class="stats-table">
    <tr>
      <td class="stat-card">
        <div class="stat-val">{{ $club['members_count'] ?: 45 }}+</div>
        <div class="stat-lbl">Membres Actifs</div>
      </td>
      <td class="stat-card">
        <div class="stat-val">{{ max(1, (int) $club['activities_total']) }}</div>
        <div class="stat-lbl">Événements / An</div>
      </td>
      <td class="stat-card">
        <div class="stat-val">{{ max(150, (int) $club['total_participants']) }}+</div>
        <div class="stat-lbl">Étudiants Impactés</div>
      </td>
      <td class="stat-card">
        <div class="stat-val">{{ $club['avg_rating'] > 0 ? $club['avg_rating'].'/5 ★' : 'Top #'.$club['rank'] }}</div>
        <div class="stat-lbl">Satisfaction / Rang</div>
      </td>
    </tr>
  </table>

  <div class="sec-title">1. Présentation du Club &amp; Ancrage ENCG Fès</div>
  <p style="margin: 4px 0 8px 0;">
    {{ $club['description'] ?: "Acteur majeur de la vie associative à l'École Nationale de Commerce et de Gestion de Fès (USMBA), notre club réunit les futurs cadres, managers et entrepreneurs autour de conférences, forums entreprises, ateliers métiers et actions à fort impact." }}
  </p>

  <div class="sec-title">2. Formules de Sponsoring &amp; Visibilité Partenaire</div>
  <table class="packs-table">
    <tr>
      <td class="pack-col pack-gold">
        <div class="pack-name">Pack Gold — Partenaire Officiel</div>
        <div class="pack-price">15 000 DH</div>
        <ul class="pack-list">
          <li>Logo grand format sur toutes les affiches, banderoles &amp; attestations PDF</li>
          <li>Stand privilégié dans le Hall ENCG + prise de parole en plénière</li>
          <li>Accès privilégié au CV-thèque des lauréats &amp; stagiaires ENCG Fès</li>
          <li>Campagne dédiée Instagram / LinkedIn + mention Rapport Annuel Direction</li>
        </ul>
      </td>
      <td class="pack-col pack-silver">
        <div class="pack-name">Pack Silver — Sponsor Majeur</div>
        <div class="pack-price">8 000 DH</div>
        <ul class="pack-list">
          <li>Logo sur affiches officielles, roll-ups et supports digitaux</li>
          <li>Stand d'exposition le jour de l'événement</li>
          <li>Distribution de brochures et goodies aux participants</li>
          <li>Certificat officiel de partenariat ENCG Fès</li>
        </ul>
      </td>
      <td class="pack-col pack-bronze">
        <div class="pack-name">Pack Bronze — Soutien / Nature</div>
        <div class="pack-price">4 000 DH ou Nature</div>
        <ul class="pack-list">
          <li>Logo sur les supports de communication de l'événement</li>
          <li>Remerciements officiels lors de la cérémonie d'ouverture</li>
          <li>Possibilité de sponsoring en nature (pause café, impression, goodies)</li>
        </ul>
      </td>
    </tr>
  </table>

  @if(!empty($clubPhotos))
    <div class="sec-title">3. Nos Événements Récents en Images</div>
    <table class="photo-row">
      <tr>
        @foreach($clubPhotos as $ph)
          <td>
            <img src="{{ $ph['src'] }}" alt="Événement">
            <div style="font-size: 7.8px; color: #475569; margin-top: 2px;">{{ $ph['caption'] }}</div>
          </td>
        @endforeach
      </tr>
    </table>
  @endif

  <div class="contact-box">
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td style="width: 65%; vertical-align: top;">
          <div style="font-weight: bold; color: #0c2340; font-size: 10px; margin-bottom: 3px;">Contact Partenariat — Bureau Exécutif</div>
          <div><strong>Président(e) :</strong> {{ $club['president_name'] }}</div>
          @if(!empty($club['president_email']))<div><strong>Email :</strong> {{ $club['president_email'] }}</div>@endif
          @if(!empty($club['president_phone']))<div><strong>Téléphone :</strong> {{ $club['president_phone'] }}</div>@endif
          <div><strong>Établissement :</strong> ENCG Fès, Route d'Immouzer, B.P. A81, Fès</div>
        </td>
        <td style="width: 35%; text-align: center; vertical-align: middle; border-left: 1px dashed #cbd5e1; padding-left: 10px;">
          <div style="font-size: 8.5px; font-weight: bold; color: #0c2340;">Visa Service Communication</div>
          <div style="font-size: 8px; color: #64748b;">ENCG Fès — USMBA</div>
          <div style="font-size: 8px; color: #64748b; margin-top: 22px;">Fès, le {{ $dateIssued }}</div>
        </td>
      </tr>
    </table>
  </div>

  <div class="footer">
    Dossier officiel certifié par le Service Communication &amp; Vie Associative — ENCG Fès (USMBA) · {{ $academicYear }}
  </div>
</body>
</html>
