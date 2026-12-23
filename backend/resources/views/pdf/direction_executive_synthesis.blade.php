@extends('pdf.layouts.pdf_master')

@section('title', 'Synthèse Exécutive de Direction — ENCG Fès')

@section('styles')
<style>
    .exec-banner {
        background-color: #1a3673;
        color: #ffffff;
        padding: 10px 14px;
        border-radius: 4px;
        margin-bottom: 10px;
    }
    .exec-banner-title {
        font-size: 13pt;
        font-weight: bold;
        letter-spacing: 0.4px;
        text-transform: uppercase;
        margin: 0;
    }
    .exec-banner-sub {
        font-size: 8pt;
        color: #e2e8f0;
        margin-top: 3px;
    }
    .section-heading {
        font-size: 9pt;
        font-weight: bold;
        color: #1a3673;
        text-transform: uppercase;
        border-bottom: 1.5px solid #c88a1b;
        padding-bottom: 2px;
        margin-top: 10px;
        margin-bottom: 6px;
    }
    .kpi-grid {
        width: 100%;
        border-collapse: separate;
        border-spacing: 5px;
        margin: 0 -5px 4px -5px;
    }
    .kpi-card {
        width: 33.33%;
        border: 1px solid #cbd5e1;
        border-top: 2.5px solid #1a3673;
        border-radius: 3px;
        padding: 6px 8px;
        background-color: #f8fafc;
        vertical-align: top;
    }
    .kpi-card-gold {
        border-top-color: #c88a1b;
    }
    .kpi-label {
        font-size: 7pt;
        color: #475569;
        text-transform: uppercase;
        font-weight: bold;
    }
    .kpi-value {
        font-size: 14pt;
        font-weight: bold;
        color: #0f172a;
        margin: 2px 0;
    }
    .kpi-sub {
        font-size: 6.8pt;
        color: #64748b;
    }
    .data-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 7.5pt;
        margin-bottom: 6px;
    }
    .data-table th {
        background-color: #f1f5f9;
        color: #1a3673;
        font-weight: bold;
        text-align: left;
        padding: 4px 6px;
        border: 1px solid #cbd5e1;
    }
    .data-table td {
        padding: 3.5px 6px;
        border: 1px solid #e2e8f0;
        color: #1e293b;
    }
    .badge-ok {
        display: inline-block;
        background-color: #dcfce7;
        color: #166534;
        border: 1px solid #86efac;
        padding: 1px 6px;
        border-radius: 3px;
        font-weight: bold;
        font-size: 7pt;
    }
    .badge-warn {
        display: inline-block;
        background-color: #fef3c7;
        color: #92400e;
        border: 1px solid #fcd34d;
        padding: 1px 6px;
        border-radius: 3px;
        font-weight: bold;
        font-size: 7pt;
    }
    .status-box {
        border: 1px solid #cbd5e1;
        background-color: #f8fafc;
        border-radius: 3px;
        padding: 6px 8px;
        font-size: 7.5pt;
    }
</style>
@endsection

