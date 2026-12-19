<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Certificat d'Agrément de Club — ENCG Fès</title>
    <style>
        @page { margin: 14mm 15mm 16mm 15mm; }
        body {
            font-family: 'DejaVu Sans', sans-serif;
            color: #0f172a;
            font-size: 11px;
            line-height: 1.5;
        }
        .frame {
            border: 3px double #0c2340;
            border-radius: 10px;
            padding: 18px 22px;
            background: #ffffff;
        }
        .gold-bar {
            height: 4px;
            background: #c59b27;
            margin: 10px 0 14px 0;
        }
        .title-block {
            text-align: center;
            margin-bottom: 16px;
        }
        .badge {
            display: inline-block;
            background: #fef3c7;
            color: #92400e;
            border: 1px solid #f59e0b;
            padding: 4px 14px;
            border-radius: 20px;
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 1px;
        }
        h1 {
            color: #0c2340;
            font-size: 20px;
            margin: 10px 0 4px 0;
            text-transform: uppercase;
            letter-spacing: 0.8px;
        }
        .subtitle {
            color: #475569;
            font-size: 11px;
            margin: 0;
        }
        .club-box {
            background: #f8fafc;
            border: 1.5px solid #0c2340;
            border-left: 6px solid #c59b27;
            border-radius: 8px;
            padding: 14px 16px;
            margin: 16px 0;
            text-align: center;
        }
        .club-name {
            font-size: 18px;
            font-weight: bold;
            color: #0c2340;
            margin: 0 0 4px 0;
        }
        .club-slogan {
            font-style: italic;
            color: #64748b;
            font-size: 10.5px;
            margin: 0;
        }
        .info-table {
            width: 100%;
            border-collapse: collapse;
            margin: 14px 0;
        }
        .info-table td {
            padding: 7px 10px;
            border: 1px solid #e2e8f0;
            font-size: 10.5px;
        }
        .info-table td.label {
            width: 34%;
            background: #f1f5f9;
            font-weight: bold;
            color: #0c2340;
        }
        .attest-text {
            text-align: justify;
            font-size: 11px;
            margin: 14px 0;
            color: #1e293b;
        }
        .footer-grid {
            width: 100%;
            margin-top: 22px;
            border-collapse: collapse;
        }
        .footer-grid td {
            vertical-align: top;
            width: 50%;
        }
        .sign-box {
            text-align: center;
            padding-top: 6px;
        }
        .sign-title {
            font-weight: bold;
            color: #0c2340;
            font-size: 10.5px;
            margin-bottom: 42px;
        }
        .sign-sub {
            font-size: 9.5px;
            color: #64748b;
            border-top: 1px solid #cbd5e1;
            display: inline-block;
            padding-top: 4px;
            padding-left: 16px;
            padding-right: 16px;
        }
        .ref-note {
            font-size: 8.5px;
            color: #64748b;
            margin-top: 12px;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="frame">
        <div class="title-block">
            <span class="badge">Saison Para-Estudiantine {{ $academicYear }}</span>
            <h1>Attestation Officielle d'Agrément de Club</h1>
            <p class="subtitle">Service Communication &amp; Vie Associative · École Nationale de Commerce et de Gestion de Fès</p>
        </div>

        <div class="gold-bar"></div>

        <p class="attest-text">
            La Direction de l’<strong>École Nationale de Commerce et de Gestion de Fès (ENCG Fès — USMBA)</strong>, sur avis favorable du
            <strong>Service Communication &amp; Vie Associative</strong>, certifie que l’association estudiantine ci-après est officiellement
            <strong>agréée et autorisée</strong> à exercer ses activités scientifiques, culturelles, sociales et para-universitaires au titre de
            l’année universitaire <strong>{{ $academicYear }}</strong> :
        </p>

        <div class="club-box">
            @if(!empty($clubLogoBase64))
                <div style="margin-bottom: 8px;">
                    <img src="{{ $clubLogoBase64 }}" alt="Logo Club" style="height: 48px; max-width: 140px; object-fit: contain;">
                </div>
            @endif
            <div class="club-name">{{ $club['name'] ?? 'Club ENCG Fès' }}</div>
            @if(!empty($club['slogan']))
                <div class="club-slogan">« {{ $club['slogan'] }} »</div>
            @endif
        </div>

        <table class="info-table">
            <tr>
                <td class="label">Catégorie / Vocation</td>
                <td>{{ $club['category'] ?? 'Vie Associative' }}</td>
            </tr>
            <tr>
                <td class="label">Domiciliation</td>
                <td>{{ ($club['domiciled_at_encgf'] ?? true) ? 'Domicilié à l’ENCG Fès (USMBA)' : 'Association partenaire externe' }}</td>
            </tr>
            <tr>
                <td class="label">Président(e) Officiel(le)</td>
                <td>
                    <strong>{{ $club['president_name'] ?? 'Bureau Exécutif' }}</strong>
                    @if(!empty($club['president_cin']))
                        · CIN : <strong>{{ $club['president_cin'] }}</strong>
                    @endif
                </td>
            </tr>
            <tr>
                <td class="label">Coordonnées du Bureau</td>
                <td>
                    {{ $club['president_email'] ?? '—' }}
                    @if(!empty($club['president_phone']))
                        · Tél : {{ $club['president_phone'] }}
                    @endif
                </td>
            </tr>
            <tr>
                <td class="label">Année de Création / Saison</td>
                <td>Créé en {{ $club['founded_year'] ?? date('Y') }} · Agrément valable pour la saison <strong>{{ $academicYear }}</strong></td>
            </tr>
            <tr>
                <td class="label">Référence d’Agrément</td>
                <td><strong>{{ $accreditationRef }}</strong> · Délivré le {{ $issuedAt }}</td>
            </tr>
        </table>

        <p class="attest-text">
            La présente attestation est délivrée au Bureau Exécutif du club pour servir et valoir ce que de droit auprès des institutions,
            partenaires, sponsors et organismes publics ou privés, sous réserve du strict respect du règlement intérieur et de la charte
            graphique officielle de l’ENCG Fès.
        </p>

        <table class="footer-grid">
            <tr>
                <td class="sign-box">
                    <div class="sign-title">Service Communication &amp; Vie Associative</div>
                    <div class="sign-sub">Visa &amp; Cachet du Service</div>
                </td>
                <td class="sign-box">
                    <div class="sign-title">Fès, le {{ $issuedAt }}<br>La Direction de l’ENCG Fès</div>
                    <div class="sign-sub">Cachet &amp; Signature Officielle</div>
                </td>
            </tr>
        </table>

        <div class="ref-note">
            Document généré par la plateforme ENCG Fès ERP · Réf. {{ $accreditationRef }}
        </div>
    </div>
</body>
</html>
