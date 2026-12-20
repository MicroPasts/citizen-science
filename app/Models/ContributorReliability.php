<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ContributorReliability extends Model
{
    protected $fillable = [
        'project_id',
        'user_id',
        'template_category',
        'score',
        'sample_count',
    ];

    protected function casts(): array
    {
        return [
            'score' => 'float',
            'sample_count' => 'integer',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
