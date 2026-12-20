<?php

declare(strict_types=1);

namespace App\Services\System;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

class DatabaseSnapshotBackupService
{
    /** @var list<string> */
    private const CRITICAL_TABLES = [
        'institutions',
        'users',
        'students',
        'student_pathways',
        'professors',
        'filieres',
        'modules',
        'groups',
        'schedules',
        'exams',
        'grades',
        'internships',
        'soutenances',
        'clubs',
        'document_requests',
        'blocked_ips',
    ];

    /**
     * Create a compressed JSON.GZ snapshot of critical ERP tables with 14-archive retention.
     *
     * @return array{filename: string, size_kb: float, backups: list<array{filename: string, size_kb: float, created_at: string}>}
     */
    public function createSnapshot(string $triggeredBy = 'system'): array
    {
        $dir = storage_path('app/backups');
        File::ensureDirectoryExists($dir);

        $timestamp = now()->format('Y-m-d_His');
        $filename = "encg_backup_{$timestamp}.json.gz";
        $fullPath = $dir.DIRECTORY_SEPARATOR.$filename;

        $snapshot = [
            'generated_at' => now()->toIso8601String(),
            'generated_by' => $triggeredBy,
            'driver' => DB::getDriverName(),
            'tables' => [],
        ];

        foreach (self::CRITICAL_TABLES as $table) {
            try {
                if (DB::getSchemaBuilder()->hasTable($table)) {
                    $snapshot['tables'][$table] = DB::table($table)
                        ->limit(10000)
                        ->get()
                        ->map(fn ($r) => (array) $r)
                        ->all();
                }
            } catch (\Throwable) {
                // Skip unavailable table
            }
        }

        $encoded = json_encode($snapshot, JSON_UNESCAPED_UNICODE);
        $compressed = gzencode($encoded !== false ? $encoded : '{}', 6);
        File::put($fullPath, $compressed !== false ? $compressed : '');

        // Retention: keep only the latest 14 backups
        $allFiles = collect(File::files($dir))
            ->sortByDesc(fn ($f) => $f->getMTime())
            ->values();

        foreach ($allFiles->slice(14) as $oldFile) {
            File::delete($oldFile->getPathname());
        }

        return [
            'filename' => $filename,
            'size_kb' => round((@filesize($fullPath) ?: 0) / 1024, 1),
            'backups' => $this->listBackups(),
        ];
    }

    /**
     * @return list<array{filename: string, size_kb: float, created_at: string}>
     */
    public function listBackups(): array
    {
        $dir = storage_path('app/backups');
        if (! File::isDirectory($dir)) {
            return [];
        }

        return collect(File::files($dir))
            ->filter(fn ($f) => preg_match('/\.(sql\.gz|json\.gz|zip)$/', $f->getFilename()) === 1)
            ->sortByDesc(fn ($f) => $f->getMTime())
            ->take(14)
            ->values()
            ->map(fn ($f) => [
                'filename' => $f->getFilename(),
                'size_kb' => round($f->getSize() / 1024, 1),
                'created_at' => date('d/m/Y H:i', $f->getMTime()),
            ])
            ->all();
    }
}
