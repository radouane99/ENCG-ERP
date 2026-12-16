<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Rapport d'Audit de Sécurité &amp; Conformité CNDP 09-08 — ENCG Fès</title>
  <style>
    @page { margin: 16mm 14mm; }
    body {
      font-family: DejaVu Sans, sans-serif;
      color: #0f172a;
      font-size: 10px;
      line-height: 1.45;
      margin: 0;
    }
    .header {
      background: #0c2340;
      color: #ffffff;
      padding: 16px 20px;
      border-bottom: 4px solid #DFA642;
      border-radius: 6px;
      margin-bottom: 14px;
    }
    .header-top {
      font-size: 9px;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: #DFA642;
      font-weight: bold;
    }
    .header h1 {
      margin: 4px 0 4px;
      font-size: 16px;
      font-weight: bold;
    }
    .header-sub {
      font-size: 9.5px;
      color: #cbd5e1;
    }
    .meta-bar {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .meta-bar td {
      padding: 6px 10px;
      font-size: 9px;
      border-right: 1px solid #e2e8f0;
    }
    .meta-bar td:last-child { border-right: none; }
    .meta-label { color: #64748b; text-transform: uppercase; font-size: 8px; display: block; }
    .meta-val { font-weight: bold; color: #0c2340; }

    h2 {
      font-size: 11.5px;
      color: #0c2340;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 2px solid #DFA642;
      padding-bottom: 4px;
      margin: 14px 0 8px;
    }

    .kpi-grid {
      width: 100%;
      border-collapse: separate;
      border-spacing: 6px 0;
      margin: 0 -6px 12px;
    }
    .kpi-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-top: 3px solid #0c2340;
      border-radius: 4px;
      padding: 8px 10px;
      text-align: center;
      width: 25%;
    }
    .kpi-box.gold { border-top-color: #DFA642; }
    .kpi-box.red { border-top-color: #dc2626; }
    .kpi-box.green { border-top-color: #059669; }
    .kpi-num { font-size: 16px; font-weight: bold; color: #0c2340; }
    .kpi-label { font-size: 8px; text-transform: uppercase; color: #64748b; margin-top: 2px; }

    table.data {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    table.data th {
      background: #0c2340;
      color: #ffffff;
      font-size: 8.5px;
      text-transform: uppercase;
      text-align: left;
      padding: 6px 8px;
    }
    table.data td {
      padding: 5px 8px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 9px;
    }
    table.data tr:nth-child(even) td { background: #f8fafc; }

    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 8px;
      font-weight: bold;
    }
    .badge-ok { background: #dcfce7; color: #166534; }
    .badge-warn { background: #fef3c7; color: #92400e; }
    .badge-danger { background: #fee2e2; color: #991b1b; }

    .footer {
      margin-top: 18px;
      padding-top: 8px;
      border-top: 1px solid #cbd5e1;
      font-size: 8px;
      color: #64748b;
      text-align: center;
    }
    .hash {
      font-family: DejaVu Sans Mono, monospace;
      font-size: 7.5px;
      color: #334155;
      margin-top: 3px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-top">Université Sidi Mohamed Ben Abdellah · ENCG Fès</div>
    <h1>Rapport d'Audit de Sécurité &amp; Conformité Loi 09-08 (CNDP)</h1>
    <div class="header-sub">Centre de Contrôle Global — Synthèse mensuelle (30 derniers jours)</div>
  </div>

  <table class="meta-bar">
    <tr>
      <td><span class="meta-label">Généré le</span><span class="meta-val">{{ $generated_at }}</span></td>
      <td><span class="meta-label">Généré par</span><span class="meta-val">{{ $generated_by }}</span></td>
      <td><span class="meta-label">Période analysée</span><span class="meta-val">30 derniers jours</span></td>
      <td><span class="meta-label">Statut Conformité</span><span class="badge badge-ok">CONFORME CNDP 09-08</span></td>
    </tr>
  </table>

  <h2>1. Indicateurs Clés de Sécurité &amp; Trafic (30 jours)</h2>
  <table class="kpi-grid">
    <tr>
      <td class="kpi-box">
        <div class="kpi-num">{{ number_format($stats['visits_30d']) }}</div>
        <div class="kpi-label">Sessions enregistrées</div>
      </td>
      <td class="kpi-box gold">
        <div class="kpi-num">{{ number_format($stats['unique_ips_30d']) }}</div>
        <div class="kpi-label">Adresses IP uniques</div>
      </td>
      <td class="kpi-box red">
        <div class="kpi-num">{{ number_format($stats['failed_logins_30d']) }}</div>
        <div class="kpi-label">Tentatives échouées</div>
      </td>
      <td class="kpi-box green">
        <div class="kpi-num">{{ $stats['admin_2fa_enabled'] }}/{{ $stats['admin_total'] }}</div>
        <div class="kpi-label">Admins avec 2FA active</div>
      </td>
    </tr>
  </table>

  <table class="kpi-grid">
    <tr>
      <td class="kpi-box">
        <div class="kpi-num">{{ number_format($stats['blocked_ips']) }}</div>
        <div class="kpi-label">IPs bloquées (Firewall)</div>
      </td>
      <td class="kpi-box">
        <div class="kpi-num">{{ number_format($stats['suspended_users']) }}</div>
        <div class="kpi-label">Comptes suspendus</div>
      </td>
      <td class="kpi-box">
        <div class="kpi-num">{{ $stats['admin_2fa_required'] }}/{{ $stats['admin_total'] }}</div>
        <div class="kpi-label">Admins 2FA obligatoire</div>
      </td>
      <td class="kpi-box green">
        <div class="kpi-num">{{ $stats['backups_count'] }}</div>
        <div class="kpi-label">Sauvegardes DB archivées</div>
      </td>
    </tr>
  </table>

  <h2>2. Contrôles de Sécurité Actifs (Loi 09-08 &amp; OWASP Top 10)</h2>
  <table class="data">
    <thead>
      <tr>
        <th style="width:32%;">Mesure de sécurité</th>
        <th style="width:52%;">Implémentation technique vérifiée</th>
        <th style="width:16%;">Statut</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Chiffrement en transit</strong></td>
        <td>HTTPS / TLS 1.2+1.3, HSTS activé, liens externes HTTPS uniquement dans l'APK</td>
        <td><span class="badge badge-ok">ACTIF</span></td>
      </tr>
      <tr>
        <td><strong>Authentification &amp; Sessions</strong></td>
        <td>Cookies HttpOnly + SameSite=Lax (Web), Sanctum SHA-256 (8h max), Auto-logout inactivité 30 min</td>
        <td><span class="badge badge-ok">ACTIF</span></td>
      </tr>
      <tr>
        <td><strong>Protection Brute-Force &amp; DDoS</strong></td>
        <td>Rate-limiting double couche Nginx (5r/s auth, 30r/s API) + Laravel (5 essais/min) + Firewall IP</td>
        <td><span class="badge badge-ok">ACTIF</span></td>
      </tr>
      <tr>
        <td><strong>Protection Injection &amp; XSS</strong></td>
        <td>Requêtes paramétrées PDO/Eloquent, UUIDs sur ressources, 0 faille High/Critical (npm &amp; composer)</td>
        <td><span class="badge badge-ok">VÉRIFIÉ</span></td>
      </tr>
      <tr>
        <td><strong>Mode Sudo &amp; Traçabilité</strong></td>
        <td>Ré-authentification 10 min sur opérations critiques, journal d'audit Spatie + télémétrie IP</td>
        <td><span class="badge badge-ok">ACTIF</span></td>
      </tr>
    </tbody>
  </table>

  <h2>3. Pare-feu IP — Règles de Blocage Actives ({{ count($blocked_ips) }})</h2>
  @if(count($blocked_ips) === 0)
    <p style="color:#64748b;font-style:italic;">Aucune adresse IP bloquée actuellement.</p>
  @else
    <table class="data">
      <thead>
        <tr>
          <th>Adresse IP</th>
          <th>Motif du blocage</th>
          <th>Bloqué par</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
        @foreach($blocked_ips as $ip)
          <tr>
            <td><strong>{{ $ip['ip_address'] }}</strong></td>
            <td>{{ $ip['reason'] }}</td>
            <td>{{ $ip['blocked_by'] }}</td>
            <td>{{ $ip['created_at'] }}</td>
          </tr>
        @endforeach
      </tbody>
    </table>
  @endif

  <h2>4. Dernières Alertes d'Authentification Échouées (Top 10)</h2>
  @if(count($recent_failed) === 0)
    <p style="color:#64748b;font-style:italic;">Aucune tentative de connexion échouée enregistrée sur la période.</p>
  @else
    <table class="data">
      <thead>
        <tr>
          <th>Identifiant ciblé</th>
          <th>Adresse IP</th>
          <th>Localisation</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
        @foreach($recent_failed as $f)
          <tr>
            <td>{{ $f['identifier'] }}</td>
            <td>{{ $f['ip_address'] }}</td>
            <td>{{ $f['country_city'] }}</td>
            <td>{{ $f['created_at'] }}</td>
          </tr>
        @endforeach
      </tbody>
    </table>
  @endif

  <div class="footer">
    Document officiel généré automatiquement par le Portail Universitaire ENCG Fès (USMBA) — Usage administratif et audit CNDP 09-08.
    <div class="hash">Empreinte d'intégrité SHA-256 : {{ $integrity_hash }}</div>
  </div>
</body>
</html>
