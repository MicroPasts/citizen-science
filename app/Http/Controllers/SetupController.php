<?php

namespace App\Http\Controllers;

use App\Services\InstanceSetupService;
use App\Services\LocaleSettingsService;
use App\Services\ThemeManager;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SetupController extends Controller
{
    public function show(
        InstanceSetupService $setup,
        ThemeManager $themes,
        LocaleSettingsService $locales,
    ): Response|RedirectResponse {
        if ($setup->isInstalled()) {
            return redirect('/')->with('error', 'This instance is already configured.');
        }

        return Inertia::render('Setup', [
            'defaults' => [
                'site_name' => $setup->siteName(),
                'theme' => $themes->activeSlug(),
                'default_locale' => $locales->defaultLocale(),
            ],
            'themes' => array_map(
                fn (array $t) => [
                    'slug' => $t['slug'],
                    'name' => $t['name'],
                    'description' => $t['description'] ?? '',
                ],
                $themes->all()
            ),
            'locales' => array_values($locales->allLocales()),
        ]);
    }

    public function store(
        Request $request,
        InstanceSetupService $setup,
        ThemeManager $themes,
        LocaleSettingsService $locales,
    ): RedirectResponse {
        abort_if($setup->isInstalled(), 403, 'This instance is already configured.');

        $themeSlugs = array_map(fn (array $t) => $t['slug'], $themes->all());
        $localeCodes = array_keys($locales->allLocales());

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'site_name' => ['required', 'string', 'max:120'],
            'theme' => ['required', 'string', Rule::in($themeSlugs ?: ['default'])],
            'default_locale' => ['required', 'string', Rule::in($localeCodes ?: ['en'])],
            'seed_demo' => ['sometimes', 'boolean'],
        ]);

        $admin = $setup->install([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'site_name' => $validated['site_name'],
            'theme' => $validated['theme'],
            'default_locale' => $validated['default_locale'],
            'seed_demo' => (bool) ($validated['seed_demo'] ?? false),
        ]);

        Auth::login($admin);
        $request->session()->regenerate();

        return redirect('/dashboard')->with(
            'success',
            'Instance setup complete. Welcome, '.$admin->name.'!'
        );
    }
}
