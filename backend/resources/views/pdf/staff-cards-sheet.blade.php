<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Cartes Professionnelles — MESRSI / ENCG Fès (USMBA)</title>
<style>
  @if($layout === 'cr80_duplex')
  @page { margin: 0; padding: 0; }
  html, body {
    margin: 0; padding: 0;
    font-family: DejaVu Sans, sans-serif; color: #0A1E3D; background: #FFFFFF;
  }
  .face-page {
    width: 85.6mm; height: 53.6mm; overflow: hidden; position: relative; background: #FFFFFF;
  }
  .face-break { page-break-after: always; }
  @else
  @page { size: A4 landscape; margin: 8mm; }
  html, body {
    margin: 0; padding: 0;
    font-family: DejaVu Sans, sans-serif; color: #0A1E3D; background: #FFFFFF;
  }
  .sheet-header {
    font-size: 8.5px; color: #4B596E; border-bottom: 1.5px solid #0B1F3F;
    padding-bottom: 2.5mm; margin-bottom: 4.5mm;
  }
  .cards-table { width: 100%; border-collapse: separate; border-spacing: 6mm 5mm; }
  .cards-table td.card-slot { width: 85.6mm; vertical-align: top; padding: 0; position: relative; }
  .crop-box { position: relative; width: 85.6mm; height: 53.6mm; }
  .crop-tl, .crop-tr, .crop-bl, .crop-br { position: absolute; width: 2.5mm; height: 2.5mm; pointer-events: none; z-index: 10; }
  .crop-tl { top: -1.4mm; left: -1.4mm; border-top: 0.25mm solid #0B1F3F; border-left: 0.25mm solid #0B1F3F; }
  .crop-tr { top: -1.4mm; right: -1.4mm; border-top: 0.25mm solid #0B1F3F; border-right: 0.25mm solid #0B1F3F; }
  .crop-bl { bottom: -1.4mm; left: -1.4mm; border-bottom: 0.25mm solid #0B1F3F; border-left: 0.25mm solid #0B1F3F; }
  .crop-br { bottom: -1.4mm; right: -1.4mm; border-bottom: 0.25mm solid #0B1F3F; border-right: 0.25mm solid #0B1F3F; }
  .face-page {
    width: 85.6mm; height: 53.6mm; overflow: hidden; position: relative;
    background: #FFFFFF; border: 0.3mm dashed #94A3B8; page-break-inside: avoid;
  }
  @endif

  .card-bg-svg { position: absolute; top: 0; left: 0; width: 85.6mm; height: 53.6mm; z-index: 0; }
  .card-layer { position: relative; z-index: 2; width: 85.6mm; height: 53.6mm; }

  /* ── RECTO ── */
  .recto-header { position: absolute; top: 1.2mm; left: 12.0mm; right: 2.6mm; height: 8.4mm; }
  .recto-header table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .recto-header td { vertical-align: middle; }
  .mesrsi-img { height: 8.4mm; width: auto; display: inline-block; vertical-align: middle; }
  .encg-img { height: 6.2mm; width: auto; display: inline-block; }

  .recto-ribbon { position: absolute; top: 9.9mm; left: 0; right: 0; height: 3.6mm; }
  .recto-ribbon table { width: 85.6mm; height: 3.6mm; border-collapse: collapse; table-layout: fixed; color: #FFFFFF; }
  .recto-ribbon td { vertical-align: middle; padding: 0 2.8mm; }

  .pillar-photo {
    position: absolute; top: 16.0mm; left: 3.5mm; width: 14.2mm; height: 18.3mm;
    border: 0.36mm solid #DFA642; border-radius: 0.9mm; background: #FFFFFF; overflow: hidden;
  }
  .pillar-photo img { width: 14.2mm; height: 18.3mm; display: block; }
  .pillar-photo-fallback { width: 14.2mm; height: 18.3mm; border-collapse: collapse; }
  .pillar-photo-fallback td { height: 18.3mm; text-align: center; vertical-align: middle; font-size: 10.5px; font-weight: bold; color: #0B1F3F; line-height: 1.2; }
  .pillar-photo-sub { display: block; font-size: 3.6px; font-weight: bold; color: #64748B; letter-spacing: 0.06em; margin-top: 0.4mm; }

  .pillar-qr {
    position: absolute; top: 36.6mm; left: 5.9mm; width: 8.4mm; height: 8.4mm;
    background: #FFFFFF; border: 0.28mm solid #DFA642; border-radius: 0.7mm; padding: 0.4mm;
  }
  .pillar-qr img { width: 8.4mm; height: 8.4mm; display: block; }
  .pillar-som {
    position: absolute; top: 46.8mm; left: 2.4mm; width: 16.8mm; text-align: center;
    color: #F4D37E; font-size: 3.4px; font-weight: bold; font-family: DejaVu Sans Mono, monospace;
  }

  .identity-panel { position: absolute; top: 14.8mm; left: 21.8mm; width: 60.2mm; }
  .name-row { width: 60.2mm; border-collapse: collapse; border-bottom: 0.22mm solid #DCE5F0; margin-bottom: 0.45mm; }
  .name-row td { padding-bottom: 0.45mm; vertical-align: bottom; }
  .lbl-k { font-size: 3.6px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B; font-weight: bold; display: block; margin-bottom: 0.3mm; }
  .val-name { font-size: 6.8px; font-weight: bold; color: #0A1E3D; letter-spacing: 0.03em; line-height: 1.15; }
  .val-name-ar { font-size: 6.3px; font-weight: bold; color: #0B1F3F; text-align: right; line-height: 1.15; }

  .cadre-pill {
    display: inline-block; padding: 0.5mm 1.7mm; border: 0.26mm solid #006233; background: #F0F9F4;
    color: #006233; border-radius: 1.2mm; font-size: 4.8px; font-weight: bold; letter-spacing: 0.01em;
  }
  .cadre-pill-ar {
    display: inline-block; padding: 0.45mm 1.5mm; border: 0.24mm solid #006233; background: #F0F9F4;
    color: #006233; border-radius: 1.2mm; font-size: 4.8px; font-weight: bold;
  }
  .ids-table { width: 60.2mm; border-collapse: separate; border-spacing: 1.3mm 0; margin: 0.45mm -1.3mm; table-layout: fixed; }
  .id-box { background: #F8FAFC; border: 0.24mm solid #CBD5E1; border-radius: 0.9mm; padding: 0.5mm 1.2mm; }
  .id-inner { width: 100%; border-collapse: collapse; }
  .id-k { font-size: 3.7px; color: #64748B; font-weight: bold; letter-spacing: 0.06em; }
  .id-v { font-size: 5.5px; font-weight: bold; font-family: DejaVu Sans Mono, monospace; text-align: right; letter-spacing: 0.04em; }

  .svc-txt { font-size: 4.3px; color: #0A1E3D; line-height: 1.26; margin-top: 0.15mm; }

  .recto-footer {
    position: absolute; top: 41.5mm; left: 21.8mm; width: 59.6mm;
    border-top: 0.2mm solid #DCE5F0; padding-top: 0.45mm;
  }
  .recto-footer table { width: 59.6mm; border-collapse: collapse; table-layout: fixed; }
  .recto-footer td { vertical-align: middle; }
  .dir-stamp-img { height: 5.6mm; width: 5.6mm; vertical-align: middle; margin-right: 0.8mm; }
  .dir-seal-circle {
    display: inline-block; width: 6.2mm; height: 4.6mm; border-radius: 3.1mm;
    border: 0.26mm dashed #133A72; background: #EEF3FA; text-align: center;
    font-size: 2.9px; font-weight: bold; color: #133A72; padding-top: 1.6mm; margin-right: 1mm;
  }
  .dir-meta { display: inline-block; text-align: center; vertical-align: middle; line-height: 1.1; }
  .dir-sig-img { height: 2.1mm; width: auto; display: block; margin: 0.15mm auto; }

  /* ── VERSO ── */
  .verso-body {
    position: absolute; top: 3.8mm; left: 7.5mm; width: 70.6mm; text-align: center;
  }
  .verso-notice-ar { font-size: 5.4px; font-weight: bold; color: #0B1F3F; line-height: 1.42; margin-top: 1.2mm; }
  .verso-notice-fr { font-size: 4.5px; font-weight: bold; color: #1E293B; line-height: 1.36; margin-top: 1.0mm; }
  .cndp-box {
    margin: 1.2mm auto 0; width: 66.0mm; border: 0.26mm solid #006233;
    background: #F4FAF6; border-radius: 1.2mm; padding: 0.95mm 1.7mm; text-align: left;
  }
  .cndp-txt { font-size: 3.8px; color: #334155; line-height: 1.32; margin-top: 0.35mm; }
  .cndp-txt-ar { font-size: 4.1px; color: #006233; font-weight: bold; text-align: right; line-height: 1.35; margin-top: 0.35mm; }
  .verso-meta-row { margin-top: 1.0mm; text-align: center; }
  .verso-meta { font-size: 4.1px; font-weight: bold; color: #133A72; font-family: DejaVu Sans Mono, monospace; display: block; }
  .verso-barcode { height: 3.4mm; width: auto; display: inline-block; margin-top: 0.5mm; }
  .verso-lost { font-size: 3.3px; color: #64748B; margin-top: 0.35mm; display: block; }
  .verso-bottom {
    position: absolute; top: 49.0mm; left: 13.0mm; right: 3.2mm;
    font-size: 4.5px; color: #FFFFFF;
  }
</style>
</head>
<body>

@php
  $renderRecto = function ($item) use ($rectoBgSvg, $mesrsiDataUri, $encgDataUri, $arTitle, $arCadreLabel, $stampDataUri, $signatureDataUri, $directorTitle, $directorName) {
      ob_start();
      @endphp
      <img class="card-bg-svg" src="{{ $rectoBgSvg }}" alt="">
      <div class="card-layer">
        <div class="recto-header">
          <table>
            <tr>
              <td style="width:11.4mm;">@if($mesrsiDataUri)<img src="{{ $mesrsiDataUri }}" class="mesrsi-img" alt="MESRSI">@endif</td>
              <td style="width:41mm;padding-left:1.3mm;">
                <div style="font-size:3.2px;font-weight:bold;color:#9A6E1B;text-transform:uppercase;letter-spacing:0.04em;white-space:nowrap;">Royaume du Maroc · MESRSI</div>
                <div style="font-size:3.4px;font-weight:bold;color:#0B1F3F;line-height:1.18;">Ministère de l’Enseignement Supérieur,<br>de la Recherche Scientifique et de l’Innovation</div>
              </td>
              <td style="text-align:right;">@if($encgDataUri)<img src="{{ $encgDataUri }}" class="encg-img" alt="ENCG">@endif</td>
            </tr>
          </table>
        </div>

        <div class="recto-ribbon">
          <table>
            <tr>
              <td style="width:40%;font-size:5.2px;font-weight:bold;text-transform:uppercase;letter-spacing:0.12em;">Carte Professionnelle</td>
              <td style="width:32%;font-size:4.8px;font-weight:bold;color:#F4D37E;font-family:DejaVu Sans Mono,monospace;text-align:center;">{{ $item['card_number'] }}</td>
              <td style="width:28%;font-size:5.6px;font-weight:bold;text-align:right;">{{ $arTitle }}</td>
            </tr>
          </table>
        </div>

        <div class="pillar-photo">
          @if($item['photo_data_uri'])
            <img src="{{ $item['photo_data_uri'] }}" alt="Photo">
          @else
            <table class="pillar-photo-fallback"><tr><td>{{ $item['initials'] }}<span class="pillar-photo-sub">35 × 45</span></td></tr></table>
          @endif
        </div>

        <div class="pillar-qr">
          @if($item['qr_data_uri'])
            <img src="{{ $item['qr_data_uri'] }}" alt="QR">
          @endif
        </div>
        <div class="pillar-som">SOM · {{ $item['som_number'] }}</div>

        <div class="identity-panel">
          <table class="name-row">
            <tr>
              <td style="width:62%;">
                <span class="lbl-k">Nom &amp; Prénom</span>
                <span class="val-name">{{ $item['full_name'] }}</span>
              </td>
              <td style="width:38%;" class="val-name-ar">{{ $item['full_name_ar_pdf'] }}</td>
            </tr>
          </table>

          <table style="width:60.2mm;border-collapse:collapse;">
            <tr>
              <td><span class="lbl-k">Cadre / Grade ({{ $arCadreLabel }})</span><span class="cadre-pill">{{ $item['cadre'] }}</span></td>
              @if($item['cadre_ar_pdf'])
              <td style="text-align:right;vertical-align:bottom;"><span class="cadre-pill-ar">{{ $item['cadre_ar_pdf'] }}</span></td>
              @endif
            </tr>
          </table>

          <table class="ids-table">
            <tr>
              <td style="width:50%;">
                <div class="id-box"><table class="id-inner"><tr><td class="id-k">C.I.N</td><td class="id-v">{{ $item['cin'] }}</td></tr></table></div>
              </td>
              <td style="width:50%;">
                <div class="id-box"><table class="id-inner"><tr><td class="id-k">SOM / DRPP</td><td class="id-v" style="color:#C1272D;">{{ $item['som_number'] }}</td></tr></table></div>
              </td>
            </tr>
          </table>

          <div class="svc-txt">
            <div><span style="color:#64748B;">Service : </span><strong>{{ $item['service'] }}</strong></div>
            <div><span style="color:#64748B;">Affectation : </span><strong style="color:#133A72;">{{ $item['workplace'] }}</strong></div>
          </div>
        </div>

        <div class="recto-footer">
          <table>
            <tr>
              <td style="width:48%;font-size:4.0px;color:#475569;line-height:1.3;">
                <strong style="color:#0B1F3F;">Validité : {{ $item['valid_until'] }}</strong><br>
                <span style="color:#006233;font-weight:bold;">Loi 09-08 · CNDP · Loi 53-05</span>
              </td>
              <td style="width:52%;text-align:right;">
                @if($stampDataUri)
                  <img src="{{ $stampDataUri }}" class="dir-stamp-img" alt="">
                @else
                  <span class="dir-seal-circle">ENCG</span>
                @endif
                <div class="dir-meta">
                  <span style="font-family:DejaVu Serif,serif;font-style:italic;font-weight:bold;color:#133A72;font-size:4.5px;display:block;">{{ $directorTitle }}</span>
                  @if($signatureDataUri)<img src="{{ $signatureDataUri }}" class="dir-sig-img" alt="">@endif
                  <span style="font-weight:bold;color:#0A1E3D;font-size:4.4px;text-transform:uppercase;letter-spacing:0.03em;display:block;">{{ $directorName }}</span>
                </div>
              </td>
            </tr>
          </table>
        </div>
      </div>
      @php
      return ob_get_clean();
  };

  $renderVerso = function ($item) use ($versoBgSvg, $mesrsiDataUri, $encgDataUri, $arNoticeLine1, $arNoticeLine2, $arCndpLabel, $arCndpBody) {
      ob_start();
      @endphp
      <img class="card-bg-svg" src="{{ $versoBgSvg }}" alt="">
      <div class="card-layer">
        <div class="verso-body">
          <div>
            @if($mesrsiDataUri)<img src="{{ $mesrsiDataUri }}" style="height:6.8mm;width:auto;margin-right:3mm;vertical-align:middle;" alt="">@endif
            @if($encgDataUri)<img src="{{ $encgDataUri }}" style="height:5.6mm;width:auto;vertical-align:middle;" alt="">@endif
          </div>
          <div class="verso-notice-ar">{{ $arNoticeLine1 }}<br>{{ $arNoticeLine2 }}</div>
          <div class="verso-notice-fr">
            Les autorités civiles et les agents de la force publique sont priés de prêter aide et assistance au titulaire de la présente carte dans l’exercice de ses fonctions.
          </div>

          <div class="cndp-box">
            <table style="width:100%;border-collapse:collapse;">
              <tr>
                <td style="font-size:4.0px;font-weight:bold;color:#006233;text-transform:uppercase;">Protection des Données · Loi 09-08 (CNDP)</td>
                <td style="font-size:4.0px;font-weight:bold;color:#006233;text-align:right;">{{ $arCndpLabel }}</td>
              </tr>
            </table>
            <div class="cndp-txt">
              Conformément à la Loi 09-08, les données personnelles figurant sur ce titre sont strictement réservées à l’identification professionnelle et ne peuvent être utilisées à d’autres fins sans autorisation.
            </div>
            <div class="cndp-txt-ar">{{ $arCndpBody }}</div>
          </div>

          <div class="verso-meta-row">
            <span class="verso-meta">N° {{ $item['card_number'] }} · SOM {{ $item['som_number'] }} · CIN {{ $item['cin'] }}</span>
            @if(! empty($item['barcode_data_uri']))
              <img src="{{ $item['barcode_data_uri'] }}" class="verso-barcode" alt="Code-barres SOM">
            @endif
            <span class="verso-lost">En cas de perte, prière de restituer à l’ENCG Fès — Route d’Immouzer, B.P. A81</span>
          </div>
        </div>
        <div class="verso-bottom">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="color:#DFA642;font-weight:bold;">ENCG Fès · USMBA</td>
              <td style="text-align:right;color:#E2E8F0;">Loi 09-08 (CNDP) · www.encg.usmba.ac.ma</td>
            </tr>
          </table>
        </div>
      </div>
      @php
      return ob_get_clean();
  };
@endphp

@if($layout === 'cr80_duplex')
  @foreach($faces as $face)
    <div class="face-page {{ ! $loop->last ? 'face-break' : '' }}">
      {!! $face['side'] === 'recto' ? $renderRecto($face['card']) : $renderVerso($face['card']) !!}
    </div>
  @endforeach
@else
  <div class="sheet-header">
    <strong style="color:#0B1F3F;">ENCG Fès · USMBA — Planche A4 Paysage Cartes Professionnelles (ISO CR80 : 85,6 × 54 mm)</strong>
    &nbsp;·&nbsp; Lot : {{ count($cards) }} agent(s) · Généré le {{ now()->format('d/m/Y H:i') }}
  </div>
  <table class="cards-table">
    @foreach($cards as $item)
      <tr>
        <td class="card-slot"><div class="crop-box"><span class="crop-tl"></span><span class="crop-tr"></span><span class="crop-bl"></span><span class="crop-br"></span><div class="face-page">{!! $renderRecto($item) !!}</div></div></td>
        <td class="card-slot"><div class="crop-box"><span class="crop-tl"></span><span class="crop-tr"></span><span class="crop-bl"></span><span class="crop-br"></span><div class="face-page">{!! $renderVerso($item) !!}</div></div></td>
      </tr>
    @endforeach
  </table>
@endif

</body>
</html>
