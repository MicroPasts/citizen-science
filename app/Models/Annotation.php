<?php

namespace App\Models;

use Clickbar\Magellan\Data\Geometries\Geometry;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Annotation extends Model
{
    protected $fillable = [
        'project_id',
        'stage_id',
        'task_id',
        'task_run_id',
        'result_id',
        'user_id',
        'annotation_type',
        'target_uri',
        'body',
        'target',
        'geom',
        'is_consensus',
    ];

    protected function casts(): array
    {
        return [
            'body' => 'array',
            'target' => 'array',
            'geom' => Geometry::class,
            'is_consensus' => 'boolean',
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

    public function taskRun(): BelongsTo
    {
        return $this->belongsTo(TaskRun::class);
    }

    public function result(): BelongsTo
    {
        return $this->belongsTo(Result::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Serialize to a W3C Web Annotation JSON-LD item.
     *
     * @return array<string, mixed>
     */
    public function toW3cArray(): array
    {
        return [
            '@context' => 'http://www.w3.org/ns/anno.jsonld',
            'id' => url("/api/v1/annotations/{$this->id}"),
            'type' => 'Annotation',
            'motivation' => $this->is_consensus ? 'describing' : 'tagging',
            'created' => $this->created_at?->toIso8601String(),
            'body' => $this->body ?? [],
            'target' => $this->target ?? ['source' => $this->target_uri],
        ];
    }
}
