<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

class DocumentDataIntegrityAuditTest extends TestCase
{
    /**
     * Forbidden fabricated/hardcoded student or academic fallback strings
     * that must NEVER appear in official PDF Blade templates or core document generators.
     */
    private const FORBIDDEN_HARDCODED_FALLBACKS = [
        'ENMILI FATIMA-ZAHRA',
        'ENMILI JAWAD',
        'taib AMINA',
        'ZG195334',
        'H148073298',
        '25/07/2008',
        '25 / 07 / 2008',
        'DOUAR OULED SALAH HOUARA GUERCIF',
        'Lycee test',
        'Cabinet d\'Audit & Conseil Partenaire ENCG Fès',
        'POL-2026-ENCG-884',
    ];

    public function test_no_pdf_blade_template_contains_fabricated_student_identity_fallbacks(): void
    {
        $pdfDir = resource_path('views/pdf');
        $files = File::allFiles($pdfDir);
        $this->assertNotEmpty($files, 'Expected PDF Blade templates in resources/views/pdf.');

        $violations = [];
        foreach ($files as $file) {
            $content = File::get($file->getPathname());
            foreach (self::FORBIDDEN_HARDCODED_FALLBACKS as $forbidden) {
                if (stripos($content, $forbidden) !== false) {
                    $violations[] = $file->getFilename().' contains forbidden fallback: '.$forbidden;
                }
            }
        }

        $this->assertSame([], $violations, "Fabricated student/academic fallback data detected in PDF templates:\n".implode("\n", $violations));
    }

    public function test_core_document_services_and_controllers_contain_no_fabricated_fallbacks(): void
    {
        $targets = [
            app_path('Services/DocumentRequestService.php'),
            app_path('Http/Controllers/Api/Academic/DiplomaSupplementController.php'),
            app_path('Http/Controllers/Api/DocumentCenterController.php'),
            app_path('Http/Controllers/Api/PdfExportController.php'),
        ];

        $violations = [];
        foreach ($targets as $path) {
            $this->assertFileExists($path);
            $content = File::get($path);
            foreach (self::FORBIDDEN_HARDCODED_FALLBACKS as $forbidden) {
                if (stripos($content, $forbidden) !== false) {
                    $violations[] = basename($path).' contains forbidden fallback: '.$forbidden;
                }
            }
        }

        $this->assertSame([], $violations, "Fabricated fallback data detected in PDF generators:\n".implode("\n", $violations));
    }
}
