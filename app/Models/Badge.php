<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Badge extends Model
{
    protected $fillable = [
        'slug',
        'project_id',
        'name',
        'description',
        'criteria',
        'threshold_runs',
        'rule_type',
        'template_category',
        'template_slugs',
        'translations',
        'icon',
        'issuer_name',
        'issuer_url',
    ];

    protected function casts(): array
    {
        return [
            'template_slugs' => 'array',
            'translations' => 'array',
        ];
    }

    public function assertions(): HasMany
    {
        return $this->hasMany(BadgeAssertion::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function translated(string $field, ?string $locale = null): string
    {
        $locale ??= app()->getLocale();
        $value = $this->translations[$locale][$field] ?? null;
        if (is_string($value) && trim($value) !== '') {
            return $value;
        }

        $original = (string) $this->getAttribute($field);
        $translated = __($original, [], $locale);

        return is_string($translated) ? $translated : $original;
    }

    /**
     * @return array<string, mixed>
     */
    public function forDisplay(): array
    {
        return [
            ...$this->only(['id', 'slug', 'project_id', 'icon', 'threshold_runs', 'rule_type']),
            'name' => $this->translated('name'),
            'description' => $this->translated('description'),
            'criteria' => $this->translated('criteria'),
        ];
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
            'image' => $this->icon && str_starts_with($this->icon, '/') && ! str_starts_with($this->icon, '//')
                ? url($this->icon)
                : (filter_var($this->icon, FILTER_VALIDATE_URL) && in_array(parse_url($this->icon, PHP_URL_SCHEME), ['http', 'https'], true) ? $this->icon : null),
            'criteria' => [
                'narrative' => $this->criteria,
            ],
            'issuer' => url('/api/v1/openbadges/issuer.json'),
        ];
    }
}
