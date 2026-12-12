<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Planche Officielle Cartes Étudiants PVC — ENCG Fès</title>
<style>
  @page { size: A4 portrait; margin: 8mm; }
  body { font-family: DejaVu Sans, sans-serif; margin: 0; padding: 0; color: #0B1F3F; background: #ffffff; }
  .sheet-header {
    font-size: 8.5px; color: #4B596E; border-bottom: 1px solid #DFD8CA;
    padding-bottom: 3mm; margin-bottom: 5mm; display: flex; justify-content: space-between;
  }
  .cards-table { width: 100%; border-collapse: separate; border-spacing: 5mm 5mm; }
  .cards-table td { width: 86mm; vertical-align: top; padding: 0; }
  .card {
    width: 86mm; height: 54mm; border: 0.4mm solid #B7B0A1; border-radius: 2.5mm;
    overflow: hidden; background: #FCFBF8; position: relative; box-sizing: border-box;
    page-break-inside: avoid;
  }
  .zellige-bar { width: 100%; height: 2mm; border-collapse: collapse; }
  .zellige-bar td { padding: 0; height: 2mm; width: auto; }
  .header-strip {
    background: #ffffff; border-bottom: 0.4mm solid #133A72;
    padding: 1.5mm 2.5mm; font-size: 6px;
  }
  .header-strip .school { font-weight: bold; color: #133A72; font-size: 6.5px; text-transform: uppercase; }
  .header-strip .univ { color: #4B596E; font-size: 5.2px; }
  .title-bar {
    background: #133A72; color: #ffffff; padding: 1mm 2.5mm;
    border-bottom: 0.5mm solid #DFA642; font-size: 6.5px; font-weight: bold;
    letter-spacing: 0.08em; text-transform: uppercase;
  }
  .title-bar .num { float: right; color: #DFA642; font-family: DejaVu Sans Mono, monospace; font-size: 6px; }
  .body-table { width: 100%; border-collapse: collapse; padding: 1.5mm 2mm; }
  .spine-cell {
    width: 19mm; background: #0B1F3F; padding: 1.5mm; text-align: center; vertical-align: top;
  }
  .photo-box {
    width: 15.5mm; height: 19.5mm; border: 0.4mm solid #DFA642; background: #FCFBF8;
    margin: 0 auto 1.2mm; overflow: hidden; text-align: center; line-height: 19.5mm;
    font-size: 10px; font-weight: bold; color: #133A72;
  }
  .photo-box img { width: 15.5mm; height: 19.5mm; object-fit: cover; }
  .qr-tag {
    background: #ffffff; color: #133A72; font-size: 4.5px; font-weight: bold;
    padding: 1mm 0.5mm; border-radius: 1mm; font-family: DejaVu Sans Mono, monospace;
  }
  .info-cell { padding: 1.5mm 2.5mm; vertical-align: top; }
  .info-row { border-bottom: 0.2mm solid #E6DFD2; padding: 0.7mm 0; font-size: 6.5px; }
  .info-label { color: #4B596E; font-weight: normal; }
  .info-val { font-weight: bold; color: #0B1F3F; }
  .meta-pill {
    display: inline-block; margin-top: 1.2mm; padding: 0.6mm 2mm;
    border: 0.25mm solid #C88A1B; background: #FDF7EA; color: #825610;
    border-radius: 2mm; font-size: 5.5px; font-weight: bold;
  }
  .filiere-pill {
    display: inline-block; margin-top: 1.2mm; padding: 0.6mm 2mm;
    border: 0.25mm solid #2A7B76; background: #EDF7F5; color: #1F615D;
    border-radius: 2mm; font-size: 5.5px; font-weight: bold;
  }
  .director-row { margin-top: 1.5mm; text-align: right; font-size: 5.2px; color: #133A72; }
  .director-row img { height: 7mm; vertical-align: middle; margin-right: 1mm; }
  .verso-title {
    background: #ffffff; border-bottom: 0.3mm solid #DFD8CA;
    padding: 1.5mm 2.5mm; font-size: 6px; font-weight: bold; color: #133A72; text-transform: uppercase;
  }
  .verso-grid-wrap { padding: 2.5mm 2.5mm 1.5mm; }
  .verso-row-label { font-size: 6px; font-weight: bold; color: #133A72; width: 17mm; vertical-align: middle; }
  .stamp-grid { width: 100%; border-collapse: collapse; margin-bottom: 2mm; }
  .stamp-grid td.cell {
    border: 0.35mm solid #133A72; height: 13mm; text-align: center; vertical-align: middle;
    font-size: 5.3px; background: #ffffff; padding: 0.5mm;
  }
  .cell-active { background: #F0F5FA !important; }
  .cell-yr { font-weight: bold; color: #0B1F3F; display: block; }
  .cell-lv { color: #2A7B76; font-weight: bold; display: block; }
  .verso-meta { padding: 0 2.5mm 1.2mm; font-size: 5.4px; color: #4B596E; }
  .verso-footer {
    position: absolute; left: 0; right: 0; bottom: 0;
    background: #0B1F3F; color: #DFA642; border-top: 0.5mm solid #DFA642;
    padding: 1.2mm 2.5mm; font-size: 5.5px; font-weight: bold;
  }
</style>
</head>
<body>
  <div class="sheet-header">
    <strong>ENCG Fès · USMBA — Planche d’Impression PVC Calibrée ISO CR80 (86 × 54 mm)</strong>
    &nbsp;·&nbsp; Mode : {{ $printMode === 'verso_only' ? 'Réinscription (Verso seul)' : '1re Inscription (Recto + Verso)' }}
    &nbsp;·&nbsp; Lot de {{ count($cards) }} étudiant(s) · Généré le {{ now()->format('d/m/Y H:i') }}
  </div>

  <table class="cards-table">
    @foreach($cards as $item)
      <tr>
        @if($printMode === 'full')
        <td>
          <div class="card">
            <table class="zellige-bar"><tr>
              <td style="background:#133A72;"></td><td style="background:#2A7B76;"></td>
              <td style="background:#C88A1B;"></td><td style="background:#A31F24;"></td>
              <td style="background:#133A72;"></td><td style="background:#2A7B76;"></td>
              <td style="background:#C88A1B;"></td><td style="background:#A31F24;"></td>
            </tr></table>
            <div class="header-strip">
              <div class="school">ENCG Fès — École Nationale de Commerce et de Gestion</div>
              <div class="univ">Université Sidi Mohamed Ben Abdellah · Fès · Royaume du Maroc</div>
            </div>
            <div class="title-bar">
              <span class="num">{{ $item['card_number'] }}</span>
              Carte d’Étudiant · {{ $item['academic_year'] }}
            </div>
            <table class="body-table">
              <tr>
                <td class="spine-cell">
                  <div class="photo-box">
                    @if($item['photo_data_uri'])
                      <img src="{{ $item['photo_data_uri'] }}" alt="Photo">
                    @else
                      {{ $item['initials'] }}
                    @endif
                  </div>
                  <div class="qr-tag">QR VERIFY<br>{{ $item['short_token'] }}</div>
                </td>
                <td class="info-cell">
                  <div class="info-row"><span class="info-label">Nom : </span><span class="info-val">{{ $item['last_name'] }}</span></div>
                  <div class="info-row"><span class="info-label">Prénom : </span><span class="info-val">{{ $item['first_name'] }}</span></div>
                  <div class="info-row">
                    <span class="info-label">CNE : </span><span class="info-val">{{ $item['cne'] }}</span>
                    &nbsp;|&nbsp;
                    <span class="info-label">CNIE : </span><span class="info-val">{{ $item['cin'] }}</span>
                  </div>
                  <div>
                    <span class="filiere-pill">{{ $item['filiere'] }}</span>
                    <span class="meta-pill">1re inscr. : {{ $item['first_enrollment_year'] }}</span>
                  </div>
                  <div class="director-row">
                    @if($stampDataUri)<img src="{{ $stampDataUri }}" alt="">@endif
                    @if($signatureDataUri)<img src="{{ $signatureDataUri }}" alt="">@endif
                    <div style="display:inline-block;text-align:center;">
                      <em>{{ $directorTitle }}</em><br>
                      <strong>{{ $directorName }}</strong>
                    </div>
                  </div>
                </td>
              </tr>
            </table>
          </div>
        </td>
        @endif

        <td>
          <div class="card">
            <table class="zellige-bar"><tr>
              <td style="background:#133A72;"></td><td style="background:#2A7B76;"></td>
              <td style="background:#C88A1B;"></td><td style="background:#A31F24;"></td>
              <td style="background:#133A72;"></td><td style="background:#2A7B76;"></td>
              <td style="background:#C88A1B;"></td><td style="background:#A31F24;"></td>
            </tr></table>
            <div class="verso-title">
              Suivi des Inscriptions Annuelles · CNE : {{ $item['cne'] }}
            </div>
            <div class="verso-grid-wrap">
              <table class="stamp-grid">
                <tr>
                  <td class="verso-row-label">Filières AP :</td>
                  @for($i = 0; $i < 3; $i++)
                    @php $ap = $item['ap_cells'][$i] ?? null; @endphp
                    <td class="cell {{ $ap ? 'cell-active' : '' }}" style="width:21mm;">
                      @if($ap)
                        <span class="cell-yr">{{ $ap['year'] }}</span>
                        <span class="cell-lv">{{ $ap['level'] }}</span>
                        <span>{{ $ap['group'] }}</span>
                      @endif
                    </td>
                  @endfor
                </tr>
              </table>

              <table class="stamp-grid">
                <tr>
                  <td class="verso-row-label">Filières DENCG :</td>
                  @for($i = 0; $i < 4; $i++)
                    @php $dn = $item['dencg_cells'][$i] ?? null; @endphp
                    <td class="cell {{ $dn ? 'cell-active' : '' }}" style="width:15.75mm;">
                      @if($dn)
                        <span class="cell-yr">{{ $dn['year'] }}</span>
                        <span class="cell-lv">{{ $dn['filiere'] }}</span>
                        <span>{{ $dn['level'] }}</span>
                      @endif
                    </td>
                  @endfor
                </tr>
              </table>
            </div>
            <div class="verso-meta">
              <strong>VA : TAFEM / CNAEM</strong> &nbsp;·&nbsp; N° {{ $item['card_number'] }} &nbsp;·&nbsp; Validité : {{ $item['expires_at'] }}
            </div>
            <div class="verso-footer">
              www.encg.usmba.ac.ma &nbsp;·&nbsp; ENCG Fès — Carte personnelle (CNDP 09-08)
            </div>
          </div>
        </td>
      </tr>
    @endforeach
  </table>
</body>
</html>
