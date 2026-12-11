<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DossierWithdrawal extends Model
{
    protected $table = 'dossier_withdrawals';

    protected $fillable = [
        'institution_id',
        'student_id',
        'type',
        'document_type',
        'reason',
        'cnie_number',
        'receipt_reference',
        'withdrawn_at',
        'expected_return_at',
        'returned_at',
        'status',
        'notes',
        'processed_by',
        'version',
    ];

    protected $casts = [
        'withdrawn_at' => 'date:Y-m-d',
        'expected_return_at' => 'date:Y-m-d',
        'returned_at' => 'date:Y-m-d',
        'version' => 'integer',
    ];

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function processor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'processed_by');
    }
}
