<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\System\DatabaseSnapshotBackupService;
use Illuminate\Console\Command;

class BackupSnapshotCommand extends Command
{
    protected $signature = 'encg:backup-snapshot';

    protected $description = 'Create an automated compressed JSON.GZ snapshot of critical ENCG Fès ERP tables (14-day retention)';

    public function handle(DatabaseSnapshotBackupService $backupService): int
    {
        $result = $backupService->createSnapshot('scheduler:nightly');
        $this->info("Snapshot created: {$result['filename']} ({$result['size_kb']} KB).");

        return self::SUCCESS;
    }
}
