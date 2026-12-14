<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>PV Officiel de Passation de Bureau — {{ $club['name'] }}</title>
<style>
  @page { margin: 14mm 14mm 14mm 14mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 10px; line-height: 1.45; margin: 0; }
  .top-bar { height: 6px; background: #0c2340; border-bottom: 2.5px solid #c59b27; margin-bottom: 10px; }
  .banner { background: #0c2340; color: #fff; padding: 12px 15px; border-radius: 6px; margin-bottom: 12px; }
  .banner h1 { margin: 0; font-size: 14px; text-transform: uppercase; }
  .banner .sub { font-size: 9px; color: #e2c265; margin-top: 2px; }
  .meta { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  .meta td { border: 1px solid #cbd5e1; padding: 6px 8px; }
  .lbl { font-size: 8px; text-transform: uppercase; color: #64748b; font-weight: bold; display: block; }
  .val { font-size: 10.5px; font-weight: bold; color: #0c2340; }
  .sec { background: #f1f5f9; border-left: 4px solid #c59b27; padding: 5px 9px; font-size: 10.5px; font-weight: bold; color: #0c2340; text-transform: uppercase; margin: 12px 0 6px 0; }
  .tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .tbl th { background: #0c2340; color: #fff; font-size: 8.5px; text-transform: uppercase; padding: 5px 7px; text-align: left; }
  .tbl td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 9.2px; }
  .sign-tbl { width: 100%; border-collapse: collapse; margin-top: 18px; }
  .sign-tbl td { width: 33.3%; text-align: center; vertical-align: top; padding: 5px; }
  .sign-box { border: 1px dashed #94a3b8; border-radius: 6px; height: 64px; margin-top: 5px; }
  .footer { text-align: center; font-size: 8px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 14px; }
</style>
</head>
<body>
  <div class="top-bar"></div>

  <div class="banner">
    <table style="width: 100%; border-collapse: collapse;">
      <tr>
        <td>
          <h1>Procès-Verbal Officiel de Passation de Bureau</h1>
          <div class="sub">Réf. {{ $ref }} · Année Universitaire {{ $academicYear }} · ENCG Fès (USMBA)</div>
        </td>
        <td style="width: 54px; text-align: right;">
          @if(!empty($clubLogoBase64))
            <img src="{{ $clubLogoBase64 }}" style="height: 42px; width: 42px; object-fit: contain; background: #fff; border-radius: 6px; padding: 2px;" alt="Club">
          @endif
        </td>
      </tr>
    </table>
  </div>

  <p>
    L'an {{ date('Y') }}, le <strong>{{ $dateIssued }}</strong>, au siège de l'École Nationale de Commerce et de Gestion de Fès, il a été procédé à la passation officielle des pouvoirs, des dossiers administratifs, du bilan financier et du carnet des partenaires du club <strong>{{ $club['name'] }}</strong> entre le Bureau sortant et le Bureau entrant, sous la supervision du Service Communication &amp; Vie Associative.
  </p>

  <table class="meta">
    <tr>
      <td style="width: 50%;">
        <span class="lbl">Président(e) Sortant(e)</span>
        <span class="val">{{ $oldPresident }}</span>
      </td>
      <td style="width: 50%;">
        <span class="lbl">Président(e) Entrant(e)</span>
        <span class="val">{{ $newPresident }}</span>
      </td>
    </tr>
    <tr>
      <td>
        <span class="lbl">Club &amp; Genre</span>
        <span class="val">{{ $club['name'] }} ({{ $club['category'] }})</span>
      </td>
      <td>
        <span class="lbl">Bilan Activités Transmis</span>
        <span class="val">{{ $club['activities_completed'] }} réalisées · {{ $club['total_participants'] }} participants · {{ $club['total_photos'] }} photos archivées</span>
      </td>
    </tr>
  </table>

  <div class="sec">1. Situation Budgétaire &amp; Reliquat Transmis</div>
  <table class="tbl">
    <thead>
      <tr>
        <th>Dotation ENCG</th>
        <th>Sponsoring Mobilisé</th>
        <th>Budget Global</th>
        <th>Dépenses Justifiées</th>
        <th>Reliquat Transmis</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>{{ number_format((float) $club['allocated_budget_dh'], 2, ',', ' ') }} DH</td>
        <td>{{ number_format((float) $club['sponsoring_dh'], 2, ',', ' ') }} DH</td>
        <td><strong>{{ number_format((float) $club['total_budget_dh'], 2, ',', ' ') }} DH</strong></td>
        <td>{{ number_format((float) $club['total_spent_dh'], 2, ',', ' ') }} DH</td>
        <td><strong style="color: #047857;">{{ number_format((float) $club['remaining_budget_dh'], 2, ',', ' ') }} DH</strong></td>
      </tr>
    </tbody>
  </table>

  <div class="sec">2. Carnet des Partenaires &amp; Sponsors Transmis ({{ count($sponsors) }})</div>
  <table class="tbl">
    <thead>
      <tr>
        <th style="width: 28%;">Entreprise / Organisme</th>
        <th style="width: 24%;">Contact</th>
        <th style="width: 24%;">Coordonnées</th>
        <th style="width: 12%;">Statut</th>
        <th style="width: 12%;">Montant</th>
      </tr>
    </thead>
    <tbody>
      @forelse($sponsors as $sp)
        <tr>
          <td><strong>{{ $sp['company'] }}</strong></td>
          <td>{{ $sp['contact_name'] }} @if(!empty($sp['role']))<br><span style="font-size: 8px; color: #64748b;">{{ $sp['role'] }}</span>@endif</td>
          <td>{{ $sp['phone'] ?: '' }} @if(!empty($sp['email']))<br>{{ $sp['email'] }}@endif</td>
          <td>{{ strtoupper($sp['status'] ?? '') }}</td>
          <td>{{ number_format((float) ($sp['amount_dh'] ?? 0), 0, ',', ' ') }} DH</td>
        </tr>
      @empty
        <tr>
          <td colspan="5" style="text-align: center; color: #64748b; font-style: italic;">Aucun sponsor enregistré dans le carnet pour le moment.</td>
        </tr>
      @endforelse
    </tbody>
  </table>

  <div class="sec">3. Éléments &amp; Accès Officiels Remis au Nouveau Bureau</div>
  <ul style="margin: 4px 0 8px 0; padding-left: 18px; font-size: 9.5px;">
    <li>Charte graphique, logo officiel haute définition, archives photos et vidéos sur ENCG ERP.</li>
    <li>Accès officiels des comptes réseaux sociaux (Instagram / LinkedIn) et messagerie du club.</li>
    <li>Historique des activités, factures/reçus et carnet des partenaires &amp; intervenants.</li>
  </ul>

  <table class="sign-tbl">
    <tr>
      <td>
        <div style="font-weight: bold; color: #0c2340; font-size: 9.5px;">Président(e) Sortant(e)</div>
        <div style="font-size: 8.5px; color: #64748b;">{{ $oldPresident }}</div>
        <div class="sign-box"></div>
      </td>
      <td>
        <div style="font-weight: bold; color: #0c2340; font-size: 9.5px;">Président(e) Entrant(e)</div>
        <div style="font-size: 8.5px; color: #64748b;">{{ $newPresident }}</div>
        <div class="sign-box"></div>
      </td>
      <td>
        <div style="font-weight: bold; color: #0c2340; font-size: 9.5px;">Agent Communication &amp; Clubs</div>
        <div style="font-size: 8.5px; color: #64748b;">Visa &amp; Enregistrement ENCG Fès</div>
        <div class="sign-box"></div>
      </td>
    </tr>
  </table>

  <div class="footer">
    ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · PV Officiel de Passation ({{ $ref }})
  </div>
</body>
</html>
