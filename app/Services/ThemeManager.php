<?php

namespace App\Services;

use Illuminate\Support\Facades\File;

class ThemeManager
{
    public function activeSlug(): string
    {
        $configured = app(InstanceSetupService::class)->configuredTheme();

        return $configured ?? (string) config('citsci.theme', 'default');
    }

    /**
     * Discover all themes in the /themes directory.
     *
     * @return list<array<string, mixed>>
     */
    public function all(): array
    {
        $path = config('citsci.themes_path', base_path('themes'));
        if (! File::isDirectory($path)) {
            return [];
        }

        $themes = [];
        foreach (File::directories($path) as $dir) {
            $slug = basename($dir);
            $manifestPath = $dir.'/theme.json';
            if (! File::exists($manifestPath)) {
                continue;
            }

            $meta = json_decode(File::get($manifestPath), true) ?: [];
            $cssPath = $dir.'/theme.css';

            $themes[] = [
                'slug' => $slug,
                'name' => $meta['name'] ?? ucfirst($slug),
                'description' => $meta['description'] ?? '',
                'author' => $meta['author'] ?? 'Custom',
                'version' => $meta['version'] ?? '1.0.0',
                'brand_name' => $meta['brand_name'] ?? config('app.name', 'MicroPasts CitSci'),
                'tokens' => $meta['tokens'] ?? [],
                'partners' => $meta['partners'] ?? null,
                'footer' => $meta['footer'] ?? null,
                'css' => File::exists($cssPath) ? File::get($cssPath) : '',
            ];
        }

        return $themes;
    }

    /**
     * Return the active theme definition, falling back to default.
     *
     * @return array<string, mixed>
     */
    public function active(): array
    {
        $all = $this->all();
        $slug = $this->activeSlug();

        $siteName = app(InstanceSetupService::class)->siteName();

        foreach ($all as $theme) {
            if ($theme['slug'] === $slug) {
                $theme['brand_name'] = $siteName ?: ($theme['brand_name'] ?? config('app.name', 'MicroPasts CitSci'));

                return $theme;
            }
        }

        return $all[0] ?? [
            'slug' => 'default',
            'name' => 'Default',
            'brand_name' => $siteName,
            'tokens' => [],
            'css' => '',
        ];
    }
}
