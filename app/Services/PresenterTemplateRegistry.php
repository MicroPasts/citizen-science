<?php

namespace App\Services;

use App\Models\PresenterTemplate;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class PresenterTemplateRegistry
{
    public const POLICY_KEY = 'auto_enable_discovered_templates';

    /**
     * @return array{slug: string, category: string}|null
     */
    public function badgeSnapshot(string $slug): ?array
    {
        if ($slug === '' || mb_strlen($slug) > 100) {
            return null;
        }

        if (str_starts_with($slug, 'owned_')) {
            $template = PresenterTemplate::where('is_custom', true)->where('slug', $slug)->first();

            return $template ? ['slug' => $template->slug, 'category' => $template->category] : null;
        }

        $preferredPath = preg_match('/\A[a-zA-Z0-9_-]+\z/', $slug)
            ? resource_path("js/Presenters/templates/{$slug}.json")
            : null;
        $paths = $preferredPath && is_file($preferredPath)
            ? [$preferredPath, ...(glob(resource_path('js/Presenters/templates/*.json')) ?: [])]
            : (glob(resource_path('js/Presenters/templates/*.json')) ?: []);
        foreach ($paths as $path) {
            $contents = file_get_contents($path);
            if ($contents === false) {
                throw new \RuntimeException("Unable to read presenter template: {$path}");
            }

            $manifest = json_decode($contents, true, flags: JSON_THROW_ON_ERROR);
            if (! is_array($manifest)) {
                throw new \RuntimeException("Invalid presenter template: {$path}");
            }
            if (($manifest['slug'] ?? pathinfo($path, PATHINFO_FILENAME)) !== $slug) {
                continue;
            }
            $category = $manifest['category'] ?? 'General Crowdsourcing';
            if (! is_string($category) || mb_strlen($category) > 100) {
                throw new \RuntimeException("Invalid category for presenter template: {$slug}");
            }

            return ['slug' => $slug, 'category' => $category];
        }

        return null;
    }

    /**
     * Whether brand-new templates discovered on disk should start enabled automatically
     * (true) or require an admin to enable them first (false).
     */
    public function autoEnableNewTemplates(): bool
    {
        if (! Schema::hasTable('site_settings')) {
            return true;
        }

        $val = DB::table('site_settings')->where('key', self::POLICY_KEY)->value('value');
        if ($val === null) {
            return (bool) env('CITSCI_AUTO_ENABLE_NEW_TEMPLATES', true);
        }

        return $val === '1' || strtolower((string) $val) === 'true';
    }

    public function setAutoEnableNewTemplates(bool $autoEnable): void
    {
        if (! Schema::hasTable('site_settings')) {
            return;
        }

        DB::table('site_settings')->updateOrInsert(
            ['key' => self::POLICY_KEY],
            ['value' => $autoEnable ? '1' : '0', 'updated_at' => now()]
        );
    }

    /**
     * Scan resources/js/Presenters/templates/*.json and sync with presenter_templates table.
     *
     * @return list<array<string, mixed>>
     */
    public function syncFromDisk(): array
    {
        $files = glob(resource_path('js/Presenters/templates/*.json')) ?: [];
        $discovered = [];

        foreach ($files as $file) {
            $raw = @file_get_contents($file);
            if ($raw === false) {
                continue;
            }
            $manifest = json_decode($raw, true);
            if (! is_array($manifest)) {
                continue;
            }

            $slug = (string) ($manifest['slug'] ?? pathinfo($file, PATHINFO_FILENAME));
            $discovered[$slug] = [
                'slug' => $slug,
                'name' => (string) ($manifest['label'] ?? $slug),
                'short_label' => (string) ($manifest['shortLabel'] ?? $manifest['label'] ?? $slug),
                'category' => (string) ($manifest['category'] ?? 'General Crowdsourcing'),
                'kind' => (string) ($manifest['kind'] ?? 'schema'),
                'description' => (string) ($manifest['description'] ?? ''),
                'question' => (string) ($manifest['question'] ?? ''),
                'expected_task_fields' => is_array($manifest['expectedTaskFields'] ?? null)
                    ? array_values($manifest['expectedTaskFields'])
                    : ['image_url', 'question'],
            ];
        }

        if (! Schema::hasTable('presenter_templates')) {
            return array_values(array_map(fn ($item) => [...$item, 'is_enabled' => true], $discovered));
        }

        $existingBySlug = PresenterTemplate::where('is_custom', false)->get()->keyBy('slug');
        $autoEnable = $this->autoEnableNewTemplates();
        $isInitialSeed = $existingBySlug->isEmpty();

        foreach ($discovered as $slug => $meta) {
            if ($existingBySlug->has($slug)) {
                // Keep admin's is_enabled choice untouched while refreshing code metadata
                $existingBySlug[$slug]->update([
                    'name' => $meta['name'],
                    'short_label' => $meta['short_label'],
                    'category' => $meta['category'],
                    'kind' => $meta['kind'],
                    'description' => $meta['description'],
                    'question' => $meta['question'],
                    'expected_task_fields' => $meta['expected_task_fields'],
                ]);
            } else {
                PresenterTemplate::create([
                    ...$meta,
                    'is_enabled' => $isInitialSeed ? true : $autoEnable,
                ]);
            }
        }

        return PresenterTemplate::where('is_custom', false)->orderBy('category')
            ->orderBy('name')
            ->get()
            ->map(fn (PresenterTemplate $t) => $t->toArray())
            ->all();
    }

    /**
     * All discovered templates (including disabled ones) for Admin management.
     *
     * @return list<array<string, mixed>>
     */
    public function all(): array
    {
        return $this->syncFromDisk();
    }

    /**
     * Only admin-enabled templates for Project Create / Manage / Public APIs.
     *
     * @return list<array<string, mixed>>
     */
    public function enabled(): array
    {
        return array_values(array_filter(
            $this->syncFromDisk(),
            fn (array $t) => (bool) ($t['is_enabled'] ?? true)
        ));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function availableForOwner(int $userId): array
    {
        return [
            ...$this->enabled(),
            ...PresenterTemplate::where('is_custom', true)->where('owner_id', $userId)
                ->orderBy('name')->get()->toArray(),
        ];
    }
}
