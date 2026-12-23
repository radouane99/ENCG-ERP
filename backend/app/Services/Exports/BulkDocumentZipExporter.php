<?php

namespace App\Services\Exports;

use App\Models\DocumentRequest;
use App\Models\DocumentType;
use App\Models\Student;
use App\Models\User;
use App\Services\Academic\DeliberationService;
use App\Services\DocumentRequestService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Builds a ZIP archive of official PDFs (relevés, attestations...) for a whole filière.
 * Shared by the synchronous endpoint and the background export job.
 */
class BulkDocumentZipExporter
{
    public function __construct(
        private DocumentRequestService $documentRequestService,
        private DeliberationService $deliberationService,
    ) {}

    /**
     * Number of candidate students (before the "only passed" filter).
     */
    public function countStudents(User $actor, array $filters): int
    {
        return $this->studentsQuery($actor, $filters)->count();
    }

    /**
     * @param  array{filiere_id?: int|null, document_type?: string|null, only_passed?: bool}  $filters
     * @param  callable(int $done, int $total): void|null  $onProgress
     * @return array{path: string, file_name: string, count: int}
     */
    public function build(User $actor, array $filters, string $absoluteZipPath, ?callable $onProgress = null): array
    {
        $docTypeCode = strtoupper($filters['document_type'] ?? 'REL_NOTES');
        $onlyPassed = (bool) ($filters['only_passed'] ?? false);

        $students = $this->studentsQuery($actor, $filters)->get();
        if ($students->isEmpty()) {
            throw new RuntimeException('Aucun étudiant trouvé pour l\'exportation.');
        }

        $docType = $this->resolveDocumentType($docTypeCode);

        $dir = dirname($absoluteZipPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $zip = new \ZipArchive;
        if ($zip->open($absoluteZipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Impossible de créer le fichier ZIP.');
        }

        $total = $students->count();
        $done = 0;
        $count = 0;

        foreach ($students as $student) {
            $done++;

            if (($onlyPassed || $docTypeCode === 'ATT_REUSSITE') && ! $this->isAdmitted($student)) {
                $onProgress && $onProgress($done, $total);

                continue;
            }

            $docRequest = DocumentRequest::create([
                'student_id' => $student->id,
                'document_type_id' => $docType->id,
                'status' => 'ready',
                'requested_at' => now(),
                'processed_at' => now(),
            ]);

            try {
                $genDoc = $this->documentRequestService->generateDocumentPdf($docRequest);
                $filePath = Storage::disk('private')->path($genDoc->file_path);

                if (file_exists($filePath)) {
                    $stdName = Str::slug($student->user?->name ?? ($student->last_name.'_'.$student->first_name));
                    $cleanPdfName = sprintf('%s_%s_%s.pdf', $docTypeCode, Str::slug($student->cne ?? (string) $student->id), $stdName);
                    $zip->addFile($filePath, $cleanPdfName);
                    $count++;
                }
            } catch (\Throwable $e) {
                Log::warning("Bulk ZIP PDF generation failed for student {$student->id}: ".$e->getMessage());
            }

            $onProgress && $onProgress($done, $total);
        }

        $zip->close();

        if ($count === 0 || ! file_exists($absoluteZipPath)) {
            @unlink($absoluteZipPath);
            throw new RuntimeException('Aucun document n\'a pu être généré.');
        }

        return [
            'path' => $absoluteZipPath,
            'file_name' => sprintf('Exports_%s_%s.zip', $docTypeCode, now()->format('Y-m-d_Hi')),
            'count' => $count,
        ];
    }

    private function studentsQuery(User $actor, array $filters)
    {
        $filiereId = $filters['filiere_id'] ?? null;

        return Student::with(['user', 'pathways.filiere'])
            ->where('institution_id', $actor->institution_id)
            ->when(! empty($filiereId), fn ($query) => $query->whereHas('pathways', fn ($q) => $q->where('filiere_id', $filiereId)));
    }

    private function resolveDocumentType(string $docTypeCode): DocumentType
    {
        return DocumentType::where('code', $docTypeCode)->first()
            ?? DocumentType::firstOrCreate(
                ['code' => $docTypeCode],
                [
                    'name' => str_contains($docTypeCode, 'REUSSITE') ? 'Attestation de Réussite' : (str_contains($docTypeCode, 'SCOL') ? 'Attestation de Scolarité' : 'Relevé de Notes'),
                    'view_name' => str_contains($docTypeCode, 'REUSSITE') ? 'documents.attestation_reussite' : (str_contains($docTypeCode, 'SCOL') ? 'documents.attestation_scolarite' : 'documents.releve_notes'),
                    'is_active' => true,
                ]
            );
    }

    /**
     * Strict admission check based on the real annual deliberation (no default filière).
     */
    private function isAdmitted(Student $student): bool
    {
        try {
            $pathway = $student->pathways()->latest()->first();
            if (! $pathway?->filiere_id) {
                return false;
            }

            $annualData = $this->deliberationService->calculateAnnualCompensation($pathway->filiere_id, 1, $pathway->year_level ?? 1);
            $studentRow = collect($annualData['students'] ?? [])->firstWhere('student_id', $student->id);
            $avg = floatval($studentRow['annual_average'] ?? 0);
            $dec = strtoupper(trim($studentRow['decision'] ?? ''));

            $isFraud = str_contains($dec, 'FRAUDE') || str_contains($dec, 'DISCIPLINAIRE');
            $isRedoublement = str_contains($dec, 'REDOUBLEMENT') || str_contains($dec, 'AJOURNÉ') || $dec === 'AJ';
            $isValidated = in_array($dec, ['V', 'V.COMP', 'VPC', 'VALIDÉ P. COMP (S1+S2)', 'VALIDÉ P. COMP', 'PASS_DETTES', 'VALIDE', 'ADMIS'], true);

            return $avg >= 10.0 && ! $isFraud && ! $isRedoublement && $isValidated;
        } catch (\Throwable $e) {
            return false;
        }
    }
}
