<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProjectStage extends Model
{
    protected $fillable = [
        'project_id',
        'slug',
        'name',
        'position',
        'presenter_type',
        'presenter_config',
        'consensus_config',
        'info_schema',
        'enabled',
    ];

    protected function casts(): array
    {
        return [
            'presenter_config' => 'array',
            'consensus_config' => 'array',
            'info_schema' => 'array',
            'enabled' => 'boolean',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'stage_id');
    }

    public function annotations(): HasMany
    {
        return $this->hasMany(Annotation::class, 'stage_id');
    }
}
