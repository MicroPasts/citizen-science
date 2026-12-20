<?php

namespace App\Models;

use Clickbar\Magellan\Data\Geometries\Geometry;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Task extends Model
{
    protected $hidden = [
        'taskCalibration',
        'task_calibration',
        'calibration',
    ];

    protected $fillable = [
        'project_id',
        'legacy_source_id',
        'stage_id',
        'state',
        'n_answers',
        'quorum',
        'priority_0',
        'calibration',
        'timeout_seconds',
        'claimed_until',
        'source_uri',
        'license',
        'info',
        'geom',
    ];

    protected function casts(): array
    {
        return [
            'info' => 'array',
            'priority_0' => 'float',
            'claimed_until' => 'datetime',
            'geom' => Geometry::class,
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(ProjectStage::class, 'stage_id');
    }

    public function taskRuns(): HasMany
    {
        return $this->hasMany(TaskRun::class);
    }

    public function taskCalibration(): HasOne
    {
        return $this->hasOne(TaskCalibration::class);
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class);
    }

    public function annotations(): HasMany
    {
        return $this->hasMany(Annotation::class);
    }
}
