<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
@php
  $primary = $certTheme['primary_color'] ?? '#0c2340';
  $accent = $certTheme['accent_color'] ?? '#c59b27';
  $borderStyle = $certTheme['border_style'] ?? 'zellige_royal';
  $customFooter = trim((string) ($certTheme['custom_footer'] ?? ''));
@endphp
<title>Lot Certificats — {{ $activity['title'] ?? 'Événement ENCG Fès' }}</title>
<style>
  @page { margin: 9mm; size: A4 landscape; }
  body { font-family: DejaVu Sans, sans-serif; margin: 0; padding: 0; color: #0f172a; }
  .cert-page { width: 100%; }
  .page-break { page-break-after: always; }
  .outer-frame {
    border: {{ $borderStyle === 'minimal_modern' ? '3px' : '5px' }} solid {{ $primary }};
    padding: 6px;
    background: #ffffff;
  }
  .inner-frame {
    border: 2px solid {{ $accent }};
    padding: 0;
    background: #fffdf9;
  }
  .zellige-bar { width: 100%; height: 14px; display: block; }
  .content-pad { padding: 14px 28px 12px 28px; }
  .header-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .header-table td { vertical-align: middle; }
  .school-title { text-align: center; }
  .school-title .univ { font-size: 9px; color: #475569; letter-spacing: 1.2px; font-weight: bold; }
  .school-title .encg { font-size: 13px; color: {{ $primary }}; font-weight: bold; margin-top: 2px; }
  .school-title .club { font-size: 10px; color: {{ $accent }}; font-weight: bold; margin-top: 3px; text-transform: uppercase; letter-spacing: 0.6px; }
  .cert-title { text-align: center; margin: 8px 0 6px 0; }
  .cert-title h1 {
    margin: 0;
    font-size: 25px;
    color: {{ $primary }};
    letter-spacing: 2.2px;
    text-transform: uppercase;
  }
  .cert-title .accent-line {
    width: 160px;
    height: 3.5px;
    background: {{ $accent }};
    margin: 6px auto 0 auto;
    border-radius: 2px;
  }
  .cert-body {
    text-align: center;
    margin: 10px auto;
    max-width: 680px;
    font-size: 11.5px;
    line-height: 1.55;
    color: #1e293b;
  }
  .recipient-name {
    font-size: 23px;
    font-weight: bold;
    color: {{ $primary }};
    margin: 6px 0 3px 0;
    padding-bottom: 4px;
    border-bottom: 2px solid {{ $accent }};
    display: inline-block;
    min-width: 340px;
  }
  .recipient-sub { font-size: 10.5px; color: #475569; margin-bottom: 8px; }
  .event-box {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-left: 5px solid {{ $accent }};
    border-right: 5px solid {{ $primary }};
    padding: 8px 18px;
    margin: 7px auto 10px auto;
    display: inline-block;
    font-size: 12.5px;
    font-weight: bold;
    color: {{ $primary }};
    border-radius: 4px;
  }
  .footer-table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  .footer-table td { vertical-align: bottom; text-align: center; width: 33.3%; }
  .sig-title { font-size: 9.8px; font-weight: bold; color: {{ $primary }}; }
  .sig-sub { font-size: 8.2px; color: #64748b; }
  .sig-line { width: 155px; border-top: 1.2px solid {{ $primary }}; margin: 4px auto 4px auto; }
  .stamp-area { height: 48px; text-align: center; vertical-align: bottom; }
  .ref-strip { text-align: center; font-size: 8.2px; color: #64748b; margin-top: 8px; }
</style>
</head>
<body>
@foreach($items as $item)
  <div class="cert-page @if(!$loop->last) page-break @endif">
    <div class="outer-frame">
      <div class="inner-frame">
        @if($borderStyle !== 'minimal_modern' && !empty($zelligeFriezeBase64))
          <img src="{{ $zelligeFriezeBase64 }}" class="zellige-bar" alt="Zellige Fassi">
        @endif

        <div class="content-pad">
          <table class="header-table">
            <tr>
              <td style="width: 22%;">
                @if(!empty($encgLogoBase64))
                  <img src="{{ $encgLogoBase64 }}" style="height: 48px;" alt="ENCG Fès">
                @else
                  <div style="font-weight: bold; color: {{ $primary }}; font-size: 10.5px;">ENCG FÈS · USMBA</div>
                @endif
              </td>
              <td class="school-title" style="width: 56%;">
                <div class="univ">ROYAUME DU MAROC · UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH</div>
                <div class="encg">ÉCOLE NATIONALE DE COMMERCE ET DE GESTION — FÈS</div>
                <div class="club">{{ $club['name'] ?? ($activity['club_name'] ?? 'Vie Associative ENCG Fès') }}</div>
              </td>
              <td style="width: 22%; text-align: right;">
                @if(!empty($clubLogoBase64))
                  <img src="{{ $clubLogoBase64 }}" style="height: 48px; max-width: 90px; object-fit: contain;" alt="Logo Club">
                @endif
              </td>
            </tr>
          </table>

          <div class="cert-title">
            <h1>{{ $item['type'] === 'speaker' ? 'Certificat de Remerciement' : 'Attestation de Participation' }}</h1>
            <div class="accent-line"></div>
          </div>

          <div class="cert-body">
            <div>
              L'École Nationale de Commerce et de Gestion de Fès et le club
              <strong>{{ $club['name'] ?? ($activity['club_name'] ?? 'ENCG Fès') }}</strong>
              {{ $item['type'] === 'speaker' ? 'adressent leurs sincères remerciements et décernent le présent certificat à :' : 'attestent que :' }}
            </div>

            <div class="recipient-name">{{ $item['recipientName'] }}</div>
            <div class="recipient-sub">{{ $item['recipientRole'] }} — {{ $item['recipientOrg'] }}</div>

            <div>
              {{ $item['type'] === 'speaker'
                  ? 'Pour sa précieuse contribution en qualité d’intervenant(e) lors de l’événement :'
                  : 'A participé activement à l’événement organisé au sein de l’ENCG Fès :' }}
            </div>

            <div class="event-box">
              « {{ $activity['title'] ?? 'Événement Associatif' }} »<br>
              <span style="font-size: 9.8px; font-weight: normal; color: #475569;">
                Le {{ $activity['event_date'] ?? $dateIssued }} · {{ $activity['location'] ?? 'ENCG Fès' }}
              </span>
            </div>
          </div>

          <table class="footer-table">
            <tr>
              <td>
                <div class="stamp-area">
                  @if(!empty($clubStampBase64))
                    <img src="{{ $clubStampBase64 }}" style="height: 46px; max-width: 110px; object-fit: contain;" alt="Cachet Officiel Club">
                  @endif
                </div>
                <div class="sig-line"></div>
                <div class="sig-title">Le Président du Club</div>
                <div class="sig-sub">{{ $club['president_name'] ?? 'Bureau Exécutif' }}</div>
              </td>
              <td>
                @php $itemQr = $item['qrBase64'] ?? ($qrBase64 ?? null); @endphp
                @if(!empty($itemQr))
                  <img src="{{ $itemQr }}" style="height: 58px; border: 1.5px solid {{ $accent }}; padding: 3px; border-radius: 5px; background: #fff;" alt="QR">
                @endif
                <div style="font-size: 8px; color: #475569; margin-top: 3px;">Réf. Authentique : <strong>{{ $item['certRef'] }}</strong></div>
              </td>
              <td>
                <div class="stamp-area"></div>
                <div class="sig-line"></div>
                <div class="sig-title">Service Communication &amp; Direction</div>
                <div class="sig-sub">ENCG Fès — Fait le {{ $dateIssued }}</div>
              </td>
            </tr>
          </table>

          <div class="ref-strip">
            {{ $customFooter !== '' ? $customFooter.' · ' : '' }}Document officiel vérifiable · ENCG Fès (USMBA) · Service Communication &amp; Vie Associative
          </div>
        </div>

        @if($borderStyle === 'zellige_royal' && !empty($zelligeFriezeBase64))
          <img src="{{ $zelligeFriezeBase64 }}" class="zellige-bar" alt="Zellige Fassi">
        @endif
      </div>
    </div>
  </div>
@endforeach
</body>
</html>
