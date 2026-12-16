<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Services\LocaleSettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;

class LocaleController extends Controller
{
    public function update(Request $request, LocaleSettingsService $locales): RedirectResponse
    {
        $supported = $locales->enabledCodes();

        $validated = $request->validate([
            'locale' => ['required', 'string', 'in:'.implode(',', $supported)],
        ]);

        $locale = $validated['locale'];
        $request->session()->put('locale', $locale);
        App::setLocale($locale);

        if ($user = $request->user()) {
            $user->forceFill(['locale' => $locale])->save();
        }

        return back();
    }

    public function updateProjectTranslations(Request $request, Project $project): RedirectResponse
    {
        $user = $request->user();
        $isAllowed = $user && (
            $user->is_admin
            || ($user->role ?? null) === 'admin'
            || $project->owner_id === $user->id
            || $project->collaborators()->where('users.id', $user->id)->exists()
        );

        abort_unless($isAllowed, 403);

        $supported = array_keys(config('citsci.locales', ['en' => []]));

        $validated = $request->validate([
            'default_locale' => ['sometimes', 'string', 'in:'.implode(',', $supported)],
            'translations' => ['required', 'array'],
            'translations.*' => ['array'],
            'translations.*.name' => ['nullable', 'string', 'max:255'],
            'translations.*.description' => ['nullable', 'string'],
            'translations.*.goal_description' => ['nullable', 'string'],
            'translations.*.long_description' => ['nullable', 'string'],
            'translations.*.help_steps' => ['nullable', 'array'],
        ]);

        $filtered = array_intersect_key($validated['translations'], array_flip($supported));

        $project->update([
            'default_locale' => $validated['default_locale'] ?? $project->default_locale ?? 'en',
            'translations' => $filtered,
        ]);

        return back()->with('success', __('Project translations updated.'));
    }
}
