<?php

namespace App\Http\Controllers;

use App\Services\LocaleSettingsService;
use App\Services\SiteContentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminContentTranslationController extends Controller
{
    public function index(Request $request, SiteContentService $content, LocaleSettingsService $locales): Response
    {
        $this->ensureAdmin($request);
        $locale = (string) $request->query('locale', 'en');
        $enabled = $locales->enabledLocales();
        abort_unless(isset($enabled[$locale]), 404);

        return Inertia::render('Admin/ContentTranslations', [
            'locale' => $locale,
            'locales' => array_values($enabled),
            'entries' => $content->translationsForEditor($locale),
        ]);
    }

    public function update(Request $request, SiteContentService $content, LocaleSettingsService $locales): RedirectResponse
    {
        $this->ensureAdmin($request);
        $validated = $request->validate([
            'locale' => ['required', Rule::in(array_keys($locales->enabledLocales()))],
            'translations' => [
                'required',
                'array',
                function (string $attribute, mixed $value, \Closure $fail) use ($content): void {
                    if (! is_array($value) || array_diff(array_keys($value), array_keys($content->definitions())) !== []) {
                        $fail('The translations field contains an unsupported content key.');
                    }
                },
            ],
            'translations.*' => ['nullable', 'string', 'max:10000'],
        ]);
        $content->update($validated['locale'], $validated['translations'], $request->user()->id);

        return redirect()->route('admin.content_translations.index', ['locale' => $validated['locale']])
            ->with('success', 'Site content translations updated.');
    }

    private function ensureAdmin(Request $request): void
    {
        abort_unless($request->user()?->isAdmin(), 403);
    }
}
