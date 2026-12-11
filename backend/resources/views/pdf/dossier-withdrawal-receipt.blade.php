<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Décharge de Retrait de Dossier — {{ $withdrawal->receipt_reference }}</title>
<style>
  body { font-family: DejaVu Sans, sans-serif; color: #0f213d; font-size: 11px; margin: 26px 32px; line-height: 1.55; }
  .header { border-bottom: 3px solid #133A72; padding-bottom: 12px; margin-bottom: 18px; }
  .header-top { font-size: 10px; color: #4b596e; text-transform: uppercase; letter-spacing: 0.08em; }
  .school { font-size: 15px; font-weight: bold; color: #133A72; margin-top: 3px; }
  .ref-box { float: right; border: 1px solid #c88a1b; background: #fdf7ea; padding: 6px 10px; border-radius: 4px; font-size: 10px; font-weight: bold; color: #825610; }
  h1 { text-align: center; font-size: 16px; color: #133A72; text-transform: uppercase; letter-spacing: 0.06em; margin: 22px 0 6px; }
  .subtitle { text-align: center; font-size: 11px; color: #A31F24; font-weight: bold; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  th, td { border: 1px solid #dfd8ca; padding: 8px 10px; text-align: left; }
  th { background: #f1ece2; color: #133A72; font-size: 10px; text-transform: uppercase; width: 32%; }
  .declaration { background: #f6f3ec; border-left: 4px solid #2A7B76; padding: 12px 14px; margin: 16px 0 26px; font-size: 11px; }
  .signatures { width: 100%; border: none; margin-top: 24px; }
  .signatures td { border: none; width: 50%; vertical-align: top; text-align: center; padding: 10px; }
  .sig-box { height: 78px; border: 1px dashed #c8bfa9; margin-top: 8px; border-radius: 4px; }
  .footer { position: fixed; bottom: 18px; left: 32px; right: 32px; border-top: 1px solid #dfd8ca; padding-top: 6px; font-size: 9px; color: #4b596e; text-align: center; }
</style>
</head>
<body>
  <div class="header">
    <div class="ref-box">Réf : {{ $withdrawal->receipt_reference }}</div>
    <div class="header-top">Royaume du Maroc · Université Sidi Mohamed Ben Abdellah — Fès</div>
    <div class="school">{{ $institution->name ?? 'École Nationale de Commerce et de Gestion de Fès (ENCG Fès)' }}</div>
    <div style="font-size:10px;color:#4b596e;">Service de la Scolarité &amp; des Affaires Estudiantines</div>
  </div>

  <h1>Décharge de Retrait de Dossier Étudiant</h1>
  <div class="subtitle">
    {{ $withdrawal->type === 'definitive' ? 'RETRAIT DÉFINITIF' : 'RETRAIT PROVISOIRE (AVEC ENGAGEMENT DE RESTITUTION)' }}
  </div>

  <table>
    <tr>
      <th>Nom &amp; Prénom de l’étudiant</th>
      <td><strong>{{ strtoupper($student->last_name ?? '') }} {{ $student->first_name ?? '' }}</strong></td>
    </tr>
    <tr>
      <th>CNE / Code Massar</th>
      <td>{{ $student->cne ?? '—' }}</td>
    </tr>
    <tr>
      <th>CNIE</th>
      <td>{{ $withdrawal->cnie_number ?? ($student->cin ?? '—') }}</td>
    </tr>
    <tr>
      <th>Pièce(s) retirée(s)</th>
      <td>
        @switch($withdrawal->document_type)
          @case('bac_original') Original du Diplôme du Baccalauréat @break
          @case('full_dossier') Dossier physique complet d’inscription @break
          @case('diploma') Diplôme / Attestation de réussite originale @break
          @default Relevé / Pièce administrative originale
        @endswitch
      </td>
    </tr>
    <tr>
      <th>Motif du retrait</th>
      <td>{{ $withdrawal->reason }}</td>
    </tr>
    <tr>
      <th>Date de retrait</th>
      <td>{{ optional($withdrawal->withdrawn_at)->format('d/m/Y') }}</td>
    </tr>
    @if($withdrawal->type === 'provisional')
    <tr>
      <th>Date prévue de restitution</th>
      <td>{{ $withdrawal->expected_return_at ? $withdrawal->expected_return_at->format('d/m/Y') : 'À préciser par la scolarité' }}</td>
    </tr>
    @endif
  </table>

  <div class="declaration">
    Je soussigné(e), <strong>{{ strtoupper($student->last_name ?? '') }} {{ $student->first_name ?? '' }}</strong>
    (CNIE : <strong>{{ $withdrawal->cnie_number ?? ($student->cin ?? '—') }}</strong>), reconnais avoir retiré
    {{ $withdrawal->type === 'definitive' ? 'à titre définitif' : 'à titre provisoire' }}
    la pièce mentionnée ci-dessus auprès du Service de la Scolarité de l’ENCG Fès.
    @if($withdrawal->type === 'provisional')
      Je m’engage à restituer l’original au service de la scolarité au plus tard à la date indiquée ci-dessus.
    @else
      Je déclare avoir été informé(e) que le retrait définitif met fin à mon inscription administrative en cours.
    @endif
  </div>

  <table class="signatures">
    <tr>
      <td>
        <strong>Signature de l’Étudiant(e)</strong><br>
        <span style="font-size:9px;color:#4b596e;">Précédée de la mention « Lu et approuvé »</span>
        <div class="sig-box"></div>
      </td>
      <td>
        <strong>{{ $directorTitle }} / Service Scolarité</strong><br>
        <span style="font-size:9px;color:#4b596e;">{{ $directorName }} · Cachet officiel ENCG Fès</span>
        <div class="sig-box"></div>
      </td>
    </tr>
  </table>

  <div class="footer">
    ENCG Fès — Route d’Immouzer, B.P. A81, 30000 Fès · Tél : 0535 62 29 32 · Document officiel généré le {{ now()->format('d/m/Y H:i') }} · Traité par : {{ $withdrawal->processor->name ?? 'Administration' }}
  </div>
</body>
</html>
