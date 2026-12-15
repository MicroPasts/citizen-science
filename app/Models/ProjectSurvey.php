<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectSurvey extends Model
{
    public const DEFAULT_MILESTONES = [1, 25, 50, 100, 500];

    protected $fillable = [
        'project_id',
        'enabled',
        'title',
        'intro_text',
        'milestones',
        'questions',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'milestones' => 'array',
            'questions' => 'array',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }
}
