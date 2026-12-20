<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PresenterTemplate extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'short_label',
        'category',
        'kind',
        'description',
        'question',
        'expected_task_fields',
        'is_enabled',
        'owner_id',
        'is_custom',
        'schema',
    ];

    protected function casts(): array
    {
        return [
            'expected_task_fields' => 'array',
            'is_enabled' => 'boolean',
            'is_custom' => 'boolean',
            'schema' => 'array',
        ];
    }
}
