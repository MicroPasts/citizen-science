<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectSurveyResponse extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'project_id',
        'user_id',
        'session_hash',
        'milestone',
        'opted_out',
        'answers',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'opted_out' => 'boolean',
            'answers' => 'array',
            'created_at' => 'datetime',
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
