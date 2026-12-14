<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Affiche A4 — Campagne Cartes Professionnelles ENCG Fès</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  html, body {
    margin: 0; padding: 0; font-family: DejaVu Sans, sans-serif; color: #0A1E3D; background: #FFFFFF;
  }
  .poster {
    border: 1.2mm solid #0B1F3F; border-radius: 4mm; overflow: hidden;
    position: relative; background: #FFFFFF;
  }
  .top-band {
    background: #0B1F3F; color: #FFFFFF; padding: 7mm 8mm 6mm;
    border-bottom: 1.5mm solid #DFA642;
  }
  .logos-bar {
    background: #FFFFFF; padding: 4.5mm 8mm; border-bottom: 0.4mm solid #DCE5F0;
  }
  .logos-bar table { width: 100%; border-collapse: collapse; }
  .logos-bar td { vertical-align: middle; }
  .content { padding: 8mm 10mm 7mm; text-align: center; }
  .kicker {
    display: inline-block; background: #F0F9F4; border: 0.35mm solid #006233; color: #006233;
    border-radius: 3mm; padding: 1.5mm 5mm; font-size: 9px; font-weight: bold;
    text-transform: uppercase; letter-spacing: 0.08em;
  }
  .title-fr { font-size: 18px; font-weight: bold; color: #0B1F3F; margin: 4.5mm 0 2mm; line-height: 1.24; }
  .title-ar { font-size: 16px; font-weight: bold; color: #133A72; margin: 0 0 5mm; }
  .qr-card {
    display: inline-block; padding: 5mm; border: 0.9mm solid #DFA642; border-radius: 4mm;
    background: #FFFFFF; margin: 2mm auto 4mm;
  }
  .qr-card img { width: 62mm; height: 62mm; display: block; }
  .scan-cta { font-size: 11px; font-weight: bold; color: #006233; margin-bottom: 5mm; }
  .steps { width: 100%; border-collapse: separate; border-spacing: 3mm 0; margin: 3mm 0 5mm; table-layout: fixed; }
  .step-cell {
    background: #F8FAFC; border: 0.35mm solid #CBD5E1; border-radius: 2.5mm;
    padding: 3.5mm 3mm; text-align: center; vertical-align: top;
  }
  .step-num {
    display: inline-block; width: 6.5mm; height: 6.5mm; line-height: 6.5mm;
    border-radius: 3.25mm; background: #133A72; color: #F4D37E; font-size: 10px; font-weight: bold;
    margin-bottom: 1.8mm;
  }
  .step-t { font-size: 9.5px; font-weight: bold; color: #0B1F3F; margin-bottom: 1mm; }
  .step-d { font-size: 8px; color: #475569; line-height: 1.35; }
  .url-box {
    background: #F4F7FB; border: 0.3mm dashed #94A3B8; border-radius: 2mm;
    padding: 2.5mm 4mm; font-family: DejaVu Sans Mono, monospace; font-size: 8.5px; color: #133A72;
    word-break: break-all; margin: 2mm 0 4mm;
  }
  .sec-note {
    background: #F0F9F4; border: 0.35mm solid #006233; border-radius: 2.5mm;
    padding: 3mm 5mm; font-size: 8.5px; color: #1E293B; line-height: 1.45; text-align: left;
  }
  .footer {
    background: #0B1F3F; color: #E2E8F0; padding: 3.5mm 8mm; font-size: 8.5px;
    border-top: 1.2mm solid #DFA642;
  }
  .footer table { width: 100%; border-collapse: collapse; }
</style>
</head>
<body>
  <div class="poster">
    <div class="logos-bar">
      <table>
        <tr>
          <td style="width:22%;">
            @if($mesrsiDataUri)<img src="{{ $mesrsiDataUri }}" style="height:17mm;width:auto;" alt="MESRSI">@endif
          </td>
          <td style="width:52%;text-align:center;">
            <div style="font-size:8.5px;font-weight:bold;color:#9A6E1B;text-transform:uppercase;letter-spacing:0.06em;">
              Royaume du Maroc · MESRSI
            </div>
            <div style="font-size:10px;font-weight:bold;color:#0B1F3F;margin-top:0.8mm;">
              Ministère de l’Enseignement Supérieur,<br>de la Recherche Scientifique et de l’Innovation
            </div>
          </td>
          <td style="width:26%;text-align:right;">
            @if($encgDataUri)<img src="{{ $encgDataUri }}" style="height:13.5mm;width:auto;" alt="ENCG Fès">@endif
          </td>
        </tr>
      </table>
    </div>

    <div class="top-band">
      <div style="font-size:9px;font-weight:bold;color:#F4D37E;text-transform:uppercase;letter-spacing:0.12em;text-align:center;">
        Administration · Personnel Administratif, Technique &amp; Enseignant
      </div>
      <div style="font-size:17px;font-weight:bold;color:#FFFFFF;text-align:center;margin-top:1.5mm;">
        CAMPAGNE DES CARTES PROFESSIONNELLES D’ÉTAT
      </div>
    </div>

    <div class="content">
      <div class="kicker">Formulaire sécurisé · Sans compte requis · 2 minutes</div>

      <div class="title-fr">Scannez pour transmettre votre fiche &amp; votre photo 35×45&nbsp;mm</div>
      <div class="title-ar">{{ $arHeadline }}</div>

      <div class="qr-card">
        @if($qrDataUri)
          <img src="{{ $qrDataUri }}" alt="QR Code Formulaire Personnel">
        @endif
      </div>

      <div class="scan-cta">Ouvrez l’appareil photo de votre smartphone et scannez ce QR Code</div>

      <table class="steps">
        <tr>
          <td class="step-cell">
            <div class="step-num">1</div>
            <div class="step-t">Scannez le QR Code</div>
            <div class="step-d">Accès direct sur smartphone ou PC, sans mot de passe ni compte ERP.</div>
          </td>
          <td class="step-cell">
            <div class="step-num">2</div>
            <div class="step-t">Saisissez FR &amp; AR + Photo</div>
            <div class="step-d">Nom/Prénom (FR &amp; AR), C.I.N, N° SOM/DRPP, Cadre et recadrage auto 35×45.</div>
          </td>
          <td class="step-cell">
            <div class="step-num">3</div>
            <div class="step-t">Vérifiez en 360° &amp; Envoyez</div>
            <div class="step-d">Visualisez le Recto/Verso de votre carte et transmettez en AES-256.</div>
          </td>
        </tr>
      </table>

      <div class="url-box">{{ $publicFormUrl }}</div>

      <div class="sec-note">
        <strong style="color:#006233;">Sécurité &amp; Confidentialité (CNDP · Loi 09-08) :</strong>
        Session sécurisée temporaire de 10 minutes à usage unique. Toutes vos données et votre photo sont chiffrées en
        <strong>AES-256</strong> et strictement réservées à l’édition de votre Carte Professionnelle officielle ENCG Fès.
      </div>
    </div>

    <div class="footer">
      <table>
        <tr>
          <td style="color:#F4D37E;font-weight:bold;">ENCG Fès · Université Sidi Mohamed Ben Abdellah (USMBA)</td>
          <td style="text-align:right;">Route d’Immouzer, B.P. A81 · Fès · www.encg.usmba.ac.ma</td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>
