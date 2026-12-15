<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Badge extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'description',
        'criteria',
        'threshold_runs',
        'icon',
        'issuer_name',
        'issuer_url',
    ];

    public function assertions(): HasMany
    {
        return $this->hasMany(BadgeAssertion::class);
    }

    /**
     * Open Badges v2 BadgeClass JSON-LD representation.
     *
     * @return array<string, mixed>
     */
    public function toOpenBadgeClass(): array
    {
        return [
            '@context' => 'https://w3id.org/openbadges/v2',
            'type' => 'BadgeClass',
            'id' => url("/api/v1/openbadges/badges/{$this->slug}.json"),
            'name' => $this->name,
            'description' => $this->description,
            'image' => str_starts_with($this->icon, '/') ? url($this->icon) : null,
            'criteria' => [
                'narrative' => $this->criteria,
            ],
            'issuer' => url('/api/v1/openbadges/issuer.json'),
        ];
    }
}
