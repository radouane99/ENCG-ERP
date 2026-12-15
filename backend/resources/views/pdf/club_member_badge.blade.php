<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Badge Officiel Club — {{ $memberName }}</title>
<style>
  @page { margin: 0; size: 85.6mm 54mm; }
  html, body { margin: 0; padding: 0; width: 85.6mm; height: 54mm; font-family: DejaVu Sans, sans-serif; color: #0f172a; }
  .card {
    width: 85.6mm;
    height: 54mm;
    position: relative;
    background: #ffffff;
    overflow: hidden;
  }
  .top-band {
    height: 13mm;
    background: #0c2340;
    border-bottom: 1.2mm solid #c59b27;
    padding: 2mm 3.5mm;
    color: #ffffff;
  }
  .top-tbl { width: 100%; border-collapse: collapse; }
  .top-tbl td { vertical-align: middle; }
  .school { font-size: 6.2px; font-weight: bold; color: #fde68a; text-transform: uppercase; letter-spacing: 0.4px; }
  .club-nm { font-size: 8.5px; font-weight: bold; color: #ffffff; margin-top: 0.6mm; }
  .body-area { padding: 3mm 3.5mm 2mm 3.5mm; }
  .body-tbl { width: 100%; border-collapse: collapse; }
  .body-tbl td { vertical-align: middle; }
  .role-pill {
    display: inline-block;
    background: #fef3c7;
    color: #92400e;
    border: 0.4px solid #f59e0b;
    padding: 0.8mm 2.4mm;
    border-radius: 3mm;
    font-size: 6.5px;
    font-weight: bold;
    text-transform: uppercase;
    margin-bottom: 1.5mm;
  }
  .member-name { font-size: 11px; font-weight: bold; color: #0c2340; line-height: 1.15; }
  .member-sub { font-size: 6.8px; color: #475569; margin-top: 1.2mm; }
  .qr-box { text-align: center; }
  .qr-box img { width: 19mm; height: 19mm; border: 0.5px solid #cbd5e1; padding: 0.8mm; border-radius: 1.5mm; }
  .qr-ref { font-size: 5.5px; color: #64748b; margin-top: 0.8mm; }
  .bottom-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 6.5mm;
    background: #f8fafc;
    border-top: 0.6px solid #e2e8f0;
    padding: 1.3mm 3.5mm;
    font-size: 5.8px;
    color: #475569;
  }
  .bottom-tbl { width: 100%; border-collapse: collapse; }
</style>
</head>
<body>
  <div class="card">
    <div class="top-band">
      <table class="top-tbl">
        <tr>
          <td style="width: 76%;">
            <div class="school">ENCG Fès (USMBA) · Badge Officiel Vie Associative</div>
            <div class="club-nm">{{ $club['name'] ?? 'Club ENCG Fès' }}</div>
          </td>
          <td style="width: 24%; text-align: right;">
            @if(!empty($clubLogoBase64))
              <img src="{{ $clubLogoBase64 }}" style="height: 8.5mm; max-width: 14mm; object-fit: contain; background: #fff; border-radius: 1.5mm; padding: 0.5mm;" alt="Club">
            @elseif(!empty($encgLogoBase64))
              <img src="{{ $encgLogoBase64 }}" style="height: 8.5mm; background: #fff; border-radius: 1.5mm; padding: 0.5mm;" alt="ENCG">
            @endif
          </td>
        </tr>
      </table>
    </div>

    <div class="body-area">
      <table class="body-tbl">
        <tr>
          <td style="width: 68%; padding-right: 2mm;">
            <div class="role-pill">{{ $memberRole }}</div>
            <div class="member-name">{{ $memberName }}</div>
            <div class="member-sub">
              @if(!empty($memberCne))CNE : <strong>{{ $memberCne }}</strong> · @endif
              Mandat <strong>{{ $academicYear }}</strong>
            </div>
            @if(!empty($club['slogan']))
              <div style="font-size: 6px; color: #64748b; font-style: italic; margin-top: 1.5mm;">« {{ $club['slogan'] }} »</div>
            @endif
          </td>
          <td class="qr-box" style="width: 32%;">
            @if(!empty($qrBase64))
              <img src="{{ $qrBase64 }}" alt="QR">
            @endif
            <div class="qr-ref">{{ $badgeRef }}</div>
          </td>
        </tr>
      </table>
    </div>

    <div class="bottom-bar">
      <table class="bottom-tbl">
        <tr>
          <td><strong>Service Communication &amp; Clubs</strong> · ENCG Fès</td>
          <td style="text-align: right;">Valide : {{ $academicYear }}</td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>
