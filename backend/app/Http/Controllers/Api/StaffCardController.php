<?php

namespace App\Http\Controllers\Api;

use App\Helpers\ArabicGlyphReshaper;
use App\Http\Controllers\Controller;
use App\Mail\StaffCardReadyMail;
use App\Mail\StaffCardSubmissionReceiptMail;
use App\Models\Institution;
use App\Models\User;
use App\Notifications\NewStaffCardSubmissionAdminNotification;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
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

    private function diamondPoints(float $cx, float $cy, float $rx, ?float $ry = null): string
    {
        $ry ??= $rx;

        return round($cx, 1).','.round($cy - $ry, 1).' '.round($cx + $rx, 1).','.round($cy, 1).' '
            .round($cx, 1).','.round($cy + $ry, 1).' '.round($cx - $rx, 1).','.round($cy, 1);
    }

    /**
     * DomPDF-compatible modern Moroccan State & Fassi Zellige "Carte Professionnelle" SVG canvas (856x540).
     * Mirrors staffCardArt.ts 1:1 — white PVC, Red & Green diagonal ribbons, Fassi Zellige frieze, Bleu de Fes ribbon.
     */
    private function buildStaffCardSvg(string $side): string
    {
        $red = '#C1272D';
        $green = '#006233';
        $navy = '#0B1F3F';
        $ribbon = '#0F3061';
        $blue = '#133A72';
        $teal = '#2A7B76';
        $gold = '#C88A1B';
        $goldLight = '#DFA642';

        $frieze = function (float $topY, float $h) use ($navy, $blue, $teal, $red, $goldLight): string {
            $out = '<rect x="0" y="'.$topY.'" width="856" height="'.$h.'" fill="'.$navy.'"/>';
            $tile = $h * 2.1;
            $cy = $topY + $h / 2;
            $palette = [$goldLight, $teal, $blue, $red];
            $i = 0;
            for ($x = 0; $x < 856 + $tile; $x += $tile) {
                $cx = $x + $tile / 2;
                $out .= '<polygon points="'.$this->diamondPoints($x, $cy, $h * 0.32, $h * 0.36).'" fill="#FFFFFF" fill-opacity="0.92"/>';
                $out .= '<polygon points="'.$this->diamondPoints($x, $cy, $h * 0.14, $h * 0.16).'" fill="'.$navy.'"/>';
                $out .= '<polygon points="'.$this->khatamPoints($cx, $cy, $h * 0.43).'" fill="'.$palette[$i % 4].'" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="0.65"/>';
                $out .= '<circle cx="'.round($cx, 1).'" cy="'.round($cy, 1).'" r="'.round($h * 0.1, 1).'" fill="#FFFFFF"/>';
                $i++;
            }

            return $out;
        };

        $parts = [];
        $parts[] = '<svg xmlns="http://www.w3.org/2000/svg" width="856" height="540" viewBox="0 0 856 540">';
        $parts[] = '<rect x="0" y="0" width="856" height="540" fill="#FFFFFF"/>';

        $yStart = $side === 'recto' ? 142 : 24;
        $yEnd = $side === 'recto' ? 514 : 472;
        $xStart = $side === 'recto' ? 204 : 24;
        for ($y = $yStart; $y < $yEnd; $y += 56) {
            for ($x = $xStart; $x < 832; $x += 56) {
                $parts[] = '<polygon points="'.$this->khatamPoints($x + 28, $y + 28, 16).'" fill="none" stroke="'.$blue.'" stroke-opacity="0.055" stroke-width="0.85"/>';
                $parts[] = '<polygon points="'.$this->diamondPoints($x, $y, 4.2).'" fill="none" stroke="'.$gold.'" stroke-opacity="0.11" stroke-width="0.75"/>';
            }
        }

        $cx = $side === 'recto' ? 600 : 428;
        $cy = $side === 'recto' ? 328 : 254;
        $parts[] = '<circle cx="'.$cx.'" cy="'.$cy.'" r="124" fill="none" stroke="'.$teal.'" stroke-opacity="0.08" stroke-width="1.8"/>';
        $parts[] = '<circle cx="'.$cx.'" cy="'.$cy.'" r="114" fill="none" stroke="'.$gold.'" stroke-opacity="0.14" stroke-width="1.1"/>';
        $parts[] = '<polygon points="'.$this->khatamPoints($cx, $cy, 102, 0).'" fill="none" stroke="'.$blue.'" stroke-opacity="0.08" stroke-width="1.2"/>';
        $parts[] = '<polygon points="'.$this->khatamPoints($cx, $cy, 102, 22.5).'" fill="none" stroke="'.$teal.'" stroke-opacity="0.07" stroke-width="1.1"/>';
        $parts[] = '<polygon points="'.$this->khatamPoints($cx, $cy, 48, 11.25).'" fill="'.$gold.'" fill-opacity="0.05" stroke="'.$gold.'" stroke-opacity="0.16" stroke-width="1"/>';

        if ($side === 'recto') {
            $parts[] = $frieze(528, 12);
            $parts[] = '<rect x="0" y="525.5" width="856" height="2.5" fill="'.$goldLight.'"/>';
            $parts[] = '<polygon points="0,0 92,0 0,92" fill="'.$red.'"/>';
            $parts[] = '<polygon points="92,0 99,0 0,99 0,92" fill="#FFFFFF"/>';
            $parts[] = '<polygon points="99,0 134,0 0,134 0,99" fill="'.$green.'"/>';
            $parts[] = '<polygon points="856,482 856,510 826,540 798,540" fill="'.$green.'"/>';
            $parts[] = '<polygon points="856,510 856,540 826,540" fill="'.$red.'"/>';
            $parts[] = '<rect x="0" y="100" width="856" height="36" fill="'.$ribbon.'"/>';
            $parts[] = '<rect x="0" y="136" width="856" height="3" fill="'.$goldLight.'"/>';
            for ($x = 22; $x < 856; $x += 40) {
                $parts[] = '<polygon points="'.$this->khatamPoints($x, 118, 10.5).'" fill="none" stroke="'.$goldLight.'" stroke-opacity="0.16" stroke-width="0.8"/>';
            }
            $parts[] = '<rect x="24" y="152" width="168" height="362" rx="12" ry="12" fill="'.$navy.'"/>';
            for ($y = 174; $y <= 494; $y += 34) {
                for ($x = 44; $x <= 174; $x += 34) {
                    $parts[] = '<polygon points="'.$this->khatamPoints($x, $y, 10.5).'" fill="none" stroke="'.$goldLight.'" stroke-opacity="0.14" stroke-width="0.8"/>';
                }
            }
            $parts[] = '<rect x="24" y="152" width="168" height="362" rx="12" ry="12" fill="none" stroke="'.$goldLight.'" stroke-width="2"/>';
            $parts[] = '<rect x="204" y="152" width="634" height="362" rx="10" ry="10" fill="none" stroke="'.$blue.'" stroke-opacity="0.15" stroke-width="1.1"/>';
            $parts[] = '<rect x="208" y="156" width="626" height="354" rx="7" ry="7" fill="none" stroke="'.$gold.'" stroke-opacity="0.28" stroke-width="0.8"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(214, 162, 5.2).'" fill="'.$gold.'" fill-opacity="0.72"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(828, 162, 5.2).'" fill="'.$teal.'" fill-opacity="0.72"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(214, 504, 5.2).'" fill="'.$teal.'" fill-opacity="0.72"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(828, 504, 5.2).'" fill="'.$gold.'" fill-opacity="0.72"/>';
        } else {
            $parts[] = $frieze(0, 12);
            $parts[] = '<rect x="0" y="12" width="856" height="2.5" fill="'.$goldLight.'"/>';
            $parts[] = '<polygon points="718,0 752,0 856,104 856,138" fill="'.$green.'"/>';
            $parts[] = '<polygon points="752,0 759,0 856,97 856,104" fill="#FFFFFF"/>';
            $parts[] = '<polygon points="759,0 856,0 856,97" fill="'.$red.'"/>';
            $parts[] = '<polygon points="0,382 0,416 124,540 158,540" fill="'.$green.'"/>';
            $parts[] = '<polygon points="0,416 0,423 117,540 124,540" fill="#FFFFFF"/>';
            $parts[] = '<polygon points="0,423 0,540 117,540" fill="'.$red.'"/>';
            $parts[] = '<rect x="18" y="24" width="820" height="446" rx="10" ry="10" fill="none" stroke="'.$blue.'" stroke-opacity="0.15" stroke-width="1.1"/>';
            $parts[] = '<rect x="23" y="29" width="810" height="436" rx="7" ry="7" fill="none" stroke="'.$gold.'" stroke-opacity="0.28" stroke-width="0.85"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(29, 35, 5.2).'" fill="'.$gold.'" fill-opacity="0.72"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(827, 35, 5.2).'" fill="'.$teal.'" fill-opacity="0.72"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(29, 459, 5.2).'" fill="'.$teal.'" fill-opacity="0.72"/>';
            $parts[] = '<polygon points="'.$this->khatamPoints(827, 459, 5.2).'" fill="'.$gold.'" fill-opacity="0.72"/>';
            $parts[] = '<rect x="0" y="484" width="856" height="3" fill="'.$goldLight.'"/>';
            $parts[] = '<rect x="0" y="487" width="856" height="53" fill="'.$navy.'"/>';
        }

        $parts[] = '</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode(implode('', $parts));
    }

    private function buildDefaultStampSvgDataUri(): string
    {
        $navy = '#133A72';
        $gold = '#C88A1B';
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">'
            .'<circle cx="60" cy="60" r="56" fill="#FFFFFF" stroke="'.$navy.'" stroke-width="2.6"/>'
            .'<circle cx="60" cy="60" r="49" fill="none" stroke="'.$navy.'" stroke-width="1" stroke-dasharray="3 2"/>'
            .'<circle cx="60" cy="60" r="34" fill="none" stroke="'.$gold.'" stroke-width="1.2"/>'
            .'<polygon points="'.$this->khatamPoints(60, 60, 14).'" fill="none" stroke="'.$navy.'" stroke-opacity="0.2" stroke-width="1.1"/>'
            .'<text x="60" y="34" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="6.4" font-weight="bold" fill="'.$navy.'" letter-spacing="0.8">MAROC</text>'
            .'<text x="60" y="57" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="11.2" font-weight="bold" fill="'.$navy.'" letter-spacing="0.6">ENCG FÈS</text>'
            .'<text x="60" y="69" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="7.4" font-weight="bold" fill="'.$gold.'" letter-spacing="1.0">DIRECTION</text>'
            .'<text x="60" y="89" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="6.4" font-weight="bold" fill="'.$navy.'" letter-spacing="1.0">USMBA</text>'
            .'</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    private function buildDefaultSignatureSvgDataUri(): string
    {
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="44" viewBox="0 0 180 44">'
            .'<path d="M12,31 C22,10 30,8 34,26 C37,37 44,12 56,16 C64,19 60,31 70,29 C82,26 88,12 96,17 C103,21 98,30 112,26 C125,22 135,14 146,19 C153,22 158,28 168,23" fill="none" stroke="#0B1F3F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
            .'<path d="M24,35 C58,32 104,31 158,34" fill="none" stroke="#133A72" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.75"/>'
            .'</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    private function buildCode128SvgDataUri(string $text): ?string
    {
        $patterns = [
            '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
            '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
            '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
            '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
            '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
            '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
            '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
            '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
            '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
            '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
            '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
        ];
        $clean = preg_replace('/[^\x20-\x7E]/', '', $text) ?: 'ENCG-PRO';
        $codes = [104]; // Start B
        $checksum = 104;
        $len = strlen($clean);
        for ($i = 0; $i < $len; $i++) {
            $val = ord($clean[$i]) - 32;
            $codes[] = $val;
            $checksum += $val * ($i + 1);
        }
        $codes[] = $checksum % 103;
        $codes[] = 106; // Stop

        $x = 4;
        $rects = '';
        foreach ($codes as $code) {
            $p = $patterns[$code] ?? '';
            $pLen = strlen($p);
            for ($j = 0; $j < $pLen; $j++) {
                $w = (int) $p[$j];
                if ($j % 2 === 0) {
                    $rects .= '<rect x="'.$x.'" y="0" width="'.$w.'" height="22" fill="#0B1F3F"/>';
                }
                $x += $w;
            }
        }
        $totalW = $x + 4;
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'.$totalW.'" height="22" viewBox="0 0 '.$totalW.' 22">'
            .'<rect x="0" y="0" width="'.$totalW.'" height="22" fill="#FFFFFF"/>'.$rects.'</svg>';

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    public static function computeVerificationSig(string $cardNumber, string $som, string $cin): string
    {
        return substr(
            hash_hmac('sha256', "PRO|{$cardNumber}|{$som}|{$cin}", (string) config('app.key', 'encg-fes-key')),
            0,
            16
        );
    }

    public static function maskHolderName(string $last, string $first): string
    {
        $maskWord = static function (string $word): string {
            $w = trim($word);
            if ($w === '') {
                return '';
            }

            return mb_substr($w, 0, 1).'***';
        };

        return trim($maskWord($last).' '.$maskWord($first)) ?: 'A***';
    }

    private function ensureFormToken(Institution $institution): string
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $token = (string) ($settings['staff_card_form_token'] ?? '');
        if ($token === '') {
            $token = bin2hex(random_bytes(16));
            $settings['staff_card_form_token'] = $token;
            $institution->settings = $settings;
            $institution->save();
        }

        return $token;
    }

    public function submissions(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1);
        if (! $institution) {
            return response()->json(['success' => false, 'message' => 'Établissement introuvable.'], 404);
        }
        $token = $this->ensureFormToken($institution);
        $rawList = $institution->settings['staff_card_submissions'] ?? [];
        $decrypted = [];
        if (is_array($rawList)) {
            foreach ($rawList as $item) {
                if (! is_array($item)) {
                    continue;
                }
                if (! empty($item['encrypted_payload']) && is_string($item['encrypted_payload'])) {
                    try {
                        $decoded = json_decode(Crypt::decryptString($item['encrypted_payload']), true);
                        if (is_array($decoded)) {
                            $decrypted[] = array_merge($decoded, [
                                'id' => $item['id'] ?? ($decoded['id'] ?? ''),
                                'submitted_at' => $item['submitted_at'] ?? ($decoded['submitted_at'] ?? null),
                                'encrypted' => true,
                            ]);
                        }
                    } catch (\Throwable) {
                        // skip corrupted encrypted entry
                    }
                } else {
                    $decrypted[] = $item;
                }
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'form_token' => $token,
                'submissions' => $decrypted,
            ],
        ]);
    }

    public function rotateFormToken(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1);
        if (! $institution) {
            return response()->json(['success' => false, 'message' => 'Établissement introuvable.'], 404);
        }
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $token = bin2hex(random_bytes(16));
        $settings['staff_card_form_token'] = $token;
        $institution->settings = $settings;
        $institution->save();

        return response()->json([
            'success' => true,
            'data' => ['form_token' => $token],
        ]);
    }

    public function deleteSubmission(Request $request, string $submissionId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1);
        if (! $institution) {
            return response()->json(['success' => false, 'message' => 'Établissement introuvable.'], 404);
        }
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['staff_card_submissions'] ?? null) ? $settings['staff_card_submissions'] : [];
        $settings['staff_card_submissions'] = array_values(array_filter(
            $list,
            fn ($item) => (string) ($item['id'] ?? '') !== $submissionId
        ));
        $institution->settings = $settings;
        $institution->save();

        return response()->json(['success' => true]);
    }

    public function publicFormMeta(string $token)
    {
        $institution = Institution::first();
        $expected = (string) ($institution?->settings['staff_card_form_token'] ?? '');
        if ($expected === '' || ! hash_equals($expected, trim($token))) {
            return response()->json(['success' => false, 'valid' => false, 'message' => 'Lien de formulaire invalide ou expiré.'], 404);
        }

        $ttlSeconds = 600; // 10 minutes security session
        $expiresAt = time() + $ttlSeconds;
        $sessionTicket = Crypt::encryptString(json_encode([
            'th' => hash('sha256', $expected),
            'exp' => $expiresAt,
            'nonce' => bin2hex(random_bytes(12)),
        ]));

        return response()->json([
            'success' => true,
            'valid' => true,
            'data' => [
                'institution' => $institution->name ?? 'ENCG Fès — USMBA',
                'session_ticket' => $sessionTicket,
                'expires_in' => $ttlSeconds,
                'expires_at' => now()->addSeconds($ttlSeconds)->toIso8601String(),
                'encryption' => 'AES-256-CBC',
            ],
        ]);
    }

    public static function computeIdentityHash(string $kind, string $value): string
    {
        $normalized = strtoupper(preg_replace('/\s+/', '', trim($value)) ?? '');
        if ($normalized === '' || $normalized === '—' || $normalized === '-') {
            return '';
        }

        return hash_hmac('sha256', "{$kind}|{$normalized}", (string) config('app.key', 'encg-fes-key'));
    }

    /**
     * Check whether a CIN or SOM/DRPP already has an active/suspended card in registry or a pending submission.
     *
     * @return array{exists: bool, reason: ?string, card_number: ?string}
     */
    private function findDuplicateForIdentity(Institution $institution, string $cin, string $som): array
    {
        $cinHash = self::computeIdentityHash('CIN', $cin);
        $somHash = self::computeIdentityHash('SOM', $som);
        $settings = is_array($institution->settings) ? $institution->settings : [];

        $registry = is_array($settings['staff_cards_registry'] ?? null) ? $settings['staff_cards_registry'] : [];
        foreach ($registry as $cardNum => $entry) {
            if (! is_array($entry)) {
                continue;
            }
            $status = (string) ($entry['status'] ?? 'active');
            if (! in_array($status, ['active', 'suspended'], true)) {
                continue; // allow renewal if previous card was revoked or expired
            }
            $matchCin = $cinHash !== '' && ! empty($entry['cin_hash']) && hash_equals((string) $entry['cin_hash'], $cinHash);
            $matchSom = $somHash !== '' && ! empty($entry['som_hash']) && hash_equals((string) $entry['som_hash'], $somHash);
            if ($matchCin || $matchSom) {
                return [
                    'exists' => true,
                    'reason' => 'card_active',
                    'card_number' => (string) ($entry['card_number'] ?? $cardNum),
                ];
            }
        }

        $submissions = is_array($settings['staff_card_submissions'] ?? null) ? $settings['staff_card_submissions'] : [];
        foreach ($submissions as $sub) {
            if (! is_array($sub)) {
                continue;
            }
            $matchCin = $cinHash !== '' && ! empty($sub['cin_hash']) && hash_equals((string) $sub['cin_hash'], $cinHash);
            $matchSom = $somHash !== '' && ! empty($sub['som_hash']) && hash_equals((string) $sub['som_hash'], $somHash);
            if ($matchCin || $matchSom) {
                return [
                    'exists' => true,
                    'reason' => 'submission_pending',
                    'card_number' => null,
                ];
            }
        }

        return ['exists' => false, 'reason' => null, 'card_number' => null];
    }

    public function checkPublicDuplicate(Request $request, string $token)
    {
        $institution = Institution::first();
        $expected = (string) ($institution?->settings['staff_card_form_token'] ?? '');
        if (! $institution || $expected === '' || ! hash_equals($expected, trim($token))) {
            return response()->json(['success' => false, 'message' => 'Lien invalide.'], 404);
        }

        $cin = (string) $request->input('cin', '');
        $som = (string) $request->input('som_number', '');
        $dup = $this->findDuplicateForIdentity($institution, $cin, $som);

        return response()->json([
            'success' => true,
            'data' => $dup,
        ]);
    }

    public function submitPublicForm(Request $request, string $token)
    {
        $institution = Institution::first();
        $expected = (string) ($institution?->settings['staff_card_form_token'] ?? '');
        if (! $institution || $expected === '' || ! hash_equals($expected, trim($token))) {
            return response()->json(['success' => false, 'message' => 'Lien de formulaire invalide ou expiré.'], 404);
        }

        $ticketRaw = (string) $request->input('session_ticket', '');
        if ($ticketRaw === '') {
            return response()->json(['success' => false, 'code' => 'SESSION_REQUIRED', 'message' => 'Session sécurisée manquante. Veuillez recharger la page.'], 401);
        }

        try {
            $ticket = json_decode(Crypt::decryptString($ticketRaw), true);
        } catch (\Throwable) {
            return response()->json(['success' => false, 'code' => 'SESSION_INVALID', 'message' => 'Jeton de session invalide.'], 401);
        }

        if (! is_array($ticket) || ! hash_equals(hash('sha256', $expected), (string) ($ticket['th'] ?? ''))) {
            return response()->json(['success' => false, 'code' => 'SESSION_INVALID', 'message' => 'Jeton de session non autorisé.'], 401);
        }

        if ((int) ($ticket['exp'] ?? 0) < time()) {
            return response()->json([
                'success' => false,
                'code' => 'SESSION_EXPIRED',
                'message' => 'Session expirée (délai de sécurité de 10 minutes dépassé). Veuillez ouvrir une nouvelle session.',
            ], 410);
        }

        $validated = $request->validate([
            'last_name' => 'required|string|max:100',
            'first_name' => 'required|string|max:100',
            'full_name_ar' => 'nullable|string|max:160',
            'cin' => 'required|string|max:32',
            'som_number' => 'required|string|max:40',
            'cadre' => 'required|string|max:120',
            'cadre_ar' => 'nullable|string|max:120',
            'service' => 'required|string|max:120',
            'workplace' => 'nullable|string|max:160',
            'email' => 'nullable|email|max:150',
            'phone' => 'nullable|string|max:40',
            'photo_url' => ['nullable', 'string', 'max:2097152', 'regex:/^data:image\/(jpeg|jpg|png|webp);base64,/i'],
        ]);

        $som = trim($validated['som_number']);
        $cin = strtoupper(trim($validated['cin']));
        $dup = $this->findDuplicateForIdentity($institution, $cin, $som);
        if ($dup['exists']) {
            $msg = $dup['reason'] === 'card_active'
                ? 'Doublon détecté : une carte professionnelle active existe déjà pour ce C.I.N ou N° SOM / DRPP ('.$dup['card_number'].').'
                : 'Doublon détecté : un dossier en attente existe déjà pour ce C.I.N ou N° SOM / DRPP.';

            return response()->json([
                'success' => false,
                'code' => $dup['reason'] === 'card_active' ? 'DUPLICATE_CARD' : 'DUPLICATE_SUBMISSION',
                'message' => $msg,
                'data' => $dup,
            ], 409);
        }

        $nonce = (string) ($ticket['nonce'] ?? '');
        if ($nonce === '' || ! Cache::add("staff_intake_nonce:{$nonce}", 1, 660)) {
            return response()->json([
                'success' => false,
                'code' => 'SESSION_REPLAY',
                'message' => 'Cette session a déjà été utilisée. Veuillez ouvrir une nouvelle session.',
            ], 409);
        }

        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['staff_card_submissions'] ?? null) ? $settings['staff_card_submissions'] : [];

        $cinHash = self::computeIdentityHash('CIN', $cin);
        $somHash = self::computeIdentityHash('SOM', $som);
        $dedupHash = hash_hmac('sha256', "{$cin}|{$som}", (string) config('app.key', 'encg-fes-key'));
        $id = 'sub-'.bin2hex(random_bytes(6));
        $submittedAt = now()->toIso8601String();

        $sensitivePayload = [
            'id' => $id,
            'last_name' => strtoupper(trim($validated['last_name'])),
            'first_name' => strtoupper(trim($validated['first_name'])),
            'full_name_ar' => trim((string) ($validated['full_name_ar'] ?? '')),
            'cin' => $cin,
            'som_number' => $som,
            'cadre' => trim($validated['cadre']),
            'cadre_ar' => trim((string) ($validated['cadre_ar'] ?? '')),
            'service' => trim($validated['service']),
            'workplace' => trim((string) ($validated['workplace'] ?? 'ENCG Fès — USMBA')) ?: 'ENCG Fès — USMBA',
            'email' => trim((string) ($validated['email'] ?? '')),
            'phone' => trim((string) ($validated['phone'] ?? '')),
            'photo_url' => $validated['photo_url'] ?? null,
            'submitted_at' => $submittedAt,
        ];

        $storedRecord = [
            'id' => $id,
            'dedup_hash' => $dedupHash,
            'cin_hash' => $cinHash,
            'som_hash' => $somHash,
            'encrypted_payload' => Crypt::encryptString(json_encode($sensitivePayload)),
            'submitted_at' => $submittedAt,
        ];

        array_unshift($list, $storedRecord);
        $settings['staff_card_submissions'] = array_slice($list, 0, 200);
        $institution->settings = $settings;
        $institution->save();

        // Notify Admin / Super-Admin users inside the platform notification bell
        try {
            $admins = User::whereHas('roles', function ($q) {
                $q->whereIn('name', [
                    'super-admin', 'super_admin', 'admin', 'institution-admin',
                    'institution_admin', 'director', 'scolarite-admin', 'rh-admin',
                ]);
            })->get();

            if ($admins->isEmpty()) {
                $fallback = User::whereIn('role', ['super_admin', 'super-admin', 'admin', 'director'])->get();
                $admins = $fallback;
            }

            if ($admins->isNotEmpty()) {
                Notification::send($admins, new NewStaffCardSubmissionAdminNotification(
                    submissionId: $id,
                    fullName: trim($sensitivePayload['last_name'].' '.$sensitivePayload['first_name']),
                    cadre: $sensitivePayload['cadre'],
                    service: $sensitivePayload['service'],
                    hasPhoto: ! empty($sensitivePayload['photo_url']),
                ));
            }
        } catch (\Throwable) {
            // In-app notification failure must never block submission
        }

        if (! empty($sensitivePayload['email'])) {
            try {
                Mail::to($sensitivePayload['email'])->send(new StaffCardSubmissionReceiptMail(
                    fullName: trim($sensitivePayload['last_name'].' '.$sensitivePayload['first_name']),
                    submissionRef: $id,
                    cadre: $sensitivePayload['cadre'],
                    service: $sensitivePayload['service'],
                    submittedAt: now()->format('d/m/Y H:i'),
                ));
            } catch (\Throwable) {
                // Email transport failure must never block submission persistence
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Votre fiche et votre photo ont été chiffrées (AES-256) et transmises à l’administration ENCG Fès.',
            'data' => ['id' => $id, 'submitted_at' => $submittedAt],
        ], 201);
    }

    public function notifyCardReady(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email|max:150',
            'full_name' => 'required|string|max:160',
            'card_number' => 'required|string|max:64',
            'cadre' => 'nullable|string|max:120',
            'pickup_location' => 'nullable|string|max:200',
        ]);

        try {
            Mail::to($validated['email'])->send(new StaffCardReadyMail(
                fullName: trim($validated['full_name']),
                cardNumber: trim($validated['card_number']),
                cadre: trim((string) ($validated['cadre'] ?? 'Personnel ENCG Fès')) ?: 'Personnel ENCG Fès',
                pickupLocation: trim((string) ($validated['pickup_location'] ?? 'Secrétariat Général / Bureau des Ressources Humaines — ENCG Fès'))
                    ?: 'Secrétariat Général / Bureau des Ressources Humaines — ENCG Fès',
            ));
        } catch (\Throwable $e) {
            Log::error('Staff card ready notification email failed', [
                'email' => $validated['email'],
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => config('app.debug')
                    ? 'Erreur lors de l’envoi de l’email de notification : '.$e->getMessage()
                    : 'Impossible d’envoyer l’email de notification pour le moment. Veuillez réessayer.',
            ], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Avis de retrait envoyé par email à '.$validated['email'].'.',
        ]);
    }

    public function downloadQrPosterPdf(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1);
        if (! $institution) {
            return response()->json(['success' => false, 'message' => 'Établissement introuvable.'], 404);
        }
        $token = $this->ensureFormToken($institution);
        $origin = rtrim((string) ($request->query('origin') ?: config('app.url', 'https://encg.usmba.ac.ma')), '/');
        if (! preg_match('#^https?://[a-zA-Z0-9.\-:]+$#', $origin)) {
            $origin = rtrim((string) config('app.url', 'https://encg.usmba.ac.ma'), '/');
        }
        $publicFormUrl = "{$origin}/carte-pro/demande/".rawurlencode($token);

        $qrDataUri = null;
        try {
            $svg = (string) QrCode::format('svg')->size(260)->margin(1)->generate($publicFormUrl);
            if ($svg !== '') {
                $qrDataUri = 'data:image/svg+xml;base64,'.base64_encode($svg);
            }
        } catch (\Throwable) {
            $qrDataUri = null;
        }

        $publicFileDataUri = function (string $filename, string $mime): ?string {
            $full = public_path($filename);
            if (! is_file($full)) {
                return null;
            }

            return "data:{$mime};base64,".base64_encode((string) file_get_contents($full));
        };

        $stamp = $institution->settings['director_stamp'] ?? [];
        $toDataUri = function (?string $diskPath): ?string {
            if (! $diskPath || ! Storage::disk('public')->exists($diskPath)) {
                return null;
            }
            $raw = Storage::disk('public')->get($diskPath);
            $ext = strtolower(pathinfo($diskPath, PATHINFO_EXTENSION)) ?: 'png';
            $mime = $ext === 'jpg' ? 'image/jpeg' : "image/{$ext}";

            return "data:{$mime};base64,".base64_encode($raw);
        };

        // Build crisp 4-color Fassi Zellige horizontal mosaic frieze SVG for the A4 poster
        $friezeParts = ['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="14" viewBox="0 0 800 14"><rect x="0" y="0" width="800" height="14" fill="#0B1F3F"/>'];
        $palette = ['#DFA642', '#2A7B76', '#133A72', '#C1272D'];
        $tile = 28;
        $idx = 0;
        for ($x = 0; $x < 800 + $tile; $x += $tile) {
            $cx = $x + $tile / 2;
            $friezeParts[] = '<polygon points="'.$this->diamondPoints($x, 7, 4.2, 4.8).'" fill="#FFFFFF" fill-opacity="0.9"/>';
            $friezeParts[] = '<polygon points="'.$this->khatamPoints($cx, 7, 5.6).'" fill="'.$palette[$idx % 4].'" stroke="#FFFFFF" stroke-width="0.65"/>';
            $friezeParts[] = '<circle cx="'.round($cx, 1).'" cy="7" r="1.4" fill="#FFFFFF"/>';
            $idx++;
        }
        $friezeParts[] = '</svg>';
        $posterFriezeSvg = 'data:image/svg+xml;base64,'.base64_encode(implode('', $friezeParts));

        $pdf = Pdf::loadView('pdf.staff-card-qr-poster', [
            'publicFormUrl' => $publicFormUrl,
            'qrDataUri' => $qrDataUri,
            'mesrsiDataUri' => $publicFileDataUri('logo-mesrsi.png', 'image/png'),
            'encgDataUri' => $publicFileDataUri('logo-encg.png', 'image/png'),
            'posterFriezeSvg' => $posterFriezeSvg,
            'arBannerSub' => ArabicGlyphReshaper::reshape('حملة إصدار البطاقات المهنية — الموظفون والأطر الإدارية والتقنية'),
            'arHeadline' => ArabicGlyphReshaper::reshape('امسح رمز الاستجابة السريعة لإرسال معلوماتك وصورتك الشخصية'),
            'stampDataUri' => $toDataUri($stamp['stamp_path'] ?? null) ?? $this->buildDefaultStampSvgDataUri(),
            'signatureDataUri' => $toDataUri($stamp['signature_path'] ?? null) ?? $this->buildDefaultSignatureSvgDataUri(),
            'directorTitle' => $stamp['director_title'] ?? 'Le Directeur',
            'directorName' => $stamp['director_name'] ?? 'Pr. EDDAKIR ABDELLATIF',
            'issuedDate' => now()->format('d/m/Y'),
        ])->setPaper('a4', 'portrait');

        return response($pdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="affiche-a4-qr-cartes-pro-encg.pdf"',
        ]);
    }

    public function downloadExcelTemplate()
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Personnel ENCG Fes');

        $headers = ['nom', 'prenom', 'nom_ar', 'cin', 'som', 'cadre', 'cadre_ar', 'service', 'valid_until'];
        $sheet->fromArray($headers, null, 'A1');

        $sheet->getStyle('A1:I1')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '0B1F3F']],
        ]);

        $year = (int) date('Y');
        $sheet->fromArray([
            ['BENALI', 'KARIM', 'بنعلي كريم', 'CD458912', '1842930', 'Administrateur 2ème Grade', 'متصرف من الدرجة الثانية', 'Service de la Scolarité', '31/12/'.($year + 2)],
            ['EL-ASRI', 'RADOUANE', 'العسري رضوان', 'CD684035', '1352578', 'Technicien 3ème Grade', 'تقني من الدرجة الثالثة', 'Service Informatique', '31/12/'.($year + 2)],
        ], null, 'A2');

        foreach (range('A', 'I') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $tmp = tempnam(sys_get_temp_dir(), 'staff_tpl_');
        $writer = new Xlsx($spreadsheet);
        $writer->save($tmp);
        $bytes = (string) file_get_contents($tmp);
        @unlink($tmp);

        return response($bytes, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="modele-cartes-pro-rh.xlsx"',
        ]);
    }

    public function importExcel(Request $request)
    {
        $request->validate([
            'file' => 'required|file|mimes:xlsx,xls,csv,txt|max:5120',
        ]);

        $file = $request->file('file');
        $spreadsheet = IOFactory::load($file->getRealPath());
        $rows = $spreadsheet->getActiveSheet()->toArray(null, true, true, false);

        if (count($rows) < 2) {
            return response()->json(['success' => false, 'message' => 'Le fichier ne contient aucune ligne de données.'], 422);
        }

        $headers = array_map(fn ($h) => strtolower(trim((string) $h)), $rows[0]);
        $findCol = static function (array $names) use ($headers): int {
            foreach ($names as $n) {
                $idx = array_search($n, $headers, true);
                if ($idx !== false) {
                    return (int) $idx;
                }
            }

            return -1;
        };

        $iNom = $findCol(['nom', 'last_name']);
        $iPrenom = $findCol(['prenom', 'prénom', 'first_name']);
        if ($iNom < 0 || $iPrenom < 0) {
            return response()->json(['success' => false, 'message' => 'Colonnes "nom" et "prenom" requises.'], 422);
        }

        $iAr = $findCol(['nom_ar', 'full_name_ar']);
        $iCin = $findCol(['cin']);
        $iSom = $findCol(['som', 'som_number', 'drpp']);
        $iCadre = $findCol(['cadre', 'grade']);
        $iCadreAr = $findCol(['cadre_ar']);
        $iSvc = $findCol(['service']);
        $iValid = $findCol(['valid_until', 'validite']);

        $year = (int) date('Y');
        $imported = [];
        for ($r = 1; $r < count($rows); $r++) {
            $cols = $rows[$r];
            $last = strtoupper(trim((string) ($cols[$iNom] ?? '')));
            $first = strtoupper(trim((string) ($cols[$iPrenom] ?? '')));
            if ($last === '' || $first === '') {
                continue;
            }
            $imported[] = [
                'last_name' => $last,
                'first_name' => $first,
                'full_name_ar' => $iAr >= 0 ? trim((string) ($cols[$iAr] ?? '')) : '',
                'cin' => $iCin >= 0 ? strtoupper(trim((string) ($cols[$iCin] ?? ''))) : '',
                'som_number' => $iSom >= 0 ? trim((string) ($cols[$iSom] ?? '')) : '',
                'cadre' => ($iCadre >= 0 ? trim((string) ($cols[$iCadre] ?? '')) : '') ?: 'Administrateur 2ème Grade',
                'cadre_ar' => $iCadreAr >= 0 ? trim((string) ($cols[$iCadreAr] ?? '')) : '',
                'service' => ($iSvc >= 0 ? trim((string) ($cols[$iSvc] ?? '')) : '') ?: 'Administration Générale',
                'valid_until' => ($iValid >= 0 ? trim((string) ($cols[$iValid] ?? '')) : '') ?: '31/12/'.($year + 2),
            ];
        }

        return response()->json([
            'success' => true,
            'data' => $imported,
        ]);
    }

    public function registry(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1);
        $registry = $institution?->settings['staff_cards_registry'] ?? [];

        return response()->json([
            'success' => true,
            'data' => is_array($registry) ? $registry : [],
        ]);
    }

    public function updateStatus(Request $request)
    {
        $validated = $request->validate([
            'card_number' => 'required|string|max:64',
            'status' => 'required|in:active,suspended,revoked,expired',
            'last_name' => 'nullable|string|max:100',
            'first_name' => 'nullable|string|max:100',
            'som_number' => 'nullable|string|max:40',
            'cin' => 'nullable|string|max:32',
            'cadre' => 'nullable|string|max:120',
            'service' => 'nullable|string|max:120',
            'valid_until' => 'nullable|string|max:32',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1);
        if (! $institution) {
            return response()->json(['success' => false, 'message' => 'Établissement introuvable.'], 404);
        }

        $settings = is_array($institution->settings) ? $institution->settings : [];
        $registry = is_array($settings['staff_cards_registry'] ?? null) ? $settings['staff_cards_registry'] : [];
        $cardNumber = trim($validated['card_number']);
        $existing = is_array($registry[$cardNumber] ?? null) ? $registry[$cardNumber] : [];

        $som = trim((string) ($validated['som_number'] ?? $existing['som_number'] ?? '—')) ?: '—';
        $cin = strtoupper(trim((string) ($validated['cin'] ?? $existing['cin'] ?? '—'))) ?: '—';
        $last = strtoupper(trim((string) ($validated['last_name'] ?? '')));
        $first = strtoupper(trim((string) ($validated['first_name'] ?? '')));

        $registry[$cardNumber] = [
            'card_number' => $cardNumber,
            'status' => $validated['status'],
            'holder_masked' => ($last !== '' || $first !== '')
                ? self::maskHolderName($last, $first)
                : ($existing['holder_masked'] ?? 'Agent ENCG Fès'),
            'cadre' => $validated['cadre'] ?? ($existing['cadre'] ?? 'Administrateur'),
            'service' => $validated['service'] ?? ($existing['service'] ?? 'Administration Générale'),
            'valid_until' => $validated['valid_until'] ?? ($existing['valid_until'] ?? '31/12/2027'),
            'hmac_sig' => $existing['hmac_sig'] ?? self::computeVerificationSig($cardNumber, $som, $cin),
            'cin_hash' => self::computeIdentityHash('CIN', $cin) ?: ($existing['cin_hash'] ?? ''),
            'som_hash' => self::computeIdentityHash('SOM', $som) ?: ($existing['som_hash'] ?? ''),
            'updated_at' => now()->toIso8601String(),
        ];

        $settings['staff_cards_registry'] = $registry;
        $institution->settings = $settings;
        $institution->save();

        return response()->json([
            'success' => true,
            'data' => $registry[$cardNumber],
        ]);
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

        $baseVerifyUrl = rtrim((string) config('app.url', 'https://encg.usmba.ac.ma'), '/');

        $cards = collect($validated['cards'])->map(function (array $item) use ($baseVerifyUrl) {
            $last = strtoupper(trim($item['last_name']));
            $first = strtoupper(trim($item['first_name']));
            $cardNumber = trim($item['card_number']);
            $som = trim((string) ($item['som_number'] ?? '—')) ?: '—';
            $cin = strtoupper(trim((string) ($item['cin'] ?? '—'))) ?: '—';
            $sig = self::computeVerificationSig($cardNumber, $som, $cin);
            $qrPayload = "{$baseVerifyUrl}/verify/".rawurlencode($cardNumber).'?som='.rawurlencode($som)."&sig={$sig}";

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
                'barcode_data_uri' => $this->buildCode128SvgDataUri($som !== '—' ? $som : $cardNumber),
                'hmac_sig' => $sig,
                'holder_masked' => self::maskHolderName($last, $first),
            ];
        })->values()->all();

        if ($institution) {
            $settings = is_array($institution->settings) ? $institution->settings : [];
            $registry = is_array($settings['staff_cards_registry'] ?? null) ? $settings['staff_cards_registry'] : [];
            foreach ($cards as $c) {
                $existingStatus = $registry[$c['card_number']]['status'] ?? 'active';
                $registry[$c['card_number']] = [
                    'card_number' => $c['card_number'],
                    'status' => in_array($existingStatus, ['suspended', 'revoked'], true) ? $existingStatus : 'active',
                    'holder_masked' => $c['holder_masked'],
                    'cadre' => $c['cadre'],
                    'service' => $c['service'],
                    'valid_until' => $c['valid_until'],
                    'hmac_sig' => $c['hmac_sig'],
                    'cin_hash' => self::computeIdentityHash('CIN', $c['cin']),
                    'som_hash' => self::computeIdentityHash('SOM', $c['som_number']),
                    'updated_at' => now()->toIso8601String(),
                ];
            }
            $settings['staff_cards_registry'] = $registry;
            $institution->settings = $settings;
            $institution->save();
        }

        $faces = [];
        foreach ($cards as $cardItem) {
            $faces[] = ['side' => 'recto', 'card' => $cardItem];
            $faces[] = ['side' => 'verso', 'card' => $cardItem];
        }

        $pdf = Pdf::loadView('pdf.staff-cards-sheet', [
            'cards' => $cards,
            'faces' => $faces,
            'layout' => $layout,
            'mesrsiDataUri' => $publicFileDataUri('logo-mesrsi.png', 'image/png'),
            'encgDataUri' => $publicFileDataUri('logo-encg.png', 'image/png'),
            'rectoBgSvg' => $this->buildStaffCardSvg('recto'),
            'versoBgSvg' => $this->buildStaffCardSvg('verso'),
            'arTitle' => ArabicGlyphReshaper::reshape('البطاقة المهنية'),
            'arCadreLabel' => ArabicGlyphReshaper::reshape('الإطار'),
            'arCndpLabel' => ArabicGlyphReshaper::reshape('حماية المعطيات الشخصية'),
            'arCndpBody' => ArabicGlyphReshaper::reshape('تستعمل هذه المعطيات حصريا للتعريف المهني طبقا للقانون رقم  09-08  المتعلق بحماية المعطيات الشخصية.'),
            'arNoticeLine1' => ArabicGlyphReshaper::reshape('يرجى من السلطات المدنية وأعوان القوة العمومية'),
            'arNoticeLine2' => ArabicGlyphReshaper::reshape('تقديم يد المساعدة لحامل هذه البطاقة في كل ما يتعلق بمزاولة مهامه.'),
            'stampDataUri' => $toDataUri($stamp['stamp_path'] ?? null) ?? $this->buildDefaultStampSvgDataUri(),
            'signatureDataUri' => $toDataUri($stamp['signature_path'] ?? null) ?? $this->buildDefaultSignatureSvgDataUri(),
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
