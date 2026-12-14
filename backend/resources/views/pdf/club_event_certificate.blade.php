<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Attestation — {{ $recipientName }}</title>
<style>
  @page { margin: 10mm; size: A4 landscape; }
  body { font-family: DejaVu Sans, sans-serif; margin: 0; padding: 0; color: #0f172a; }
  .outer-frame {
    border: 5px solid #0c2340;
    padding: 8px;
    background: #ffffff;
  }
  .inner-frame {
    border: 2px solid #c59b27;
    padding: 18px 28px;
    position: relative;
  }
  .header-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .header-table td { vertical-align: middle; }
  .school-title { text-align: center; }
  .school-title .univ { font-size: 9.5px; color: #475569; letter-spacing: 1px; font-weight: bold; }
  .school-title .encg { font-size: 13px; color: #0c2340; font-weight: bold; margin-top: 2px; }
  .school-title .club { font-size: 10px; color: #b48a1e; font-weight: bold; margin-top: 3px; text-transform: uppercase; }
  .cert-title {
    text-align: center;
    margin: 12px 0 8px 0;
  }
  .cert-title h1 {
    margin: 0;
    font-size: 26px;
    color: #0c2340;
    letter-spacing: 2px;
    text-transform: uppercase;
  }
  .cert-title .accent-line {
    width: 140px;
    height: 3px;
    background: #c59b27;
    margin: 6px auto 0 auto;
  }
  .cert-body {
    text-align: center;
    margin: 14px auto;
    max-width: 680px;
    font-size: 12px;
    line-height: 1.65;
    color: #1e293b;
  }
  .recipient-name {
    font-size: 24px;
    font-weight: bold;
    color: #0c2340;
    margin: 8px 0 4px 0;
    padding-bottom: 4px;
    border-bottom: 1.5px solid #cbd5e1;
    display: inline-block;
    min-width: 340px;
  }
  .recipient-sub {
    font-size: 10.5px;
    color: #475569;
    margin-bottom: 10px;
  }
  .event-box {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-left: 4px solid #c59b27;
    padding: 8px 16px;
    margin: 8px auto 14px auto;
    display: inline-block;
    font-size: 12.5px;
    font-weight: bold;
    color: #0c2340;
  }
  .footer-table { width: 100%; border-collapse: collapse; margin-top: 14px; }
  .footer-table td { vertical-align: bottom; text-align: center; width: 33.3%; }
  .sig-title { font-size: 10px; font-weight: bold; color: #0c2340; }
  .sig-sub { font-size: 8.5px; color: #64748b; }
  .sig-line { width: 150px; border-top: 1px solid #94a3b8; margin: 28px auto 4px auto; }
  .ref-strip { text-align: center; font-size: 8.5px; color: #64748b; margin-top: 10px; }
</style>
</head>
<body>
  <div class="outer-frame">
    <div class="inner-frame">
      <table class="header-table">
        <tr>
          <td style="width: 22%;">
            @if(!empty($encgLogoBase64))
              <img src="{{ $encgLogoBase64 }}" style="height: 52px;" alt="ENCG Fès">
            @else
              <div style="font-weight: bold; color: #0c2340; font-size: 11px;">ENCG FÈS</div>
            @endif
          </td>
          <td class="school-title" style="width: 56%;">
            <div class="univ">ROYAUME DU MAROC · UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH</div>
            <div class="encg">ÉCOLE NATIONALE DE COMMERCE ET DE GESTION — FÈS</div>
            <div class="club">{{ $club['name'] ?? ($activity['club_name'] ?? 'Vie Associative ENCG Fès') }}</div>
          </td>
          <td style="width: 22%; text-align: right;">
            @if(!empty($clubLogoBase64))
              <img src="{{ $clubLogoBase64 }}" style="height: 52px; max-width: 90px; object-fit: contain;" alt="Logo Club">
            @endif
          </td>
        </tr>
      </table>

      <div class="cert-title">
        <h1>{{ $type === 'speaker' ? 'Certificat de Remerciement' : 'Attestation de Participation' }}</h1>
        <div class="accent-line"></div>
      </div>

      <div class="cert-body">
        <div>
          L'École Nationale de Commerce et de Gestion de Fès et le club
          <strong>{{ $club['name'] ?? ($activity['club_name'] ?? 'ENCG Fès') }}</strong>
          {{ $type === 'speaker' ? 'adressent leurs sincères remerciements et décernent le présent certificat à :' : 'attestent que :' }}
        </div>

        <div class="recipient-name">{{ $recipientName }}</div>
        <div class="recipient-sub">{{ $recipientRole }} — {{ $recipientOrg }}</div>

        <div>
          {{ $type === 'speaker'
              ? 'Pour sa précieuse contribution en qualité d’intervenant(e) lors de l’événement :'
              : 'A participé activement à l’événement organisé au sein de l’ENCG Fès :' }}
        </div>

        <div class="event-box">
          « {{ $activity['title'] ?? 'Événement Associatif' }} »<br>
          <span style="font-size: 10px; font-weight: normal; color: #475569;">
            Le {{ $activity['event_date'] ?? $dateIssued }} · {{ $activity['location'] ?? 'ENCG Fès' }}
          </span>
        </div>
      </div>

      <table class="footer-table">
        <tr>
          <td>
            <div class="sig-line"></div>
            <div class="sig-title">Le Président du Club</div>
            <div class="sig-sub">{{ $club['president_name'] ?? 'Bureau Exécutif' }}</div>
          </td>
          <td>
            @if(!empty($qrBase64))
              <img src="{{ $qrBase64 }}" style="height: 64px; border: 1px solid #cbd5e1; padding: 3px; border-radius: 4px;" alt="QR">
            @endif
            <div style="font-size: 8px; color: #475569; margin-top: 3px;">Réf. Authentique : <strong>{{ $certRef }}</strong></div>
          </td>
          <td>
            <div class="sig-line"></div>
            <div class="sig-title">Service Communication &amp; Direction</div>
            <div class="sig-sub">ENCG Fès — Fait le {{ $dateIssued }}</div>
          </td>
        </tr>
      </table>

      <div class="ref-strip">
        Document officiel vérifiable · ENCG Fès (USMBA) · Service Communication &amp; Vie Associative
      </div>
    </div>
  </div>
</body>
</html>
