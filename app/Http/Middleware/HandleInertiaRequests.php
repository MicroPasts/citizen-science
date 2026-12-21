<?php

namespace App\Http\Middleware;

use App\Services\LocaleSettingsService;
use App\Services\PageMetadata;
use App\Services\SiteContentService;
use App\Services\SiteSettingsService;
use App\Services\ThemeManager;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $themes = app(ThemeManager::class);

        return [
            ...parent::share($request),
            'seo' => fn () => app(PageMetadata::class)->forRequest($request),
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'role' => $request->user()->role ?? ($request->user()->is_admin ? 'admin' : 'volunteer'),
                    'is_admin' => (bool) ($request->user()->is_admin || ($request->user()->role ?? null) === 'admin'),
                    'can_create_projects' => $request->user()->canCreateProjects(),
                    'avatar_url' => $request->user()->avatar_url,
                ] : null,
                'impersonating' => $request->session()->has('impersonator_id'),
                'impersonator_name' => $request->session()->get('impersonator_name'),
            ],
            'monitoring' => [
                'horizon_url' => fn () => $request->user()?->can('viewHorizon') && Route::has('horizon.index')
                    ? route('horizon.index')
                    : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'systemTheme' => fn () => $themes->active(),
            'availableThemes' => fn () => array_map(
                fn (array $t) => ['slug' => $t['slug'], 'name' => $t['name'], 'description' => $t['description']],
                $themes->all()
            ),
            'i18n' => fn () => $this->sharedI18n(),
            'siteSettings' => fn () => app(SiteSettingsService::class)->all(),
        ];
    }

    private function sharedI18n(): array
    {
        $locale = app()->getLocale();
        $locales = app(LocaleSettingsService::class)->enabledLocales();
        $current = $locales[$locale] ?? ['code' => $locale, 'name' => strtoupper($locale), 'native' => strtoupper($locale), 'dir' => 'ltr'];

        $translations = app(SiteContentService::class)->sharedTranslations(
            $locale,
            $this->translationScope(request())
        );

        return [
            'locale' => $locale,
            'dir' => $current['dir'] ?? 'ltr',
            'supportedLocales' => array_values($locales),
            'translations' => $translations,
        ];
    }

    private function translationScope(Request $request): string
    {
        $path = trim($request->path(), '/');

        if (str_starts_with($path, 'admin/content-translations')) {
            return 'editor';
        }
        if (str_starts_with($path, 'projects/') && str_contains($path, '/contribute')) {
            return 'contribute';
        }
        if (str_starts_with($path, 'projects/') && str_contains($path, '/manage')) {
            return 'manage';
        }
        if (str_starts_with($path, 'admin')) {
            return 'admin';
        }
        if ($path === '' || $path === '/') {
            return 'home';
        }

        return str_replace('/', '.', $path);
    }
}
