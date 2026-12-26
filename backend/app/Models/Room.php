<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Room extends Model
{
    use HasFactory, HasUuids;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'equipment_status' => 'array',
            'has_projector' => 'boolean',
            'has_ac' => 'boolean',
            'is_available' => 'boolean',
            'is_out_of_service' => 'boolean',
        ];
    }

    public function institution(): BelongsTo
    {
        return $this->belongsTo(Institution::class);
    }

    public function campus(): BelongsTo
    {
        return $this->belongsTo(Campus::class);
    }

    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName()
    {
        return 'id';
    }

    /**
     * Effective exam seating capacity (50% spacing rule: 1 free seat between students
     * unless an explicit exam_capacity is configured on the room).
     */
    public function effectiveExamCapacity(): int
    {
        if (is_numeric($this->exam_capacity) && (int) $this->exam_capacity > 0) {
            return (int) $this->exam_capacity;
        }

        $normalCapacity = max(0, (int) ($this->capacity ?? 0));

        return $normalCapacity > 0 ? max(1, (int) floor($normalCapacity * 0.5)) : 0;
    }
}
