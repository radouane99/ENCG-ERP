<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Bon de Décharge &amp; Prêt Matériel — {{ $equipment['name'] }}</title>
<style>
  @page { margin: 14mm; size: A4 portrait; }
  body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.5; margin: 0; }
  .bar { height: 6px; background: #0c2340; border-bottom: 2.5px solid #c59b27; margin-bottom: 12px; }
  .banner { background: #0c2340; color: #fff; padding: 12px 15px; border-radius: 6px; margin-bottom: 14px; }
  .banner h1 { margin: 0; font-size: 14.5px; text-transform: uppercase; }
  .banner .sub { font-size: 9px; color: #fde68a; margin-top: 2px; }
  .tbl { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .tbl td { border: 1px solid #cbd5e1; padding: 7px 9px; }
  .lbl { font-size: 8.5px; text-transform: uppercase; color: #64748b; font-weight: bold; display: block; }
  .val { font-size: 11px; font-weight: bold; color: #0c2340; }
  .clause { background: #fef9e7; border: 1px solid #f59e0b; border-left: 4px solid #c59b27; padding: 10px 12px; border-radius: 5px; font-size: 9.8px; margin-bottom: 16px; }
  .sign { width: 100%; border-collapse: collapse; margin-top: 20px; }
  .sign td { width: 50%; text-align: center; vertical-align: top; padding: 6px; }
  .box { border: 1px dashed #94a3b8; border-radius: 6px; height: 70px; margin-top: 6px; }
  .footer { text-align: center; font-size: 8.5px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 6px; margin-top: 18px; }
</style>
</head>
<body>
  <div class="bar"></div>
  <div class="banner">
    <h1>Bon Officiel de Décharge &amp; Prêt de Matériel Campus</h1>
    <div class="sub">Réf. {{ $ref }} · ENCG Fès (USMBA) · Service Communication &amp; Vie Associative · Émis le {{ $dateIssued }}</div>
  </div>

  <table class="tbl">
    <tr>
      <td style="width: 55%;">
        <span class="lbl">Désignation du Matériel</span>
        <span class="val">{{ $equipment['name'] }}</span>
      </td>
      <td style="width: 25%;">
        <span class="lbl">Catégorie</span>
        <span class="val">{{ $equipment['category'] }}</span>
      </td>
      <td style="width: 20%;">
        <span class="lbl">Quantité</span>
        <span class="val">{{ $equipment['quantity'] }}</span>
      </td>
    </tr>
    <tr>
      <td>
        <span class="lbl">Club Emprunteur</span>
        <span class="val">{{ $equipment['loaned_club_name'] ?? 'Club ENCG Fès' }}</span>
      </td>
      <td colspan="2">
        <span class="lbl">Étudiant Responsable (Emprunteur)</span>
        <span class="val">{{ $equipment['borrower_name'] ?? '—' }}</span>
      </td>
    </tr>
    <tr>
      <td>
        <span class="lbl">Date de Remise (Prêt)</span>
        <span class="val">{{ $equipment['loaned_at'] ?? $dateIssued }}</span>
      </td>
      <td>
        <span class="lbl">Date Limite de Restitution</span>
        <span class="val" style="color: #b91c1c;">{{ $equipment['due_date'] ?? '—' }}</span>
      </td>
      <td>
        <span class="lbl">État au Départ</span>
        <span class="val">{{ $equipment['condition'] ?? 'Bon état' }}</span>
      </td>
    </tr>
  </table>

  <div class="clause">
    <strong>Engagement de Restitution :</strong><br>
    Je soussigné(e), <strong>{{ $equipment['borrower_name'] ?? 'le responsable du club' }}</strong>, agissant au nom du club <strong>{{ $equipment['loaned_club_name'] ?? 'ENCG Fès' }}</strong>, reconnais avoir reçu le matériel désigné ci-dessus en parfait état de fonctionnement. Je m’engage personnellement et au nom du Bureau du Club à le restituer intact au Service Communication de l’ENCG Fès au plus tard le <strong>{{ $equipment['due_date'] ?? 'date convenue' }}</strong>. En cas de perte ou de dégradation, le club s’engage à assurer la réparation ou le remplacement.
  </div>

  <table class="sign">
    <tr>
      <td>
        <div style="font-weight: bold; color: #0c2340;">L’Étudiant Emprunteur</div>
        <div style="font-size: 8.5px; color: #64748b;">Signature précédée de « Lu et approuvé » + N° C.I.N</div>
        <div class="box"></div>
      </td>
      <td>
        <div style="font-weight: bold; color: #0c2340;">Agent Communication &amp; Logistique</div>
        <div style="font-size: 8.5px; color: #64748b;">Visa de sortie &amp; Visa de retour</div>
        <div class="box"></div>
      </td>
    </tr>
  </table>

  <div class="footer">
    ENCG Fès — Université Sidi Mohamed Ben Abdellah (USMBA) · Document interne de traçabilité matériel ({{ $ref }})
  </div>
</body>
</html>
