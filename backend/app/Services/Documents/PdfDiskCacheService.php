<?php

namespace App\Services\Documents;

use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PdfDiskCacheService
{
    private const MAX_CACHED_FILES = 250;

    private string $cacheDir;

    public function __construct(?string $cacheDir = null)
    {
        $this->cacheDir = $cacheDir ?: (rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.'encg_pdf_cache');
    }

    /**
     * Resolve a cached PDF file path or render and persist it atomically.
     *
     * @param  callable(): string  $renderPdfBytes
     * @return array{path: string, hit: bool}
     */
    public function remember(string $namespace, string $keySeed, callable $renderPdfBytes, bool $forceRefresh = false): array
    {
        if (! is_dir($this->cacheDir)) {
            @mkdir($this->cacheDir, 0775, true);
        }

        $safeNamespace = preg_replace('/[^a-z0-9_-]/i', '_', $namespace) ?: 'pdf';
        $hash = hash('sha256', $safeNamespace.'|'.$keySeed);
        $path = $this->cacheDir.DIRECTORY_SEPARATOR."{$safeNamespace}_{$hash}.pdf";

        if (! $forceRefresh && is_file($path) && filesize($path) > 100) {
            @touch($path);

            return ['path' => $path, 'hit' => true];
        }

        $pdfBytes = $renderPdfBytes();

        $tmpPath = $path.'.'.uniqid('tmp_', true);
        if (@file_put_contents($tmpPath, $pdfBytes, LOCK_EX) !== false) {
            @rename($tmpPath, $path);
            $this->pruneIfNeeded();
        } else {
            @unlink($tmpPath);
        }

        return ['path' => $path, 'hit' => false];
    }

    /**
     * Stream or download a cached PDF file with standard cache headers.
     */
    public function respond(string $filePath, string $filename, bool $inline = false, bool $cacheHit = false): BinaryFileResponse
    {
        $safeFilename = str_replace(['"', "\r", "\n"], '', $filename);
        $disposition = ($inline ? 'inline' : 'attachment').'; filename="'.$safeFilename.'"';

        return response()->file($filePath, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => $disposition,
            'Cache-Control' => 'private, max-age=60',
            'X-PDF-Cache' => $cacheHit ? 'HIT' : 'MISS',
        ]);
    }

    private function pruneIfNeeded(): void
    {
        $files = glob($this->cacheDir.DIRECTORY_SEPARATOR.'*.pdf');
        if (! is_array($files) || count($files) <= self::MAX_CACHED_FILES) {
            return;
        }

        usort($files, static fn (string $a, string $b): int => (@filemtime($a) ?: 0) <=> (@filemtime($b) ?: 0));
        $excess = count($files) - self::MAX_CACHED_FILES;
        for ($i = 0; $i < $excess; $i++) {
            @unlink($files[$i]);
        }
    }
}
