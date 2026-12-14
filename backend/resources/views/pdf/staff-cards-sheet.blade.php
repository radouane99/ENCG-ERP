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
  .cards-table td.card-slot { width: 85.6mm; vertical-align: top; padding: 0; }
  .face-page {
    width: 85.6mm; height: 53.6mm; overflow: hidden; position: relative;
    background: #FFFFFF; border: 0.35mm dashed #94A3B8; page-break-inside: avoid;
  }
  @endif

  .card-bg-svg { position: absolute; top: 0; left: 0; width: 85.6mm; height: 53.6mm; z-index: 0; }
  .card-layer { position: relative; z-index: 2; width: 85.6mm; height: 53.6mm; }

  /* ── RECTO ── */
  .recto-header { position: absolute; top: 1.5mm; left: 11.4mm; right: 2.6mm; height: 8.4mm; }
  .recto-header table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .recto-header td { vertical-align: middle; }
  .mesrsi-img { height: 7.4mm; width: auto; display: inline-block; vertical-align: middle; }
  .encg-img { height: 6.4mm; width: auto; display: inline-block; }
  .title-pro { font-size: 5.4px; font-weight: bold; color: #0B1F3F; text-transform: uppercase; letter-spacing: 0.05em; }
  .title-ar { font-size: 5.4px; font-weight: bold; color: #006233; }
  .title-num { font-size: 4.3px; font-weight: bold; color: #C1272D; font-family: DejaVu Sans Mono, monospace; }

  .pillar-photo {
    position: absolute; top: 13.5mm; left: 3.5mm; width: 14.2mm; height: 18.3mm;
    border: 0.36mm solid #DFA642; border-radius: 0.9mm; background: #FFFFFF; overflow: hidden;
  }
  .pillar-photo img { width: 14.2mm; height: 18.3mm; display: block; }
  .pillar-photo-fallback { width: 14.2mm; height: 18.3mm; border-collapse: collapse; }
  .pillar-photo-fallback td { text-align: center; vertical-align: middle; font-size: 10px; font-weight: bold; color: #0B1F3F; }

  .pillar-qr {
    position: absolute; top: 34.8mm; left: 5.8mm; width: 8.6mm; height: 8.6mm;
    background: #FFFFFF; border: 0.28mm solid #DFA642; border-radius: 0.7mm; padding: 0.4mm;
  }
  .pillar-qr img { width: 8.6mm; height: 8.6mm; display: block; }
  .pillar-som {
    position: absolute; top: 45.2mm; left: 2.4mm; width: 16.8mm; text-align: center;
    color: #F4D37E; font-size: 3.6px; font-weight: bold; font-family: DejaVu Sans Mono, monospace;
  }

  .identity-panel { position: absolute; top: 12.6mm; left: 21.4mm; width: 61.4mm; }
  .name-row { width: 61.4mm; border-collapse: collapse; border-bottom: 0.2mm solid #DCE5F0; margin-bottom: 1.0mm; }
  .name-row td { padding-bottom: 0.6mm; vertical-align: baseline; }
  .lbl-k { font-size: 4.0px; text-transform: uppercase; color: #64748B; font-weight: bold; display: block; }
  .val-name { font-size: 6.5px; font-weight: bold; color: #0A1E3D; }
  .val-name-ar { font-size: 6.0px; font-weight: bold; color: #0B1F3F; text-align: right; }

  .cadre-pill {
    display: inline-block; padding: 0.5mm 1.8mm; border: 0.26mm solid #006233; background: #F0F9F4;
    color: #006233; border-radius: 1.2mm; font-size: 4.9px; font-weight: bold;
  }
  .ids-table { width: 61.4mm; border-collapse: separate; border-spacing: 1.4mm 0; margin: 1.0mm -1.4mm; table-layout: fixed; }
  .id-box { background: #F8FAFC; border: 0.24mm solid #CBD5E1; border-radius: 0.9mm; padding: 0.65mm 1.2mm; }
  .id-inner { width: 100%; border-collapse: collapse; }
  .id-k { font-size: 4.2px; color: #64748B; font-weight: bold; }
  .id-v { font-size: 5.5px; font-weight: bold; font-family: DejaVu Sans Mono, monospace; text-align: right; }

  .svc-txt { font-size: 4.5px; color: #0A1E3D; line-height: 1.38; margin-top: 0.6mm; }

  .recto-footer {
    position: absolute; top: 41.2mm; left: 21.4mm; width: 61.4mm;
    border-top: 0.2mm solid #DCE5F0; padding-top: 0.7mm;
  }
  .recto-footer table { width: 61.4mm; border-collapse: collapse; table-layout: fixed; }
  .recto-footer td { vertical-align: middle; }
  .dir-stamp-img { height: 6.8mm; width: auto; vertical-align: middle; margin-right: 1mm; }
  .dir-seal-circle {
    display: inline-block; width: 6.6mm; height: 5.0mm; border-radius: 3.3mm;
    border: 0.26mm dashed #133A72; background: #EEF3FA; text-align: center;
    font-size: 3.0px; font-weight: bold; color: #133A72; padding-top: 1.6mm; margin-right: 1mm;
  }
  .dir-meta { display: inline-block; text-align: center; vertical-align: middle; line-height: 1.22; }
  .dir-sig-img { height: 3.0mm; width: auto; display: block; margin: 0.2mm auto; }

  /* ── VERSO ── */
  .verso-body {
    position: absolute; top: 6.0mm; left: 10.0mm; width: 65.6mm; text-align: center;
  }
  .verso-notice-ar { font-size: 5.8px; font-weight: bold; color: #0B1F3F; line-height: 1.5; margin-top: 2.2mm; }
  .verso-divider { width: 24mm; height: 0.25mm; background: #C88A1B; margin: 2.0mm auto; }
  .verso-notice-fr { font-size: 5.1px; font-weight: bold; color: #334155; line-height: 1.45; }
  .verso-meta { font-size: 4.8px; font-weight: bold; color: #133A72; font-family: DejaVu Sans Mono, monospace; margin-top: 2.2mm; }
  .verso-bottom {
    position: absolute; top: 48.0mm; left: 13.5mm; right: 3.2mm;
    font-size: 4.7px; color: #FFFFFF;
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
              <td style="width:18mm;">@if($mesrsiDataUri)<img src="{{ $mesrsiDataUri }}" class="mesrsi-img" alt="MESRSI">@endif</td>
              <td style="width:37mm;">
                <div class="title-pro">Carte Professionnelle</div>
                <div class="title-ar">{{ $arTitle }}</div>
                <div class="title-num">{{ $item['card_number'] }}</div>
              </td>
              <td style="text-align:right;">@if($encgDataUri)<img src="{{ $encgDataUri }}" class="encg-img" alt="ENCG">@endif</td>
            </tr>
          </table>
        </div>

        <div class="pillar-photo">
          @if($item['photo_data_uri'])
            <img src="{{ $item['photo_data_uri'] }}" alt="Photo">
          @else
            <table class="pillar-photo-fallback"><tr><td>{{ $item['initials'] }}</td></tr></table>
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

          <table style="width:61.4mm;border-collapse:collapse;">
            <tr>
              <td><span class="lbl-k">Cadre / Grade ({{ $arCadreLabel }})</span><span class="cadre-pill">{{ $item['cadre'] }}</span></td>
              @if($item['cadre_ar_pdf'])
              <td style="text-align:right;vertical-align:bottom;font-size:4.9px;font-weight:bold;color:#006233;">{{ $item['cadre_ar_pdf'] }}</td>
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
              <td style="width:48%;font-size:4.2px;color:#475569;line-height:1.3;">
                <strong style="color:#0B1F3F;">MESRSI · Royaume du Maroc</strong><br>
                Validité : <strong style="color:#0A1E3D;">{{ $item['valid_until'] }}</strong>
              </td>
              <td style="width:52%;text-align:right;">
                @if($stampDataUri)
                  <img src="{{ $stampDataUri }}" class="dir-stamp-img" alt="">
                @else
                  <span class="dir-seal-circle">ENCG</span>
                @endif
                <div class="dir-meta">
                  <span style="font-style:italic;font-weight:bold;color:#133A72;font-size:4.3px;display:block;">{{ $directorTitle }}</span>
                  @if($signatureDataUri)<img src="{{ $signatureDataUri }}" class="dir-sig-img" alt="">@endif
                  <span style="font-weight:bold;color:#0A1E3D;font-size:4.5px;text-transform:uppercase;display:block;">{{ $directorName }}</span>
                </div>
              </td>
            </tr>
          </table>
        </div>
      </div>
      @php
      return ob_get_clean();
  };

  $renderVerso = function ($item) use ($versoBgSvg, $mesrsiDataUri, $encgDataUri, $arNoticeLine1, $arNoticeLine2) {
      ob_start();
      @endphp
      <img class="card-bg-svg" src="{{ $versoBgSvg }}" alt="">
      <div class="card-layer">
        <div class="verso-body">
          <div>
            @if($mesrsiDataUri)<img src="{{ $mesrsiDataUri }}" style="height:6.6mm;width:auto;margin-right:3mm;vertical-align:middle;" alt="">@endif
            @if($encgDataUri)<img src="{{ $encgDataUri }}" style="height:6.0mm;width:auto;vertical-align:middle;" alt="">@endif
          </div>
          <div class="verso-notice-ar">{{ $arNoticeLine1 }}<br>{{ $arNoticeLine2 }}</div>
          <div class="verso-divider"></div>
          <div class="verso-notice-fr">
            Les autorités civiles et les agents de la force publique sont priés de prêter aide et assistance au titulaire de la présente carte dans l’exercice de ses fonctions.
          </div>
          <div class="verso-meta">N° {{ $item['card_number'] }} · SOM {{ $item['som_number'] }} · CIN {{ $item['cin'] }}</div>
        </div>
        <div class="verso-bottom">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="color:#DFA642;font-weight:bold;">ENCG Fès · USMBA</td>
              <td style="text-align:right;color:#E2E8F0;">Carte strictement personnelle · www.encg.usmba.ac.ma</td>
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
        <td class="card-slot"><div class="face-page">{!! $renderRecto($item) !!}</div></td>
        <td class="card-slot"><div class="face-page">{!! $renderVerso($item) !!}</div></td>
      </tr>
    @endforeach
  </table>
@endif

</body>
</html>
