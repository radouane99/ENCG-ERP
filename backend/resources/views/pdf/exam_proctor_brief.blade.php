<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Fiche Surveillants — ENCG Fès</title>
    <style>
        @page { size: A4 portrait; margin: 12mm; }
        body { font-family: Helvetica, Arial, sans-serif; color: #0f172a; font-size: 9.5pt; line-height: 1.4; margin: 0; }
        .frame { border: 2px solid #0B1F3F; padding: 14px; }
        .header { width: 100%; border-collapse: collapse; border-bottom: 2px solid #C88A1B; padding-bottom: 8px; margin-bottom: 12px; }
        .header td { vertical-align: middle; }
        .title-box { background: #0B1F3F; color: #ffffff; padding: 10px 14px; border-radius: 4px; margin-bottom: 12px; text-align: center; }
        .title-box h1 { margin: 0; font-size: 13pt; letter-spacing: 0.5px; text-transform: uppercase; }
        .title-box p { margin: 3px 0 0; font-size: 8.5pt; color: #DFA642; }
        .meta { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .meta td { border: 1px solid #cbd5e1; padding: 6px 8px; font-size: 8.8pt; }
        .meta .lbl { background: #f1f5f9; font-weight: bold; color: #0B1F3F; width: 22%; }
        .section-title { font-size: 10pt; font-weight: bold; color: #0B1F3F; text-transform: uppercase; border-left: 4px solid #C88A1B; padding-left: 8px; margin: 12px 0 6px; }
        .proctors { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        .proctors th { background: #133A72; color: #fff; font-size: 8pt; text-transform: uppercase; padding: 6px; border: 1px solid #133A72; text-align: left; }
        .proctors td { border: 1px solid #cbd5e1; padding: 6px; font-size: 8.5pt; }
        .rules { background: #fffbeb; border: 1px solid #fcd34d; padding: 8px 12px; border-radius: 4px; font-size: 8.2pt; }
        .rules ul { margin: 4px 0 0; padding-left: 16px; }
        .rules li { margin-bottom: 3px; }
        .footer { width: 100%; border-collapse: collapse; margin-top: 16px; border-top: 1px solid #cbd5e1; padding-top: 8px; }
    </style>
</head>
<body>
<div class="frame">
    <table class="header">
        <tr>
            <td style="width: 65%;">
                <strong style="color:#0B1F3F; font-size:11pt;">ENCG FÈS · USMBA</strong><br>
                <span style="font-size:8pt; color:#475569;">École Nationale de Commerce et de Gestion de Fès — Service des Examens</span>
            </td>
            <td style="width: 35%; text-align: right; font-size: 7.8pt; color: #64748b;">
                Généré le {{ $generatedAt ?? now()->format('d/m/Y H:i') }}<br>
                <strong>Kit Salle Officiel</strong>
            </td>
        </tr>
    </table>

    <div class="title-box">
        <h1>Fiche de Surveillance &amp; Consignes Jour J</h1>
        <p>{{ $exam->examSession->name ?? "Session d'Examens" }}</p>
    </div>

    <table class="meta">
        <tr>
            <td class="lbl">Module</td>
            <td><strong>{{ $exam->module->name ?? '—' }}</strong> ({{ $exam->module->code ?? '—' }})</td>
            <td class="lbl">Salle / Amphi</td>
            <td><strong>{{ $room->name ?? ($exam->room->name ?? '—') }}</strong></td>
        </tr>
        <tr>
            <td class="lbl">Filière / Groupe</td>
            <td>{{ $exam->module->filiere->name ?? '—' }} · {{ $exam->group->name ?? '—' }}</td>
            <td class="lbl">Date &amp; Horaire</td>
            <td>{{ $exam->exam_date ? \Carbon\Carbon::parse($exam->exam_date)->format('d/m/Y') : '—' }} · {{ $exam->start_time ? substr($exam->start_time, 0, 5) : '—' }} ({{ $exam->duration_minutes ?? 120 }} min)</td>
        </tr>
        <tr>
            <td class="lbl">Candidats affectés</td>
            <td><strong>{{ $studentsCount ?? 0 }}</strong> étudiant(s)</td>
            <td class="lbl">Capacité Examen (50 %)</td>
            <td>{{ $room ? $room->effectiveExamCapacity() : '—' }} places</td>
        </tr>
    </table>

    <div class="section-title">Surveillants Affectés</div>
    <table class="proctors">
        <thead>
            <tr>
                <th style="width:32%;">Nom &amp; Prénom</th>
                <th style="width:22%;">Rôle</th>
                <th style="width:26%;">Email</th>
                <th style="width:20%;">Confirmation / Visa</th>
            </tr>
        </thead>
        <tbody>
        @forelse($surveillances as $surv)
            <tr>
                <td><strong>{{ $surv->professor?->name ?? '—' }}</strong></td>
                <td>{{ $surv->role ?? 'Surveillant' }}</td>
                <td>{{ $surv->professor?->email ?? '—' }}</td>
                <td>{{ $surv->confirmed_at ? 'Confirmé' : 'En attente' }}</td>
            </tr>
        @empty
            <tr><td colspan="4" style="text-align:center; color:#64748b;">Aucun surveillant affecté pour le moment.</td></tr>
        @endforelse
        </tbody>
    </table>

    <div class="section-title">Consignes Critiques Jour J</div>
    <div class="rules">
        <ul>
            <li>Présentation obligatoire <strong>15 minutes avant</strong> le début de l'épreuve pour retirer l'enveloppe des sujets et la feuille d'émargement.</li>
            <li>Vérification stricte de la carte d'étudiant ou CIN et respect du placement numéroté anti-triche.</li>
            <li>Téléphones portables et objets connectés strictement interdits ; tout incident doit être consigné immédiatement sur le Hub de Surveillance.</li>
            <li><strong>Contrôle obligatoire en fin d'épreuve :</strong> recompter les copies physiques et comparer avec <em>Présents + Retards</em> avant de sceller le PV. Tout écart nécessite un motif écrit.</li>
            <li>Remettre l'enveloppe scellée directement au Service de la Scolarité (chaîne de garde horodatée).</li>
        </ul>
    </div>

    <table class="footer">
        <tr>
            <td style="width: 18%; vertical-align: middle;">
                @if(!empty($qrBase64))
                    <img src="{{ $qrBase64 }}" style="width: 64px; height: 64px; border: 1px solid #cbd5e1; padding: 2px;" alt="QR Hub">
                @endif
            </td>
            <td style="width: 47%; vertical-align: middle; font-size: 7.8pt; color: #475569;">
                <strong style="color:#0B1F3F;">Accès rapide au Hub de Surveillance</strong><br>
                Scannez ce QR Code pour pointer les étudiants, signaler un incident ou demander un remplacement d'urgence.<br>
                <span style="font-family: monospace; font-size: 7pt;">Réf: EXAM-{{ $exam->id }}</span>
            </td>
            <td style="width: 35%; text-align: center; vertical-align: top; font-size: 8pt;">
                <strong style="color:#0B1F3F;">Émargement Réception Enveloppe</strong><br><br><br>
                <span style="border-top: 1px solid #94a3b8; padding-top: 2px; display: inline-block; width: 85%; color: #64748b; font-size: 7pt;">Signature Surveillant Principal</span>
            </td>
        </tr>
    </table>
</div>
</body>
</html>
