<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Institution;
use App\Helpers\ArabicGlyphReshaper;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class StaffCardController extends Controller
{
    private function khatamPoints(float $cx, float $cy, float $radius, float $rotDeg = 0.0): string
    {
        $pts = [];
        for ($k = 0; $k < 16; $k++) {
            $r = $k % 2 === 0 ? $radius : $radius * 0.7654;
            $a = deg2rad($rotDeg + $k * 22.5 - 90);
            $pts[] = round($cx + $r * cos($a), 1).','.round($cy + $r * sin($a), 1);
        }

        return implode(' ', $pts);
    }

    /**
     * DomPDF-compatible Moroccan State "Carte Professionnelle" SVG canvas (856x540).
     * Mirrors staffCardArt.ts 1:1 — white PVC, Red & Green diagonal ribbons, Zellige watermark.
     */
    private function buildStaffCardSvg(string $side): string
    {
        $red = '#C1272D';
        $green = '#006233';
        $navy = '#0B1F3F';
        $gold = '#C88A1B';
        $goldLight = '#DFA642';

        $parts = [];
        $parts[] = '<svg xmlns="http://www.w3.org/2000/svg" width="856" height="540" viewBox="0 0 856 540">';
        $parts[] = '<rect x="0" y="0" width="856" height="540" fill="#FFFFFF"/>';

        for ($y = 36; $y < 510; $y += 64) {
            for ($x = 36; $x < 828; $x += 64) {
                $parts[] = '<polygon points="'.$this->khatamPoints($x + 32, $y + 32, 16).'" fill="none" stroke="'.$green.'" stroke-opacity="0.045" stroke-width="0.85"/>';
            }
        }

        $cx = $side === 'recto' ? 540 : 428;
        $cy = $side === 'recto' ? 305 : 270;
        $parts[] = '<circle cx="'.$cx.'" cy="'.$cy.'" r="122" fill="none" stroke="'.$green.'" stroke-opacity="0.075" stroke-width="1.8"/>';
        $parts[] = '<circle cx="'.$cx.'" cy="'.$cy.'" r="112" fill="none" stroke="'.$gold.'" stroke-opacity="0.12" stroke-width="1.1"/>';
        $parts[] = '<polygon points="'.$this->khatamPoints($cx, $cy, 102, 0).'" fill="none" stroke="'.$green.'" stroke-opacity="0.075" stroke-width="1.2"/>';
        $parts[] = '<polygon points="'.$this->khatamPoints($cx, $cy, 102, 22.5).'" fill="none" stroke="'.$red.'" stroke-opacity="0.06" stroke-width="1.1"/>';
        $parts[] = '<polygon points="'.$this->khatamPoints($cx, $cy, 48, 11.25).'" fill="'.$gold.'" fill-opacity="0.045" stroke="'.$gold.'" stroke-opacity="0.14" stroke-width="1"/>';

        if ($side === 'recto') {
            $parts[] = '<polygon points="0,0 132,0 0,132" fill="'.$red.'"/>';
            $parts[] = '<polygon points="132,0 140,0 0,140 0,132" fill="#FFFFFF"/>';
            $parts[] = '<polygon points="140,0 184,0 0,184 0,140" fill="'.$green.'"/>';
            $parts[] = '<polygon points="856,472 856,506 822,540 788,540" fill="'.$green.'" fill-opacity="0.85"/>';
            $parts[] = '<polygon points="856,506 856,540 822,540" fill="'.$red.'"/>';
            $parts[] = '<rect x="14" y="14" width="828" height="512" rx="10" ry="10" fill="none" stroke="'.$navy.'" stroke-opacity="0.15" stroke-width="1.1"/>';
            $parts[] = '<rect x="0" y="106" width="856" height="3" fill="'.$goldLight.'"/>';
            $parts[] = '<rect x="24" y="124" width="168" height="386" rx="12" ry="12" fill="'.$navy.'"/>';
            $parts[] = '<rect x="24" y="124" width="168" height="386" rx="12" ry="12" fill="none" stroke="'.$goldLight.'" stroke-width="2"/>';
        } else {
            $parts[] = '<polygon points="672,0 716,0 856,140 856,184" fill="'.$green.'"/>';
            $parts[] = '<polygon points="716,0 724,0 856,132 856,140" fill="#FFFFFF"/>';
            $parts[] = '<polygon points="724,0 856,0 856,132" fill="'.$red.'"/>';
            $parts[] = '<polygon points="0,356 0,400 140,540 184,540" fill="'.$green.'"/>';
            $parts[] = '<polygon points="0,400 0,408 132,540 140,540" fill="#FFFFFF"/>';
            $parts[] = '<polygon points="0,408 0,540 132,540" fill="'.$red.'"/>';
            $parts[] = '<rect x="16" y="16" width="824" height="508" rx="10" ry="10" fill="none" stroke="'.$navy.'" stroke-opacity="0.18" stroke-width="1.2"/>';
            $parts[] = '<rect x="21" y="21" width="814" height="498" rx="7" ry="7" fill="none" stroke="'.$gold.'" stroke-opacity="0.35" stroke-width="0.85"/>';
            $parts[] = '<rect x="0" y="474" width="856" height="3" fill="'.$goldLight.'"/>';
            $parts[] = '<rect x="0" y="477" width="856" height="63" fill="'.$navy.'"/>';
        }

        $parts[] = '</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode(implode('', $parts));
    }

    /**
     * Export calibrated ISO CR80 (85.6x54mm) or A4 Landscape PDF for Moroccan State Professional Cards
     * without requiring the staff member to exist in the database.
     */
    public function exportBatchPdf(Request $request)
    {
        $validated = $request->validate([
            'cards' => 'required|array|min:1|max:60',
            'cards.*.card_number' => 'required|string|max:64',
            'cards.*.last_name' => 'required|string|max:100',
            'cards.*.first_name' => 'required|string|max:100',
            'cards.*.full_name_ar' => 'nullable|string|max:160',
            'cards.*.cin' => 'nullable|string|max:32',
            'cards.*.som_number' => 'nullable|string|max:40',
            'cards.*.cadre' => 'nullable|string|max:120',
            'cards.*.cadre_ar' => 'nullable|string|max:120',
            'cards.*.service' => 'nullable|string|max:120',
            'cards.*.workplace' => 'nullable|string|max:160',
            'cards.*.valid_until' => 'nullable|string|max:32',
            'cards.*.photo_url' => 'nullable|string|max:2097152',
            'layout' => 'sometimes|in:cr80_duplex,a4_sheet',
        ]);

        $layout = $validated['layout'] ?? 'cr80_duplex';
        $institution = Institution::find($request->user()->institution_id ?? 1);
        $stamp = $institution?->settings['director_stamp'] ?? [];

        $toDataUri = function (?string $diskPath): ?string {
            if (! $diskPath || ! Storage::disk('public')->exists($diskPath)) {
                return null;
            }
            $raw = Storage::disk('public')->get($diskPath);
            $ext = strtolower(pathinfo($diskPath, PATHINFO_EXTENSION)) ?: 'png';
            $mime = $ext === 'jpg' ? 'image/jpeg' : "image/{$ext}";

            return "data:{$mime};base64,".base64_encode($raw);
        };

        $publicFileDataUri = function (string $filename, string $mime): ?string {
            $full = public_path($filename);
            if (! is_file($full)) {
                return null;
            }

            return "data:{$mime};base64,".base64_encode((string) file_get_contents($full));
        };

        $cards = collect($validated['cards'])->map(function (array $item) {
            $last = strtoupper(trim($item['last_name']));
            $first = strtoupper(trim($item['first_name']));
            $cardNumber = trim($item['card_number']);
            $som = trim((string) ($item['som_number'] ?? '—')) ?: '—';
            $cin = strtoupper(trim((string) ($item['cin'] ?? '—'))) ?: '—';
            $qrPayload = "ENCG-FES|PRO|{$cardNumber}|SOM:{$som}|CIN:{$cin}";

            $qrDataUri = null;
            try {
                $svg = (string) QrCode::format('svg')->size(100)->margin(0)->generate($qrPayload);
                if ($svg !== '') {
                    $qrDataUri = 'data:image/svg+xml;base64,'.base64_encode($svg);
                }
            } catch (\Throwable) {
                $qrDataUri = null;
            }

            $photoDataUri = null;
            $rawPhoto = $item['photo_url'] ?? null;
            if (is_string($rawPhoto) && str_starts_with($rawPhoto, 'data:image/')) {
                $photoDataUri = $rawPhoto;
            }

            $fullNameAr = trim((string) ($item['full_name_ar'] ?? ''));
            $cadreAr = trim((string) ($item['cadre_ar'] ?? ''));

            return [
                'card_number' => $cardNumber,
                'full_name' => trim($last.' '.$first),
                'full_name_ar_pdf' => $fullNameAr !== '' ? ArabicGlyphReshaper::reshape($fullNameAr) : '',
                'initials' => substr($last, 0, 1).substr($first, 0, 1),
                'cin' => $cin,
                'som_number' => $som,
                'cadre' => trim((string) ($item['cadre'] ?? 'Administrateur')) ?: 'Administrateur',
                'cadre_ar_pdf' => $cadreAr !== '' ? ArabicGlyphReshaper::reshape($cadreAr) : '',
                'service' => trim((string) ($item['service'] ?? 'Administration Générale')) ?: 'Administration Générale',
                'workplace' => trim((string) ($item['workplace'] ?? 'ENCG Fès — USMBA')) ?: 'ENCG Fès — USMBA',
                'valid_until' => trim((string) ($item['valid_until'] ?? '31/12/2027')) ?: '31/12/2027',
                'photo_data_uri' => $photoDataUri,
                'qr_data_uri' => $qrDataUri,
            ];
        })->values()->all();

        $faces = [];
        foreach ($cards as $cardItem) {
            $faces[] = ['side' => 'recto', 'card' => $cardItem];
            $faces[] = ['side' => 'verso', 'card' => $cardItem];
        }

        $pdf = Pdf::loadView('pdf.staff-cards-sheet', [
            'cards' => $cards,
            'faces' => $faces,
            'layout' => $layout,
            'mesrsiDataUri' => $publicFileDataUri('logo-mesrsi.jpg', 'image/jpeg'),
            'encgDataUri' => $publicFileDataUri('logo-encg.png', 'image/png'),
            'rectoBgSvg' => $this->buildStaffCardSvg('recto'),
            'versoBgSvg' => $this->buildStaffCardSvg('verso'),
            'arTitle' => ArabicGlyphReshaper::reshape('البطاقة المهنية'),
            'arCadreLabel' => ArabicGlyphReshaper::reshape('الإطار'),
            'arNoticeLine1' => ArabicGlyphReshaper::reshape('يُرجى من السلطات المدنية وأعوان القوة العمومية'),
            'arNoticeLine2' => ArabicGlyphReshaper::reshape('تقديم يد المساعدة لحامل هذه البطاقة في كل ما يتعلق بمزاولة مهامه.'),
            'stampDataUri' => $toDataUri($stamp['stamp_path'] ?? null),
            'signatureDataUri' => $toDataUri($stamp['signature_path'] ?? null),
            'directorTitle' => $stamp['director_title'] ?? 'Le Directeur',
            'directorName' => $stamp['director_name'] ?? 'Pr. EDDAKIR ABDELLATIF',
        ]);

        if ($layout === 'cr80_duplex') {
            $pdf->setPaper([0, 0, 242.65, 151.94]);
        } else {
            $pdf->setPaper('a4', 'landscape');
        }

        $filename = $layout === 'cr80_duplex'
            ? 'cartes-pro-cr80-paysage.pdf'
            : 'planche-a4-cartes-pro.pdf';

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }
}