@section('content')
    <div class="exec-banner">
        <table width="100%" style="border-collapse: collapse;">
            <tr>
                <td style="width: 72%; vertical-align: middle;">
                    <div class="exec-banner-title">Synthèse Exécutive de Direction</div>
                    <div class="exec-banner-sub">
                        Année Universitaire : <strong>{{ $academicYear }}</strong> · Établie le {{ $generatedAt }} par {{ $generatedBy }}
                    </div>
                </td>
                <td style="width: 28%; text-align: right; vertical-align: middle;">
                    <span style="display: inline-block; background: #c88a1b; color: #ffffff; font-size: 7pt; font-weight: bold; padding: 3px 8px; border-radius: 3px; text-transform: uppercase;">
                        Réf. {{ $referenceCode }}
                    </span>
                </td>
            </tr>
        </table>
    </div>

    <div class="section-heading">1. Indicateurs Clés de Pilotage (Temps Réel)</div>
    <table class="kpi-grid">
        <tr>
            <td class="kpi-card">
                <div class="kpi-label">Effectif Étudiants</div>
                <div class="kpi-value">{{ number_format($metrics['active_students'], 0, ',', ' ') }}</div>
                <div class="kpi-sub">
                    Actifs inscrits
                    @if($metrics['pending_students'] > 0)
                        · +{{ $metrics['pending_students'] }} préinscription(s) en attente
                    @endif
                </div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">Corps Professoral</div>
                <div class="kpi-value">{{ number_format($metrics['professors_total'], 0, ',', ' ') }}</div>
                <div class="kpi-sub">
                    {{ $metrics['permanents_count'] }} permanent(s) · {{ $metrics['vacataires_count'] }} vacataire(s) actif(s)
                </div>
            </td>
            <td class="kpi-card kpi-card-gold">
                <div class="kpi-label">Assiduité Campus</div>
                <div class="kpi-value">{{ $metrics['attendance_rate'] !== null ? $metrics['attendance_rate'].'%' : 'N/A' }}</div>
                <div class="kpi-sub">
                    Sur {{ number_format($metrics['attendance_records'], 0, ',', ' ') }} pointages enregistrés
                </div>
            </td>
        </tr>
        <tr>
            <td class="kpi-card kpi-card-gold">
                <div class="kpi-label">Guichet Unique (En attente)</div>
                <div class="kpi-value">{{ $metrics['pending_student_docs'] + $metrics['pending_prof_docs'] }}</div>
                <div class="kpi-sub">
                    {{ $metrics['pending_student_docs'] }} étudiant(s) · {{ $metrics['pending_prof_docs'] }} enseignant(s) · {{ $metrics['pending_absences'] }} justificatif(s)
                </div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">Offre & Infrastructures</div>
                <div class="kpi-value">{{ $metrics['modules_count'] }} modules</div>
                <div class="kpi-sub">
                    {{ $metrics['filieres_count'] }} filière(s) active(s) · {{ $metrics['rooms_count'] }} salle(s) & amphis
                </div>
            </td>
            <td class="kpi-card">
                <div class="kpi-label">Évaluations & Notes</div>
                <div class="kpi-value">{{ number_format($metrics['grades_count'], 0, ',', ' ') }}</div>
                <div class="kpi-sub">
                    Notes saisies · {{ $metrics['exams_count'] }} examen(s) planifié(s)
                </div>
            </td>
        </tr>
    </table>

    <div class="section-heading">2. Répartition des Effectifs par Filière</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 18%;">Code</th>
                <th style="width: 52%;">Intitulé de la Filière</th>
                <th style="width: 15%; text-align: right;">Effectif</th>
                <th style="width: 15%; text-align: right;">Part (%)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($filieres as $row)
                <tr>
                    <td><strong>{{ $row['code'] }}</strong></td>
                    <td>{{ $row['name'] }}</td>
                    <td style="text-align: right; font-weight: bold;">{{ $row['count'] }}</td>
                    <td style="text-align: right;">{{ $row['share'] }}%</td>
                </tr>
            @empty
                <tr>
                    <td colspan="4" style="text-align: center; color: #64748b; font-style: italic;">
                        Aucune filière enregistrée pour cette année universitaire.
                    </td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="section-heading">3. Contrôle Qualité des Données & Intégrité ({{ $academicYear }})</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 65%;">Contrôle d'Intégrité</th>
                <th style="width: 15%; text-align: right;">Anomalies</th>
                <th style="width: 20%; text-align: center;">Statut</th>
            </tr>
        </thead>
        <tbody>
            @foreach($qualityChecks as $check)
                <tr>
                    <td>{{ $check['label'] }}</td>
                    <td style="text-align: right; font-weight: bold;">{{ $check['count'] ?? '—' }}</td>
                    <td style="text-align: center;">
                        @if(($check['count'] ?? 0) === 0)
                            <span class="badge-ok">CONFORME</span>
                        @else
                            <span class="badge-warn">À VÉRIFIER</span>
                        @endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="section-heading">4. Sécurité & Continuité d'Activité (Sauvegarde Base de Données)</div>
    <div class="status-box">
        @if(!empty($backup) && empty($backup['error']) && !empty($backup['created_at']))
            <span class="badge-ok">SYSTÈME SÉCURISÉ</span>
            <span style="margin-left: 6px;">
                Dernière sauvegarde disponible le <strong>{{ $backup['formatted_date'] }}</strong>
                @if(!empty($backup['size_label']))
                    ({{ $backup['size_label'] }})
                @endif
                · {{ !empty($backup['restore_verified']) ? 'Restauration certifiée sur base isolée' : 'Archive compressée vérifiée' }}.
            </span>
        @else
            <span class="badge-warn">SAUVEGARDE REQUISE</span>
            <span style="margin-left: 6px;">
                Aucune archive récente détectée dans le stockage sécurisé. Il est recommandé de lancer une sauvegarde depuis le Tableau de Bord.
            </span>
        @endif
    </div>
@endsection
