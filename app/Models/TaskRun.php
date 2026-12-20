<?php

namespace App\Models;

use Clickbar\Magellan\Data\Geometries\Geometry;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TaskRun extends Model
{
    /**
     * Privacy-safe serialization: strip user_ip from all public JSON responses and exports.
     */
    protected $hidden = [
        'user_ip',
        'calibration',
        'is_calibration',
        'calibration_score',
        'calibration_details',
    ];

    protected $fillable = [
        'project_id',
        'stage_id',
        'task_id',
        'user_id',
        'user_ip',
        'calibration',
        'timeout',
        'info',
        'geom',
        'finish_time',
        'template_slug',
        'template_category',
        'is_calibration',
        'calibration_score',
        'calibration_details',
    ];

    protected function casts(): array
    {
        return [
            'calibration' => 'boolean',
            'timeout' => 'boolean',
            'info' => 'array',
            'geom' => Geometry::class,
            'finish_time' => 'datetime',
            'is_calibration' => 'boolean',
            'calibration_score' => 'float',
            'calibration_details' => 'array',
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

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function annotations(): HasMany
    {
        return $this->hasMany(Annotation::class);
    }
}
