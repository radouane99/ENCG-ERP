<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Avis Officiel — Campagne des Cartes Professionnelles ENCG Fès</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  html, body {
    margin: 0; padding: 0; font-family: DejaVu Sans, sans-serif; color: #0A1E3D; background: #FFFFFF;
  }
  .page-frame {
    padding: 8mm;
  }
  .poster {
    width: 193.2mm; height: 277mm; margin: 0 auto;
    border: 0.85mm solid #0B1F3F; border-radius: 3.5mm; overflow: hidden;
    position: relative; background: #FFFFFF;
  }
  .frieze-img { width: 100%; height: 3.8mm; display: block; }
  .gold-line { height: 0.8mm; background: #DFA642; width: 100%; }

  .logos-bar {
    background: #FFFFFF; padding: 5mm 8mm 4.5mm; border-bottom: 0.35mm solid #DCE5F0;
  }
  .logos-bar table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .logos-bar td { vertical-align: middle; }

  .top-band {
    background: #0B1F3F; color: #FFFFFF; padding: 5mm 9mm 4.8mm;
    border-bottom: 1.2mm solid #DFA642; text-align: center;
  }
  .band-kicker {
    font-size: 8.5px; font-weight: bold; color: #F4D37E;
    text-transform: uppercase; letter-spacing: 0.16em;
  }
  .band-title {
    font-family: DejaVu Serif, serif; font-size: 18.5px; font-weight: bold;
    color: #FFFFFF; margin-top: 2mm; letter-spacing: 0.03em;
  }
  .band-ar {
    font-size: 12.5px; font-weight: bold; color: #E2E8F0; margin-top: 1.8mm;
  }

  .content { padding: 5mm 10mm 3mm; text-align: center; }

  .kicker-pill {
    display: inline-block; background: #F0F9F4; border: 0.35mm solid #006233; color: #006233;
    border-radius: 3mm; padding: 1.2mm 5mm; font-size: 8.6px; font-weight: bold;
    text-transform: uppercase; letter-spacing: 0.09em;
  }
  .headline-fr {
    font-family: DejaVu Serif, serif; font-size: 16.5px; font-weight: bold;
    color: #0B1F3F; margin: 3.2mm 0 1.2mm; line-height: 1.22;
  }
  .headline-ar {
    font-size: 13px; font-weight: bold; color: #133A72; margin: 0 0 3.5mm;
  }

  .qr-outer {
    display: inline-block; padding: 1.4mm; border: 0.45mm solid #133A72;
    border-radius: 4.5mm; background: #FFFDF7; margin: 0 auto 2.8mm;
  }
  .qr-inner {
    padding: 3.5mm; border: 0.85mm solid #DFA642; border-radius: 3.5mm; background: #FFFFFF;
  }
  .qr-inner img { width: 50mm; height: 50mm; display: block; }

  .scan-cta {
    font-size: 10px; font-weight: bold; color: #006233; letter-spacing: 0.02em; margin-bottom: 3.5mm;
  }

  .steps { width: 100%; border-collapse: separate; border-spacing: 3mm 0; margin: 0 0 3.2mm; table-layout: fixed; }
  .step-cell {
    background: #F8FAFC; border: 0.35mm solid #CBD5E1; border-top: 0.9mm solid #133A72;
    border-radius: 2.5mm; padding: 2.6mm 2.8mm 2.8mm; text-align: center; vertical-align: top;
  }
  .step-badge {
    width: 7.4mm; height: 5.4mm; margin: 0 auto 1.8mm; padding-top: 2mm;
    background: #0B1F3F; color: #F4D37E; border: 0.45mm solid #DFA642;
    border-radius: 4mm; font-size: 9.5px; font-weight: bold; text-align: center; line-height: 1;
  }
  .step-t { font-size: 9px; font-weight: bold; color: #0B1F3F; margin-bottom: 1mm; }
  .step-d { font-size: 7.6px; color: #475569; line-height: 1.35; }

  .url-box {
    background: #F4F7FB; border: 0.3mm dashed #94A3B8; border-radius: 2mm;
    padding: 2mm 4mm; font-family: DejaVu Sans Mono, monospace; font-size: 8px; color: #133A72;
    word-break: break-all; margin: 0 0 3mm;
  }

  .sec-note {
    background: #F0F9F4; border: 0.35mm solid #006233; border-left: 1.4mm solid #006233;
    border-radius: 2mm; padding: 2.4mm 4mm; font-size: 7.8px; color: #1E293B;
    line-height: 1.4; text-align: left;
  }

  .signature-section {
    margin: 4mm 10mm 0; border-top: 0.35mm solid #DCE5F0; padding-top: 3.5mm;
  }
  .signature-section table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .signature-section td { vertical-align: middle; }
  .visa-stamp { height: 20mm; width: 20mm; vertical-align: middle; }
  .visa-sig { height: 9.5mm; width: auto; display: block; margin: 0.8mm auto; }

  .footer-wrap {
    position: absolute; bottom: 0; left: 0; right: 0;
  }
  .footer-bar {
    background: #0B1F3F; color: #E2E8F0; padding: 3.2mm 8mm; font-size: 8.2px;
  }
  .footer-bar table { width: 100%; border-collapse: collapse; }
</style>
</head>
<body>
  <div class="page-frame">
  <div class="poster">
    @if(! empty($posterFriezeSvg))
      <img src="{{ $posterFriezeSvg }}" class="frieze-img" alt="">
      <div class="gold-line"></div>
    @endif

    <div class="logos-bar">
      <table>
        <tr>
          <td style="width:23%;">
            @if($mesrsiDataUri)<img src="{{ $mesrsiDataUri }}" style="height:19mm;width:auto;" alt="MESRSI">@endif
          </td>
          <td style="width:50%;text-align:center;">
            <div style="font-size:8.5px;font-weight:bold;color:#9A6E1B;text-transform:uppercase;letter-spacing:0.1em;">
              Royaume du Maroc · MESRSI
            </div>
            <div style="font-family:DejaVu Serif,serif;font-size:10.5px;font-weight:bold;color:#0B1F3F;margin-top:1mm;line-height:1.3;">
              Ministère de l’Enseignement Supérieur,<br>de la Recherche Scientifique et de l’Innovation
            </div>
          </td>
          <td style="width:27%;text-align:right;">
            @if($encgDataUri)<img src="{{ $encgDataUri }}" style="height:15mm;width:auto;" alt="ENCG Fès">@endif
          </td>
        </tr>
      </table>
    </div>

    <div class="top-band">
      <div class="band-kicker">Avis Officiel · Personnel Administratif, Technique &amp; Enseignant</div>
      <div class="band-title">CAMPAGNE DES CARTES PROFESSIONNELLES D’ÉTAT</div>
      <div class="band-ar">{{ $arBannerSub }}</div>
    </div>

    <div class="content">
      <div class="kicker-pill">Formulaire sécurisé · Sans compte requis · Session 10 min AES-256</div>

      <div class="headline-fr">Scannez pour transmettre votre fiche &amp; votre photo 35×45&nbsp;mm</div>
      <div class="headline-ar">{{ $arHeadline }}</div>

      <div class="qr-outer">
        <div class="qr-inner">
          @if($qrDataUri)
            <img src="{{ $qrDataUri }}" alt="QR Code Formulaire Personnel">
          @endif
        </div>
      </div>

      <div class="scan-cta">Ouvrez l’appareil photo de votre smartphone et scannez ce QR Code</div>

      <table class="steps">
        <tr>
          <td class="step-cell">
            <div class="step-badge">1</div>
            <div class="step-t">Scannez le QR Code</div>
            <div class="step-d">Accès direct sur smartphone ou PC, sans mot de passe ni compte ERP.</div>
          </td>
          <td class="step-cell">
            <div class="step-badge">2</div>
            <div class="step-t">Saisissez FR &amp; AR + Photo</div>
            <div class="step-d">Nom/Prénom (FR &amp; AR), C.I.N, N° SOM/DRPP, Cadre et recadrage auto 35×45.</div>
          </td>
          <td class="step-cell">
            <div class="step-badge">3</div>
            <div class="step-t">Vérifiez en 360° &amp; Envoyez</div>
            <div class="step-d">Visualisez le Recto/Verso de votre carte et transmettez en AES-256.</div>
          </td>
        </tr>
      </table>

      <div class="url-box">{{ $publicFormUrl }}</div>

      <div class="sec-note">
        <strong style="color:#006233;">Sécurité &amp; Confidentialité (CNDP · Loi 09-08)&nbsp;:&nbsp;</strong>Session sécurisée temporaire de 10 minutes à usage unique avec contrôle anti-doublon (C.I.N / SOM). Vos données et votre photo sont chiffrées en&nbsp;<strong>AES-256</strong>&nbsp;et strictement réservées à l’édition de votre Carte Professionnelle officielle ENCG Fès.
      </div>
    </div>

    <div class="signature-section">
      <table>
        <tr>
          <td style="width:44%;font-size:8.5px;color:#475569;line-height:1.5;">
            <strong style="color:#0B1F3F;font-size:9.2px;">Fès, le {{ $issuedDate }}</strong><br>
            Service des Ressources Humaines &amp; Administration<br>
            <span style="color:#006233;font-weight:bold;">Affichage Officiel — ENCG Fès (USMBA)</span>
          </td>
          <td style="width:20%;text-align:center;">
            @if($stampDataUri)
              <img src="{{ $stampDataUri }}" class="visa-stamp" alt="Cachet officiel ENCG Fès">
            @endif
          </td>
          <td style="width:36%;text-align:center;">
            <div style="font-family:DejaVu Serif,serif;font-style:italic;font-weight:bold;color:#133A72;font-size:10.5px;">
              {{ $directorTitle }}
            </div>
            @if($signatureDataUri)
              <img src="{{ $signatureDataUri }}" class="visa-sig" alt="Signature Direction">
            @endif
            <div style="font-weight:bold;color:#0A1E3D;font-size:9.5px;text-transform:uppercase;letter-spacing:0.05em;">
              {{ $directorName }}
            </div>
          </td>
        </tr>
      </table>
    </div>

    <div class="footer-wrap">
      <div class="gold-line"></div>
      <div class="footer-bar">
        <table>
          <tr>
            <td style="color:#F4D37E;font-weight:bold;">ENCG Fès · Université Sidi Mohamed Ben Abdellah (USMBA)</td>
            <td style="text-align:right;">Route d’Immouzer, B.P. A81 · Fès · www.encg.usmba.ac.ma</td>
          </tr>
        </table>
      </div>
      @if(! empty($posterFriezeSvg))
        <img src="{{ $posterFriezeSvg }}" class="frieze-img" alt="">
      @endif
    </div>
  </div>
  </div>
</body>
</html>
