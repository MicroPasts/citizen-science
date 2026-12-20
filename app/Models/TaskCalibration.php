<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaskCalibration extends Model
{
    protected $fillable = [
        'project_id',
        'task_id',
        'is_honeypot',
        'gold_payload',
        'scorer_type',
        'scorer_config',
        'presenter_version',
        'schema_hash',
        'mode',
    ];

    protected function casts(): array
    {
        return [
            'is_honeypot' => 'boolean',
            'gold_payload' => 'array',
            'scorer_config' => 'array',
        ];
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
