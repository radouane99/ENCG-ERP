<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Attestation de Présence aux Examens — ENCG Fès</title>
    <style>
        @page { size: A4 portrait; margin: 14mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #0f172a; font-size: 10pt; line-height: 1.5; margin: 0; }
        .frame { border: 3px double #0B1F3F; padding: 18px; min-height: 255mm; position: relative; }
        .header { width: 100%; border-collapse: collapse; border-bottom: 2px solid #C88A1B; margin-bottom: 18px; padding-bottom: 10px; }
        .header td { vertical-align: middle; }
        .title { text-align: center; margin: 14px 0 18px; }
        .title h1 { margin: 0; font-size: 16pt; color: #0B1F3F; text-transform: uppercase; letter-spacing: 0.6px; }
        .title p { margin: 4px 0 0; font-size: 9.5pt; color: #2A7B76; font-weight: bold; }
        .student-box { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #0B1F3F; padding: 10px 14px; margin-bottom: 16px; }
        .student-box table { width: 100%; border-collapse: collapse; }
        .student-box td { padding: 3px 6px; font-size: 9.5pt; }
        .exams { width: 100%; border-collapse: collapse; margin: 14px 0 20px; }
        .exams th { background: #0B1F3F; color: #ffffff; font-size: 8.5pt; padding: 7px 6px; border: 1px solid #0B1F3F; text-align: left; text-transform: uppercase; }
        .exams td { border: 1px solid #cbd5e1; padding: 7px 6px; font-size: 9pt; }
        .badge { display: inline-block; padding: 2px 6px; border-radius: 3px; background: #d1fae5; color: #065f46; font-size: 7.5pt; font-weight: bold; }
        .sig-row { width: 100%; border-collapse: collapse; margin-top: 26px; }
        .footer { position: absolute; bottom: 14px; left: 18px; right: 18px; border-top: 1px solid #C88A1B; padding-top: 8px; font-size: 7.5pt; color: #64748b; text-align: center; }
    </style>
</head>
<body>
<div class="frame">
    <table class="header">
        <tr>
            <td style="width: 35%; font-size: 8pt; color: #0B1F3F; font-weight: bold;">
                ROYAUME DU MAROC<br>
                UNIVERSITÉ SIDI MOHAMED<br>
                BEN ABDELLAH DE FÈS
            </td>
            <td style="width: 30%; text-align: center;">
                @if(!empty($logoBase64))
                    <img src="{{ $logoBase64 }}" style="height: 54px;" alt="ENCG Fès">
                @else
                    <strong style="color:#0B1F3F; font-size: 13pt;">ENCG FÈS</strong>
                @endif
            </td>
            <td style="width: 35%; text-align: right; font-size: 8pt; color: #475569;">
                <strong>Service de la Scolarité</strong><br>
                &amp; des Examens<br>
                Fait à Fès, le {{ $generatedAt ?? now()->format('d/m/Y') }}
            </td>
        </tr>
    </table>

    <div class="title">
        <h1>Attestation de Présence aux Examens</h1>
        <p>{{ $sessionName ?? "Session d'Examens" }}</p>
    </div>

    <p style="font-size: 10pt; text-align: justify;">
        La Direction des Études et de la Scolarité de l’<strong>École Nationale de Commerce et de Gestion de Fès (ENCG Fès)</strong>
        atteste que l’étudiant(e) ci-dessous a effectivement pris part aux épreuves d’examen mentionnées dans le tableau suivant :
    </p>

    <div class="student-box">
        <table>
            <tr>
                <td style="width: 24%; color:#475569; font-weight:bold;">Nom &amp; Prénom :</td>
                <td style="width: 40%;"><strong>{{ $studentName }}</strong></td>
                <td style="width: 14%; color:#475569; font-weight:bold;">CNE :</td>
                <td style="width: 22%; font-family: monospace;"><strong>{{ $studentCne }}</strong></td>
            </tr>
            <tr>
                <td style="color:#475569; font-weight:bold;">Filière :</td>
                <td>{{ $filiereName }}</td>
                <td style="color:#475569; font-weight:bold;">Référence :</td>
                <td style="font-family: monospace; font-size: 8pt;">{{ $reference }}</td>
            </tr>
        </table>
    </div>

    <table class="exams">
        <thead>
            <tr>
                <th style="width: 15%;">Date</th>
                <th style="width: 14%;">Horaire</th>
                <th style="width: 39%;">Module / Épreuve</th>
                <th style="width: 18%;">Salle</th>
                <th style="width: 14%; text-align: center;">Statut</th>
            </tr>
        </thead>
        <tbody>
        @foreach($attendedExams as $row)
            <tr>
                <td>{{ $row['date'] }}</td>
                <td>{{ $row['time'] }}</td>
                <td><strong>{{ $row['module'] }}</strong></td>
                <td>{{ $row['room'] }}</td>
                <td style="text-align: center;"><span class="badge">{{ $row['status_label'] }}</span></td>
            </tr>
        @endforeach
        </tbody>
    </table>

    <p style="font-size: 8.8pt; color: #475569;">
        La présente attestation est délivrée automatiquement à l’intéressé(e) à sa demande pour servir et valoir ce que de droit.
        Les présences listées ci-dessus sont certifiées par le registre numérique d’émargement de l’ENCG Fès.
    </p>

    <table class="sig-row">
        <tr>
            <td style="width: 22%; vertical-align: middle;">
                @if(!empty($qrBase64))
                    <img src="{{ $qrBase64 }}" style="width: 72px; height: 72px; border: 1px solid #cbd5e1; padding: 2px;" alt="QR Vérification">
                @endif
            </td>
            <td style="width: 40%; vertical-align: middle; font-size: 7.5pt; color: #64748b;">
                <strong style="color:#0B1F3F;">Document Vérifiable</strong><br>
                Scannez ce QR Code pour confirmer l’authenticité de cette attestation.<br>
                <span style="font-family: monospace;">{{ $reference }}</span>
            </td>
            <td style="width: 38%; text-align: center; vertical-align: top;">
                <strong style="color:#0B1F3F; font-size: 9.5pt;">Le Chef de la Scolarité</strong><br>
                <span style="font-size: 7.5pt; color: #64748b;">Cachet &amp; Signature Électronique</span><br><br>
                <span style="color: #059669; font-weight: bold; font-size: 8pt;">[Certifié numériquement ENCG Fès]</span>
            </td>
        </tr>
    </table>

    <div class="footer">
        ENCG Fès — Route Principale d’Imouzzer, B.P. 1255, Fès 30000, Maroc | Tél : +212 5 35 60 06 43 | encg-fes.ac.ma
    </div>
</div>
</body>
</html>
