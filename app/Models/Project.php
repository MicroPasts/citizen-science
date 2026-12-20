<?php

namespace App\Models;

use App\Events\ProjectListChanged;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Laravel\Scout\Searchable;

class Project extends Model
{
    use Searchable;

    protected static function booted(): void
    {
        static::created(fn (Project $project) => $project->broadcastListChange());
        static::updated(fn (Project $project) => $project->broadcastListChange());
        static::deleted(fn (Project $project) => $project->broadcastListChange());
    }

    private function broadcastListChange(): void
    {
        $ownerIds = array_map('intval', array_values(array_unique(array_filter([
            $this->owner_id,
            $this->getOriginal('owner_id'),
        ], fn ($id) => $id !== null))));

        ProjectListChanged::dispatch(
            $ownerIds,
            $this->visibility === 'public' || $this->getOriginal('visibility') === 'public',
        );
    }

    public function broadcastTaskCountsChanged(): void
    {
        $recipients = $this->collaborators()->pluck('users.id')->push($this->owner_id)
            ->filter(fn ($id) => $id !== null)
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values()
            ->all();

        ProjectListChanged::dispatch($recipients, $this->visibility === 'public', $this->id);
    }

    protected $appends = [
        'feature_image_url',
    ];

    protected $fillable = [
        'owner_id',
        'category_id',
        'name',
        'short_name',
        'description',
        'logo_url',
        'website_url',
        'intro_media_url',
        'attribution',
        'goal_description',
        'announcement_message',
        'announcement_level',
        'help_steps',
        'long_description',
        'presenter_type',
        'presenter_config',
        'info_schema',
        'source_config',
        'legacy_source',
        'theme',
        'default_locale',
        'translations',
        'published',
        'featured',
        'feature_image_path',
        'visibility',
        'license',
        'allow_anonymous_contributors',
        'n_answers_default',
        'info',
    ];

    protected function casts(): array
    {
        return [
            'presenter_config' => 'array',
            'help_steps' => 'array',
            'info_schema' => 'array',
            'source_config' => 'array',
            'legacy_source' => 'array',
            'info' => 'array',
            'translations' => 'array',
            'published' => 'boolean',
            'featured' => 'boolean',
            'allow_anonymous_contributors' => 'boolean',
        ];
    }

    public function getFeatureImageUrlAttribute(): ?string
    {
        return $this->feature_image_path
            ? '/storage/'.ltrim($this->feature_image_path, '/')
            : null;
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function taskRuns(): HasMany
    {
        return $this->hasMany(TaskRun::class);
    }

    public function results(): HasMany
    {
        return $this->hasMany(Result::class);
    }

    public function badges(): HasMany
    {
        return $this->hasMany(Badge::class)->orderBy('name');
    }

    public function stages(): HasMany
    {
        return $this->hasMany(ProjectStage::class)->orderBy('position');
    }

    public function annotations(): HasMany
    {
        return $this->hasMany(Annotation::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(ProjectInvitation::class);
    }

    public function collaborators(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'project_collaborators')
            ->withPivot('role')
            ->withTimestamps();
    }

    public function canBeManagedBy(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        if ($user->is_admin || ($user->role ?? null) === 'admin' || $this->owner_id === $user->id) {
            return true;
        }

        return $this->collaborators()->where('users.id', $user->id)->exists();
    }

    public function canBeContributedToBy(?User $user): bool
    {
        if ($this->canBeManagedBy($user)) {
            return true;
        }

        $visibility = $this->visibility ?? ($this->published ? 'public' : 'draft');

        return match ($visibility) {
            'public', 'unlisted' => true,
            'invite_only' => $user !== null
                && $this->invitations()->whereRaw('LOWER(email) = ?', [strtolower($user->email)])->exists(),
            default => false, // draft
        };
    }

    public function webhooks(): HasMany
    {
        return $this->hasMany(Webhook::class);
    }

    public function survey(): HasOne
    {
        return $this->hasOne(ProjectSurvey::class);
    }

    public function surveyResponses(): HasMany
    {
        return $this->hasMany(ProjectSurveyResponse::class);
    }

    public function shouldBeSearchable(): bool
    {
        return ($this->visibility ?? ($this->published ? 'public' : 'draft')) === 'public';
    }

    /**
     * @return array<string, mixed>
     */
    public function toSearchableArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'short_name' => $this->short_name,
            'description' => $this->description,
            'goal_description' => $this->goal_description,
            'attribution' => $this->attribution,
            'license' => $this->license ?? 'CC-BY-4.0',
            'visibility' => $this->visibility ?? ($this->published ? 'public' : 'draft'),
            'template' => $this->presenter_type === 'custom_html'
                ? 'custom_html'
                : ($this->presenter_config['template'] ?? 'image_classification'),
            'created_at' => $this->created_at?->timestamp ?? 0,
        ];
    }

    /**
     * Resolve a localized project field with fallback to default_locale and base column.
     */
    public function translated(string $field, ?string $locale = null): mixed
    {
        $locale = $locale ?: app()->getLocale();
        $translations = is_array($this->translations) ? $this->translations : [];

        if (isset($translations[$locale][$field]) && $translations[$locale][$field] !== '' && $translations[$locale][$field] !== null) {
            return $translations[$locale][$field];
        }

        $defaultLocale = $this->default_locale ?: config('citsci.default_locale', 'en');
        if (isset($translations[$defaultLocale][$field]) && $translations[$defaultLocale][$field] !== '' && $translations[$defaultLocale][$field] !== null) {
            return $translations[$defaultLocale][$field];
        }

        return $this->getAttribute($field);
    }

    /**
     * @return list<string>
     */
    public function availableLocales(): array
    {
        $locales = [$this->default_locale ?: config('citsci.default_locale', 'en')];
        if (is_array($this->translations)) {
            $locales = array_merge($locales, array_keys($this->translations));
        }

        return array_values(array_unique($locales));
    }
}
