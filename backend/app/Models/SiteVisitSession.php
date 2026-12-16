<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SiteVisitSession extends Model
{
    protected $fillable = [
        'session_key',
        'user_id',
        'ip_address',
        'country_city',
        'user_agent',
        'browser_os',
        'device_type',
        'current_path',
        'last_page_title',
        'page_views',
        'duration_seconds',
        'started_at',
        'last_seen_at',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'page_views' => 'integer',
            'duration_seconds' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
