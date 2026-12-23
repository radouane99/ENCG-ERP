<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ExportJob extends Model
{
    public const STATUS_QUEUED = 'queued';

    public const STATUS_RUNNING = 'running';

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_FAILED = 'failed';

    public const TYPE_DOCUMENTS_ZIP = 'documents_zip';

    public const TYPE_CONVOCATIONS_ZIP = 'convocations_zip';

    /** Exported archives are kept for 24 hours, then purged. */
    public const RETENTION_HOURS = 24;

    public const DISK = 'private';

    protected $fillable = [
        'uuid', 'user_id', 'institution_id', 'type', 'status', 'progress', 'total',
        'params', 'file_path', 'file_name', 'error', 'started_at', 'completed_at',
    ];

    protected $casts = [
        'params' => 'array',
        'progress' => 'integer',
        'total' => 'integer',
        'started_at' => 'datetime',
        'completed_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (ExportJob $job) {
            $job->uuid ??= (string) Str::uuid();
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    public function toApiArray(): array
    {
        $percent = $this->total > 0 ? (int) min(100, round($this->progress * 100 / $this->total)) : ($this->status === self::STATUS_COMPLETED ? 100 : 0);

        return [
            'id' => $this->uuid,
            'type' => $this->type,
            'status' => $this->status,
            'progress' => $this->progress,
            'total' => $this->total,
            'percent' => $percent,
            'file_name' => $this->file_name,
            'error' => $this->error,
            'download_url' => $this->status === self::STATUS_COMPLETED
                ? "/api/export-jobs/{$this->uuid}/download"
                : null,
            'created_at' => $this->created_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
        ];
    }

    /**
     * Delete archives older than the retention window (files and rows).
     */
    public static function pruneExpired(): int
    {
        $expired = static::where('created_at', '<', now()->subHours(self::RETENTION_HOURS))->get();
        foreach ($expired as $job) {
            if ($job->file_path) {
                Storage::disk(self::DISK)->delete($job->file_path);
            }
            $job->delete();
        }

        return $expired->count();
    }
}
