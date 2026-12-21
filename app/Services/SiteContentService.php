<?php

namespace App\Services;

use App\Models\SiteContentTranslation;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class SiteContentService
{
    /**
     * @return array<string, array{label: string, section: string, type: string, fallback: string, interface_key?: string}>
     */
    public function definitions(?string $group = null): array
    {
        $definitions = [
            'home.hero.title' => ['label' => 'Hero title', 'section' => 'Hero (default theme)', 'type' => 'text', 'fallback' => 'Turn collective insight into structured research data'],
            'home.hero.description' => ['label' => 'Hero description', 'section' => 'Hero (default theme)', 'type' => 'textarea', 'fallback' => 'Launch micro-tasking projects in minutes. Import tasks from Museum APIs, IIIF, Linked Art, CSV, or Google Docs & Sheets.'],
            'home.theme.hero.eyebrow' => ['label' => 'Eyebrow', 'section' => 'Hero (MicroPasts theme)', 'type' => 'text', 'fallback' => 'Power high quality research'],
            'home.theme.hero.title' => ['label' => 'Title', 'section' => 'Hero (MicroPasts theme)', 'type' => 'text', 'fallback' => 'Help us fuel the research of museums and heritage institutions'],
            'home.theme.hero.description' => ['label' => 'Description', 'section' => 'Hero (MicroPasts theme)', 'type' => 'textarea', 'fallback' => 'A collaborative open-source citizen science powered project, built on a partnership between volunteers and professionals.'],
            'home.theme.hero.explore_cta' => ['label' => 'Explore projects button', 'section' => 'Hero (MicroPasts theme)', 'type' => 'text', 'fallback' => 'Explore Projects'],
            'home.theme.hero.launch_cta' => ['label' => 'Launch project button', 'section' => 'Hero (MicroPasts theme)', 'type' => 'text', 'fallback' => 'Launch a Project'],
            'home.intro.eyebrow' => ['label' => 'Introduction label', 'section' => 'Introduction', 'type' => 'text', 'fallback' => 'MicroPasts Crowdsourcing'],
            'home.intro.title' => ['label' => 'Introduction title', 'section' => 'Introduction', 'type' => 'text', 'fallback' => 'Open Heritage Crowdsourcing Projects'],
            'home.intro.description' => ['label' => 'Introduction description', 'section' => 'Introduction', 'type' => 'textarea', 'fallback' => 'Explore active citizen science projects from museums, archives, and archaeological research teams. Filter by task type or open license, transcribe historic records, annotate IIIF images, or review 3D heritage models — every contribution is published openly for research.'],
            'home.projects.title' => ['label' => 'Projects title', 'section' => 'Projects', 'type' => 'text', 'fallback' => 'Published Projects'],
            'home.projects.description' => ['label' => 'Projects description', 'section' => 'Projects', 'type' => 'text', 'fallback' => 'Filter by presenter type, open license, or keyword to find a project.'],
            'home.projects.empty_title' => ['label' => 'No results title', 'section' => 'Projects', 'type' => 'text', 'fallback' => 'No matching projects found'],
            'home.projects.empty_description' => ['label' => 'No results description', 'section' => 'Projects', 'type' => 'text', 'fallback' => 'Try adjusting your filters or clearing the search query.'],
            'home.filters.search' => ['label' => 'Search placeholder', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'Search projects…'],
            'home.filters.all_types' => ['label' => 'All project types', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'All Project Types'],
            'home.filters.all_licenses' => ['label' => 'All licenses', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'All Licenses'],
            'home.filters.newest' => ['label' => 'Newest sort', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'Newest'],
            'home.filters.active' => ['label' => 'Most active sort', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'Most Active'],
            'home.filters.most_tasks' => ['label' => 'Most tasks sort', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'Most Tasks'],
            'home.filters.project' => ['label' => 'Singular project count', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'project'],
            'home.filters.projects' => ['label' => 'Plural project count', 'section' => 'Filters', 'type' => 'text', 'fallback' => 'projects'],
            'home.cards.curated_by' => ['label' => 'Curated by label', 'section' => 'Project cards', 'type' => 'text', 'fallback' => 'Curated by'],
            'home.cards.community' => ['label' => 'Fallback owner', 'section' => 'Project cards', 'type' => 'text', 'fallback' => 'Community'],
            'home.cards.description' => ['label' => 'Missing description', 'section' => 'Project cards', 'type' => 'text', 'fallback' => 'Help classify, transcribe, and enrich this research collection.'],
            'home.cards.tasks' => ['label' => 'Tasks label', 'section' => 'Project cards', 'type' => 'text', 'fallback' => 'tasks'],
            'home.cards.runs' => ['label' => 'Runs label', 'section' => 'Project cards', 'type' => 'text', 'fallback' => 'runs'],
            'home.actions.go' => ['label' => 'Apply filters', 'section' => 'Buttons & action labels', 'type' => 'text', 'fallback' => 'Go', 'interface_key' => 'common.go'],
            'home.actions.clear' => ['label' => 'Clear filters', 'section' => 'Buttons & action labels', 'type' => 'text', 'fallback' => 'Clear all filters', 'interface_key' => 'common.clear_all'],
            'home.actions.contribute' => ['label' => 'Contribute', 'section' => 'Buttons & action labels', 'type' => 'text', 'fallback' => 'Contribute', 'interface_key' => 'project.contribute'],
            'home.actions.manage' => ['label' => 'Manage', 'section' => 'Buttons & action labels', 'type' => 'text', 'fallback' => 'Manage', 'interface_key' => 'home.manage'],
        ];

        $interfaceCatalog = $this->readLanguageFile('en');
        foreach ($interfaceCatalog as $interfaceKey => $fallback) {
            if ((str_starts_with($interfaceKey, 'ui.')
                    && ! str_starts_with($interfaceKey, 'ui.pages.admin.')
                    && ! str_starts_with($interfaceKey, 'ui.components.admin.'))
                || str_starts_with($interfaceKey, 'presenter.')
                || str_starts_with($interfaceKey, 'studio.')
                || str_starts_with($interfaceKey, 'fields.')) {
                continue;
            }

            $segments = explode('.', $interfaceKey);
            $area = match ($segments[0]) {
                'ui' => str_starts_with($interfaceKey, 'ui.pages.admin.')
                    ? 'Admin interface · '.str($segments[3] ?? 'general')->replace('_', ' ')->headline()
                    : 'Admin shared interface',
                'badge' => 'Open Badges',
                'nav', 'menu', 'footer' => 'Navigation & footer',
                'support' => 'Support page',
                'project' => 'Projects',
                'settings' => 'User settings',
                'notifications' => 'Email notifications',
                'setup' => 'Setup',
                'common' => 'Common actions',
                'admin' => 'Admin · '.str($segments[1] ?? 'general')->replace('_', ' ')->headline(),
                default => 'Interface · '.str($segments[0])->replace('_', ' ')->headline(),
            };
            $definitions["interface.{$interfaceKey}"] = [
                'label' => $this->interfaceLabel($interfaceKey),
                'section' => $area,
                'type' => strlen((string) $fallback) > 100 ? 'textarea' : 'text',
                'fallback' => (string) $fallback,
                'interface_key' => $interfaceKey,
            ];
        }

        return array_filter(
            $definitions,
            fn (array $definition, string $key): bool => $group === null || str_starts_with($key, $group.'.'),
            ARRAY_FILTER_USE_BOTH
        );
    }

    /**
     * @return array<string, string>
     */
    public function for(string $locale, string $group = 'home'): array
    {
        return Cache::remember(
            $this->cacheKey($locale, $group),
            now()->addHour(),
            function () use ($locale, $group): array {
                $definitions = $this->definitions($group);
                $fallback = array_map(fn (array $definition) => $definition['fallback'], $definitions);
                $keys = array_keys($definitions);
                $english = SiteContentTranslation::where('locale', 'en')->whereIn('key', $keys)->pluck('value', 'key')->all();
                $localized = SiteContentTranslation::where('locale', $locale)->whereIn('key', $keys)
                    ->where(function ($query) {
                        $query->whereNotNull('updated_by')
                            ->orWhereNotIn('key', $this->interfaceBackedKeys());
                    })
                    ->pluck('value', 'key')
                    ->all();
                $interface = $this->interfaceTranslations($locale, $definitions);

                return array_merge($fallback, $english, $interface, $localized);
            }
        );
    }

    /**
     * @param  array<string, string>  $values
     */
    public function update(string $locale, array $values, int $updatedBy): void
    {
        $values = array_intersect_key($values, $this->definitions());

        DB::transaction(function () use ($locale, $values, $updatedBy): void {
            foreach ($values as $key => $value) {
                $value = trim($value);
                if ($value === '') {
                    SiteContentTranslation::where('key', $key)->where('locale', $locale)->delete();

                    continue;
                }

                SiteContentTranslation::updateOrCreate(
                    ['key' => $key, 'locale' => $locale],
                    ['value' => $value, 'updated_by' => $updatedBy]
                );
            }
        });

        Cache::forget($this->cacheKey($locale, 'home'));
        Cache::forever('site-i18n-version', (int) Cache::get('site-i18n-version', 2) + 1);
        if ($locale === 'en') {
            foreach (array_keys(config('citsci.locales')) as $enabledLocale) {
                Cache::forget($this->cacheKey($enabledLocale, 'home'));
            }
        }
    }

    /**
     * @return list<array{key: string, label: string, section: string, type: string, fallback: string, value: string}>
     */
    public function translationsForEditor(string $locale): array
    {
        $definitions = $this->definitions();
        $stored = SiteContentTranslation::where('locale', $locale)
            ->whereIn('key', array_keys($definitions))
            ->pluck('value', 'key');
        $interface = $this->interfaceTranslations($locale, $definitions);

        return array_map(
            fn (array $definition, string $key): array => [
                ...$definition,
                'fallback' => $stored[$key] ?? $interface[$key] ?? $definition['fallback'],
                'key' => $key,
                'value' => $stored[$key] ?? $interface[$key] ?? '',
            ],
            $definitions,
            array_keys($definitions)
        );
    }

    /**
     * Database-authored interface overrides, indexed by the locale JSON keys.
     *
     * @return array<string, string>
     */
    public function interfaceOverrides(string $locale): array
    {
        $definitions = array_filter(
            $this->definitions(),
            fn (array $definition): bool => isset($definition['interface_key'])
        );
        $stored = SiteContentTranslation::where('locale', $locale)
            ->whereIn('key', array_keys($definitions))
            ->whereNotNull('updated_by')
            ->pluck('value', 'key');
        $overrides = [];

        foreach ($definitions as $key => $definition) {
            if (isset($stored[$key])) {
                $overrides[$definition['interface_key']] = (string) $stored[$key];
            }
        }

        return $overrides;
    }

    /**
     * @return array<string, string>
     */
    public function sharedTranslations(string $locale, string $scope = 'public'): array
    {
        $version = (int) Cache::get('site-i18n-version', 2);

        return Cache::remember(
            "site-i18n:v{$version}:{$scope}:{$locale}",
            now()->addHour(),
            function () use ($locale, $scope): array {
                $fallback = $this->readLanguageFile('en');
                $localized = $this->readLanguageFile($locale);
                $translations = array_merge($fallback, $localized);
                $global = ['nav.', 'menu.', 'footer.', 'common.', 'ui.components.site_banners.', 'ui.components.cookie_consent_banner.', 'ui.components.pagination.', 'ui.components.project_media_modal.', 'ui.components.user_avatar.'];
                $prefixes = match ($scope) {
                    'home' => [...$global, 'ui.pages.home.', 'support.'],
                    'admin' => [...$global, 'ui.pages.admin.', 'ui.components.admin.', 'admin.', 'badge.admin.'],
                    'manage' => [...$global, 'ui.components.projects.manage.', 'ui.pages.projects.manage.', 'admin.', 'project.'],
                    'contribute' => [...$global, 'ui.pages.projects.contribute.', 'presenter.', 'studio.', 'fields.', 'project.'],
                    'editor' => array_keys($translations),
                    default => [...$global, 'ui.pages.'.$scope.'.', 'project.', 'support.', 'settings.', 'setup.', 'notifications.'],
                };

                $scoped = $scope === 'editor'
                    ? $translations
                    : array_filter(
                        $translations,
                        fn (string $key): bool => array_any(
                            $prefixes,
                            fn (string $prefix): bool => str_starts_with($key, $prefix)
                        ),
                        ARRAY_FILTER_USE_KEY
                    );

                return array_merge($scoped, $this->interfaceOverrides($locale));
            }
        );
    }

    private function cacheKey(string $locale, string $group): string
    {
        return "site-content:v5:{$group}:{$locale}";
    }

    /**
     * @param  array<string, array{interface_key?: string}>  $definitions
     * @return array<string, string>
     */
    private function interfaceTranslations(string $locale, array $definitions): array
    {
        $fallback = $this->readLanguageFile('en');
        $localized = $this->readLanguageFile($locale);
        $translations = array_merge($fallback, $localized);
        $resolved = [];

        foreach ($definitions as $key => $definition) {
            if (isset($definition['interface_key']) && isset($translations[$definition['interface_key']])) {
                $resolved[$key] = (string) $translations[$definition['interface_key']];
            }
        }

        return $resolved;
    }

    /**
     * @return list<string>
     */
    private function interfaceBackedKeys(): array
    {
        return array_keys(array_filter(
            $this->definitions(),
            fn (array $definition): bool => isset($definition['interface_key'])
        ));
    }

    /**
     * @return array<string, string>
     */
    private function readLanguageFile(string $locale): array
    {
        $path = lang_path("{$locale}.json");
        $decoded = is_file($path) ? json_decode((string) file_get_contents($path), true) : [];

        return is_array($decoded) ? $decoded : [];
    }

    private function interfaceLabel(string $interfaceKey): string
    {
        $segments = explode('.', $interfaceKey);
        $last = array_pop($segments);

        if ($last !== null && preg_match('/^[0-9a-f]{6}$/i', $last)) {
            $last = array_pop($segments);
        }

        return str($last ?? $interfaceKey)
            ->replace('_', ' ')
            ->headline()
            ->toString();
    }
}
