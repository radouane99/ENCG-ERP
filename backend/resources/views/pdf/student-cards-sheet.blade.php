<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Cartes Étudiants Officielles PVC — ENCG Fès (USMBA)</title>
<style>
  @if($layout === 'cr80_duplex')
  @page { margin: 0; padding: 0; }
  html, body {
    margin: 0; padding: 0;
    font-family: DejaVu Sans, sans-serif; color: #0A1E3D; background: #F8F4EA;
  }
  .face-page {
    width: 85.6mm; height: 53.6mm; overflow: hidden; position: relative;
    background: #F8F4EA;
  }
  .face-break { page-break-after: always; }
  @else
  @page { size: A4 landscape; margin: 8mm; }
  html, body {
    margin: 0; padding: 0;
    font-family: DejaVu Sans, sans-serif; color: #0A1E3D; background: #ffffff;
  }
  .sheet-header {
    font-size: 8.5px; color: #4B596E; border-bottom: 1.5px solid #12386E;
    padding-bottom: 2.5mm; margin-bottom: 4.5mm;
  }
  .cards-table { width: 100%; border-collapse: separate; border-spacing: 6mm 5mm; }
  .cards-table td.card-slot { width: 85.6mm; vertical-align: top; padding: 0; }
  .face-page {
    width: 85.6mm; height: 53.6mm; overflow: hidden; position: relative;
    background: #F8F4EA; border: 0.35mm dashed #94A3B8; page-break-inside: avoid;
  }
  @endif

  /* Full-bleed Fassi Zellige SVG Art Canvas (matches Studio preview 1:1) */
  .card-bg-svg {
    position: absolute;
    top: 0; left: 0;
    width: 85.6mm; height: 53.6mm;
    z-index: 0;
  }
  .card-layer {
    position: relative;
    z-index: 2;
    width: 85.6mm;
    height: 53.6mm;
  }

  /* ── RECTO LAYOUT (aligned to SVG coordinates 856x540 -> 85.6x53.6mm) ── */
  .recto-header {
    position: absolute;
    top: 2.2mm; left: 0; right: 0; height: 8mm;
  }
  .recto-header table { width: 100%; height: 8mm; border-collapse: collapse; }
  .recto-header td { vertical-align: middle; }
  .logo-img { height: 5.8mm; width: auto; display: block; }
  .kicker-kingdom { font-size: 4.1px; font-weight: bold; color: #8A6216; text-transform: uppercase; letter-spacing: 0.03em; line-height: 1.2; }
  .school-name { font-size: 5.7px; font-weight: bold; color: #0D2A54; text-transform: uppercase; line-height: 1.2; }
  .year-badge {
    display: inline-block; background: #0B1F3F; color: #F4D37E;
    border: 0.35mm solid #DFA642; border-radius: 1.4mm;
    padding: 0.65mm 1.9mm; font-size: 5.5px; font-weight: bold;
  }

  .recto-title {
    position: absolute;
    top: 10.1mm; left: 0; right: 0; height: 3.6mm;
  }
  .recto-title table { width: 100%; height: 3.6mm; border-collapse: collapse; color: #ffffff; }
  .recto-title td { vertical-align: middle; padding: 0 2.6mm; }
  .title-fr { font-size: 6px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.12em; width: 38%; }
  .title-num { font-size: 5.4px; font-weight: bold; color: #F4D37E; font-family: DejaVu Sans Mono, monospace; text-align: center; width: 32%; }
  .title-ar { font-size: 6.4px; font-weight: bold; color: #ffffff; text-align: right; width: 30%; }

  /* Left Biometric Pillar Content (SVG pillar x=22..192 -> 2.2..19.2mm, y=155..513 -> 15.4..51.0mm) */
  .pillar-photo {
    position: absolute;
    top: 16.6mm; left: 3.5mm; width: 14.4mm; height: 19.6mm;
    border: 0.38mm solid #E6B856; border-radius: 0.9mm; background: #FDFBF6;
    overflow: hidden;
  }
  .pillar-photo img { width: 14.4mm; height: 19.6mm; object-fit: cover; display: block; }
  .pillar-photo-fallback { width: 14.4mm; height: 19.6mm; border-collapse: collapse; }
  .pillar-photo-fallback td { text-align: center; vertical-align: middle; }
  .initials-txt { font-size: 11px; font-weight: bold; color: #12386E; display: block; line-height: 1.1; }
  .photo-hint { font-size: 3.8px; font-weight: bold; color: #64748B; text-transform: uppercase; display: block; margin-top: 0.8mm; }

  .pillar-qr {
    position: absolute;
    top: 38.4mm; left: 5.1mm; width: 11.2mm; height: 11.2mm;
    background: #ffffff; border: 0.28mm solid #E6B856; border-radius: 0.8mm;
    padding: 0.5mm; box-sizing: border-box; text-align: center;
  }
  .pillar-qr img { width: 10.2mm; height: 10.2mm; display: block; margin: 0 auto; }
  .pillar-qr-label {
    position: absolute;
    top: 49.9mm; left: 2.2mm; width: 17mm; text-align: center;
    color: #F4D37E; font-size: 3.5px; font-weight: bold; letter-spacing: 0.1em;
    font-family: DejaVu Sans Mono, monospace;
  }

  /* Right Bilingual Identity Panel (x=21.2..83.2mm, y=15.4..51.2mm) */
  .identity-panel {
    position: absolute;
    top: 15.6mm; left: 21.4mm; right: 2.4mm; bottom: 2.2mm;
  }
  .name-table { width: 100%; border-collapse: collapse; border-bottom: 0.2mm solid #D8CEB9; margin-bottom: 1.1mm; }
  .name-table td { padding: 0.5mm 0 0.9mm; vertical-align: baseline; }
  .lbl-fr { color: #5A6A80; font-size: 4.8px; text-transform: uppercase; font-weight: bold; }
  .val-fr { color: #0A1E3D; font-size: 7px; font-weight: bold; }
  .val-ar { color: #12386E; font-size: 6.4px; font-weight: bold; text-align: right; }

  .ids-table { width: 100%; border-collapse: separate; border-spacing: 1.5mm 0; margin: 1.2mm -1.5mm 1.4mm; }
  .id-box {
    background: #F1ECE0; border: 0.25mm solid #D4C7AD; border-radius: 1mm;
    padding: 0.9mm 1.6mm;
  }
  .id-inner { width: 100%; border-collapse: collapse; }
  .id-k { color: #5A6A80; font-weight: bold; font-size: 4.6px; text-align: left; }
  .id-v { color: #0A1E3D; font-weight: bold; font-size: 6px; font-family: DejaVu Sans Mono, monospace; text-align: right; }

  .pills-table { width: 100%; border-collapse: collapse; margin-top: 1mm; }
  .filiere-pill {
    display: inline-block; padding: 0.65mm 2mm;
    border: 0.28mm solid #1E6B66; background: #EAF6F4; color: #145550;
    border-radius: 2.4mm; font-size: 5.1px; font-weight: bold;
  }
  .meta-pill {
    display: inline-block; padding: 0.65mm 2mm;
    border: 0.28mm solid #C88A1B; background: #FDF5E2; color: #85540E;
    border-radius: 2.4mm; font-size: 5.1px; font-weight: bold;
  }

  .recto-footer {
    position: absolute;
    left: 0; right: 0; bottom: 0.4mm;
    border-top: 0.2mm solid #D8CEB9;
    padding-top: 0.9mm;
  }
  .recto-footer table { width: 100%; border-collapse: collapse; }
  .recto-footer td { vertical-align: bottom; }
  .addr-txt { font-size: 4.5px; color: #4B596E; line-height: 1.32; }
  .addr-txt strong { color: #0D2A54; font-size: 5px; }
  .dir-seal-circle {
    display: inline-block; width: 7.4mm; height: 7.4mm;
    border-radius: 3.7mm; border: 0.28mm dashed #133A72; background: #EEF3FA;
    text-align: center; vertical-align: middle; margin-right: 1.4mm;
    font-size: 3.2px; font-weight: bold; color: #133A72; line-height: 1.25;
    padding-top: 2mm; box-sizing: border-box;
  }
  .dir-stamp-img { height: 7.6mm; width: auto; vertical-align: middle; margin-right: 1.2mm; }
  .dir-sig-img { height: 3.4mm; width: auto; display: block; margin: 0.3mm auto; }
  .dir-meta { display: inline-block; text-align: center; vertical-align: middle; line-height: 1.22; }
  .dir-title { font-style: italic; font-weight: bold; color: #12386E; font-size: 4.7px; display: block; }
  .dir-sub { font-style: italic; color: #4B596E; font-size: 4.3px; display: block; }
  .dir-name { font-weight: bold; color: #0A1E3D; font-size: 4.8px; text-transform: uppercase; display: block; }

  /* ── VERSO LAYOUT (aligned to SVG coordinates 856x540 -> 85.6x53.6mm) ── */
  .verso-header {
    position: absolute;
    top: 2.2mm; left: 0; right: 0; height: 4.8mm;
  }
  .verso-header table { width: 100%; height: 4.8mm; border-collapse: collapse; color: #ffffff; }
  .verso-header td { vertical-align: middle; padding: 0 2.8mm; }
  .verso-h-title { font-size: 5.9px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.1em; }
  .verso-h-cne { font-size: 5.5px; font-weight: bold; color: #F4D37E; font-family: DejaVu Sans Mono, monospace; text-align: right; }

  .verso-grid-wrap {
    position: absolute;
    top: 9.6mm; left: 2.8mm; right: 2.8mm;
  }
  .stamp-grid { width: 100%; border-collapse: collapse; margin-bottom: 2.6mm; }
  .verso-row-label { font-size: 5.8px; font-weight: bold; color: #0D2A54; width: 16.5mm; vertical-align: middle; line-height: 1.28; }
  .verso-row-sub { display: block; font-size: 4.5px; color: #5A6A80; font-weight: normal; }
  .stamp-grid td.cell {
    border: 0.32mm solid #12386E; height: 13.4mm; text-align: center; vertical-align: middle;
    font-size: 5.2px; background: #ffffff; padding: 0.5mm;
  }
  .cell-ap-active { background: #EBF2FA !important; }
  .cell-dn-active { background: #E9F6F4 !important; }
  .cell-yr { font-weight: bold; color: #0A1E3D; display: block; }
  .cell-lv { color: #1E6B66; font-weight: bold; display: block; }
  .cell-empty { color: #CBD5E1; font-size: 4px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.08em; }

  .verso-meta-bar {
    position: absolute;
    left: 2.8mm; right: 2.8mm; bottom: 5.7mm;
  }
  .verso-meta-bar table { width: 100%; border-collapse: collapse; font-size: 5.2px; color: #4B596E; }

  .verso-bottom-bar {
    position: absolute;
    left: 0; right: 0; bottom: 1.2mm; height: 3.9mm;
  }
  .verso-bottom-bar table { width: 100%; height: 3.9mm; border-collapse: collapse; }
  .verso-bottom-bar td { vertical-align: middle; padding: 0 2.8mm; font-size: 5px; }
</style>
</head>
<body>

@if($layout === 'cr80_duplex')
  {{-- DIRECT PVC PRINTER MODE: 1 Landscape CR80 Face Per Page (Page 1 Recto, Page 2 Verso, Page 3 Recto, Page 4 Verso...) --}}
  @foreach($faces as $face)
    @php $item = $face['card']; @endphp
    <div class="face-page {{ ! $loop->last ? 'face-break' : '' }}">
      <img class="card-bg-svg" src="{{ $face['side'] === 'recto' ? $rectoBgSvg : $versoBgSvg }}" alt="">
      <div class="card-layer">
        @if($face['side'] === 'recto')
          {{-- RECTO HEADER --}}
          <div class="recto-header">
            <table>
              <tr>
                <td style="width:13.5mm;padding-left:2.4mm;padding-right:1mm;">
                  @if($logoDataUri)<img src="{{ $logoDataUri }}" class="logo-img" alt="USMBA ENCG">@endif
                </td>
                <td>
                  <div class="kicker-kingdom">Royaume du Maroc · Université Sidi Mohamed Ben Abdellah</div>
                  <div class="school-name">École Nationale de Commerce et de Gestion — Fès</div>
                </td>
                <td style="text-align:right;width:19mm;padding-right:2.4mm;">
                  <span class="year-badge">{{ $item['academic_year'] }}</span>
                </td>
              </tr>
            </table>
          </div>

          {{-- ROYAL TITLE RIBBON (FR · N° · AR) --}}
          <div class="recto-title">
            <table>
              <tr>
                <td class="title-fr">Carte d’Étudiant</td>
                <td class="title-num">{{ $item['card_number'] }}</td>
                <td class="title-ar">{{ $arCardTitle }}</td>
              </tr>
            </table>
          </div>

          {{-- LEFT BIOMETRIC PILLAR (PHOTO 35x45 + SCANNABLE QR) --}}
          <div class="pillar-photo">
            @if($item['photo_data_uri'])
              <img src="{{ $item['photo_data_uri'] }}" alt="Photo">
            @else
              <table class="pillar-photo-fallback">
                <tr>
                  <td>
                    <span class="initials-txt">{{ $item['initials'] }}</span>
                    <span class="photo-hint">Photo 35×45</span>
                  </td>
                </tr>
              </table>
            @endif
          </div>

          <div class="pillar-qr">
            @if($item['qr_data_uri'])
              <img src="{{ $item['qr_data_uri'] }}" alt="QR">
            @else
              <div style="font-size:4px;padding-top:3mm;color:#12386E;font-weight:bold;">QR</div>
            @endif
          </div>
          <div class="pillar-qr-label">QR · VÉRIFIER</div>

          {{-- RIGHT BILINGUAL IDENTITY PANEL --}}
          <div class="identity-panel">
            <table class="name-table">
              <tr>
                <td><span class="lbl-fr">Nom · </span><span class="val-fr">{{ $item['last_name'] }}</span></td>
                <td class="val-ar">{{ $item['last_name_ar_pdf'] }}</td>
              </tr>
            </table>

            <table class="name-table">
              <tr>
                <td><span class="lbl-fr">Prénom · </span><span class="val-fr">{{ $item['first_name'] }}</span></td>
                <td class="val-ar">{{ $item['first_name_ar_pdf'] }}</td>
              </tr>
            </table>

            <table class="ids-table">
              <tr>
                <td style="width:50%;">
                  <div class="id-box">
                    <table class="id-inner"><tr><td class="id-k">CNE</td><td class="id-v">{{ $item['cne'] }}</td></tr></table>
                  </div>
                </td>
                <td style="width:50%;">
                  <div class="id-box">
                    <table class="id-inner"><tr><td class="id-k">CNIE</td><td class="id-v">{{ $item['cin'] }}</td></tr></table>
                  </div>
                </td>
              </tr>
            </table>

            <table class="pills-table">
              <tr>
                <td><span class="filiere-pill">{{ $item['filiere'] }}{{ $item['group_label'] ? ' · '.$item['group_label'] : '' }}</span></td>
                <td style="text-align:right;"><span class="meta-pill">1re inscr. : {{ $item['first_enrollment_year'] }}</span></td>
              </tr>
            </table>

            <div class="recto-footer">
              <table>
                <tr>
                  <td class="addr-txt" style="width:48%;">
                    <strong>ENCG Fès · USMBA</strong><br>
                    Route d’Immouzer, B.P. A81 — Fès<br>
                    <span style="color:#8A6216;font-weight:bold;">Loi 53-05 · Titre Officiel</span>
                  </td>
                  <td style="width:52%;text-align:right;">
                    @if($stampDataUri)
                      <img src="{{ $stampDataUri }}" class="dir-stamp-img" alt="">
                    @else
                      <span class="dir-seal-circle">USMBA<br>ENCG</span>
                    @endif
                    <div class="dir-meta">
                      <span class="dir-title">{{ $directorTitle }}</span>
                      @if($signatureDataUri)
                        <img src="{{ $signatureDataUri }}" class="dir-sig-img" alt="">
                      @else
                        <span class="dir-sub">Direction ENCG</span>
                      @endif
                      <span class="dir-name">{{ $directorName }}</span>
                    </div>
                  </td>
                </tr>
              </table>
            </div>
          </div>
        @else
          {{-- VERSO HEADER --}}
          <div class="verso-header">
            <table>
              <tr>
                <td class="verso-h-title">Suivi des Inscriptions Annuelles</td>
                <td class="verso-h-cne">CNE : {{ $item['cne'] }}</td>
              </tr>
            </table>
          </div>

          {{-- OFFICIAL 7-CELL AP & DENCG STAMP GRID --}}
          <div class="verso-grid-wrap">
            <table class="stamp-grid">
              <tr>
                <td class="verso-row-label">Filières AP<span class="verso-row-sub">1A – 2A</span></td>
                @for($i = 0; $i < 3; $i++)
                  @php $ap = $item['ap_cells'][$i] ?? null; @endphp
                  <td class="cell {{ $ap ? 'cell-ap-active' : '' }}" style="width:21mm;">
                    @if($ap)
                      <span class="cell-yr">{{ $ap['year'] }}</span>
                      <span class="cell-lv">{{ $ap['level'] }}</span>
                      <span>{{ $ap['group'] }}</span>
                    @else
                      <span class="cell-empty">Cachet AP</span>
                    @endif
                  </td>
                @endfor
              </tr>
            </table>

            <table class="stamp-grid">
              <tr>
                <td class="verso-row-label">Filières DENCG<span class="verso-row-sub">3A – 5A</span></td>
                @for($i = 0; $i < 4; $i++)
                  @php $dn = $item['dencg_cells'][$i] ?? null; @endphp
                  <td class="cell {{ $dn ? 'cell-dn-active' : '' }}" style="width:15.75mm;">
                    @if($dn)
                      <span class="cell-yr">{{ $dn['year'] }}</span>
                      <span class="cell-lv">{{ $dn['filiere'] }}</span>
                      <span>{{ $dn['level'] }}</span>
                    @else
                      <span class="cell-empty">DENCG</span>
                    @endif
                  </td>
                @endfor
              </tr>
            </table>
          </div>

          {{-- VERSO LEGAL & VALIDITY ROW --}}
          <div class="verso-meta-bar">
            <table>
              <tr>
                <td><strong style="color:#0A1E3D;">VA : TAFEM / CNAEM</strong></td>
                <td style="text-align:center;font-family:DejaVu Sans Mono,monospace;color:#12386E;font-weight:bold;">N° {{ $item['card_number'] }}</td>
                <td style="text-align:right;">Validité : {{ $item['expires_at'] }}</td>
              </tr>
            </table>
          </div>

          {{-- VERSO ROYAL BLUE BOTTOM BAND --}}
          <div class="verso-bottom-bar">
            <table>
              <tr>
                <td style="color:#F4D37E;font-weight:bold;">www.encg.usmba.ac.ma</td>
                <td style="text-align:right;color:#CBD5E1;">Carte strictement personnelle · Conformité CNDP 09-08</td>
              </tr>
            </table>
          </div>
        @endif
      </div>
    </div>
  @endforeach
@else
  {{-- A4 LANDSCAPE CUT-SHEET MODE --}}
  <div class="sheet-header">
    <strong style="color:#0D2A54;">ENCG Fès · USMBA — Planche A4 Paysage Calibrée ISO CR80 (85,6 × 54 mm)</strong>
    &nbsp;·&nbsp; Mode : {{ $printMode === 'verso_only' ? 'Réinscription (Verso seul)' : '1re Inscription (Recto + Verso)' }}
    &nbsp;·&nbsp; Lot : {{ count($cards) }} étudiant(s) · Généré le {{ now()->format('d/m/Y H:i') }}
  </div>

  <table class="cards-table">
    @foreach($cards as $item)
      <tr>
        @if($printMode === 'full')
        <td class="card-slot">
          <div class="face-page">
            <img class="card-bg-svg" src="{{ $rectoBgSvg }}" alt="">
            <div class="card-layer">
              <div class="recto-header">
                <table>
                  <tr>
                    <td style="width:13.5mm;padding-left:2.4mm;padding-right:1mm;">@if($logoDataUri)<img src="{{ $logoDataUri }}" class="logo-img" alt="">@endif</td>
                    <td>
                      <div class="kicker-kingdom">Royaume du Maroc · Université Sidi Mohamed Ben Abdellah</div>
                      <div class="school-name">École Nationale de Commerce et de Gestion — Fès</div>
                    </td>
                    <td style="text-align:right;width:19mm;padding-right:2.4mm;"><span class="year-badge">{{ $item['academic_year'] }}</span></td>
                  </tr>
                </table>
              </div>
              <div class="recto-title">
                <table>
                  <tr>
                    <td class="title-fr">Carte d’Étudiant</td>
                    <td class="title-num">{{ $item['card_number'] }}</td>
                    <td class="title-ar">{{ $arCardTitle }}</td>
                  </tr>
                </table>
              </div>
              <div class="pillar-photo">
                @if($item['photo_data_uri'])
                  <img src="{{ $item['photo_data_uri'] }}" alt="Photo">
                @else
                  <table class="pillar-photo-fallback"><tr><td><span class="initials-txt">{{ $item['initials'] }}</span><span class="photo-hint">Photo 35×45</span></td></tr></table>
                @endif
              </div>
              <div class="pillar-qr">@if($item['qr_data_uri'])<img src="{{ $item['qr_data_uri'] }}" alt="QR">@endif</div>
              <div class="pillar-qr-label">QR · VÉRIFIER</div>
              <div class="identity-panel">
                <table class="name-table"><tr><td><span class="lbl-fr">Nom · </span><span class="val-fr">{{ $item['last_name'] }}</span></td><td class="val-ar">{{ $item['last_name_ar_pdf'] }}</td></tr></table>
                <table class="name-table"><tr><td><span class="lbl-fr">Prénom · </span><span class="val-fr">{{ $item['first_name'] }}</span></td><td class="val-ar">{{ $item['first_name_ar_pdf'] }}</td></tr></table>
                <table class="ids-table"><tr>
                  <td style="width:50%;"><div class="id-box"><table class="id-inner"><tr><td class="id-k">CNE</td><td class="id-v">{{ $item['cne'] }}</td></tr></table></div></td>
                  <td style="width:50%;"><div class="id-box"><table class="id-inner"><tr><td class="id-k">CNIE</td><td class="id-v">{{ $item['cin'] }}</td></tr></table></div></td>
                </tr></table>
                <table class="pills-table"><tr>
                  <td><span class="filiere-pill">{{ $item['filiere'] }}{{ $item['group_label'] ? ' · '.$item['group_label'] : '' }}</span></td>
                  <td style="text-align:right;"><span class="meta-pill">1re inscr. : {{ $item['first_enrollment_year'] }}</span></td>
                </tr></table>
                <div class="recto-footer">
                  <table><tr>
                    <td class="addr-txt" style="width:48%;"><strong>ENCG Fès · USMBA</strong><br>Route d’Immouzer, B.P. A81 — Fès<br><span style="color:#8A6216;font-weight:bold;">Loi 53-05 · Titre Officiel</span></td>
                    <td style="width:52%;text-align:right;">
                      @if($stampDataUri)<img src="{{ $stampDataUri }}" class="dir-stamp-img" alt="">@else<span class="dir-seal-circle">USMBA<br>ENCG</span>@endif
                      <div class="dir-meta">
                        <span class="dir-title">{{ $directorTitle }}</span>
                        @if($signatureDataUri)<img src="{{ $signatureDataUri }}" class="dir-sig-img" alt="">@else<span class="dir-sub">Direction ENCG</span>@endif
                        <span class="dir-name">{{ $directorName }}</span>
                      </div>
                    </td>
                  </tr></table>
                </div>
              </div>
            </div>
          </div>
        </td>
        @endif
        <td class="card-slot">
          <div class="face-page">
            <img class="card-bg-svg" src="{{ $versoBgSvg }}" alt="">
            <div class="card-layer">
              <div class="verso-header"><table><tr><td class="verso-h-title">Suivi des Inscriptions Annuelles</td><td class="verso-h-cne">CNE : {{ $item['cne'] }}</td></tr></table></div>
              <div class="verso-grid-wrap">
                <table class="stamp-grid"><tr>
                  <td class="verso-row-label">Filières AP<span class="verso-row-sub">1A – 2A</span></td>
                  @for($i = 0; $i < 3; $i++)
                    @php $ap = $item['ap_cells'][$i] ?? null; @endphp
                    <td class="cell {{ $ap ? 'cell-ap-active' : '' }}" style="width:21mm;">
                      @if($ap)<span class="cell-yr">{{ $ap['year'] }}</span><span class="cell-lv">{{ $ap['level'] }}</span><span>{{ $ap['group'] }}</span>@else<span class="cell-empty">Cachet AP</span>@endif
                    </td>
                  @endfor
                </tr></table>
                <table class="stamp-grid"><tr>
                  <td class="verso-row-label">Filières DENCG<span class="verso-row-sub">3A – 5A</span></td>
                  @for($i = 0; $i < 4; $i++)
                    @php $dn = $item['dencg_cells'][$i] ?? null; @endphp
                    <td class="cell {{ $dn ? 'cell-dn-active' : '' }}" style="width:15.75mm;">
                      @if($dn)<span class="cell-yr">{{ $dn['year'] }}</span><span class="cell-lv">{{ $dn['filiere'] }}</span><span>{{ $dn['level'] }}</span>@else<span class="cell-empty">DENCG</span>@endif
                    </td>
                  @endfor
                </tr></table>
              </div>
              <div class="verso-meta-bar"><table><tr>
                <td><strong style="color:#0A1E3D;">VA : TAFEM / CNAEM</strong></td>
                <td style="text-align:center;font-family:DejaVu Sans Mono,monospace;color:#12386E;font-weight:bold;">N° {{ $item['card_number'] }}</td>
                <td style="text-align:right;">Validité : {{ $item['expires_at'] }}</td>
              </tr></table></div>
              <div class="verso-bottom-bar"><table><tr>
                <td style="color:#F4D37E;font-weight:bold;">www.encg.usmba.ac.ma</td>
                <td style="text-align:right;color:#CBD5E1;">Carte strictement personnelle · Conformité CNDP 09-08</td>
              </tr></table></div>
            </div>
          </div>
        </td>
      </tr>
    @endforeach
  </table>
@endif

</body>
</html>
