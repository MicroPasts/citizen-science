<?php

namespace App\Http\Controllers;

use App\Services\LocaleSettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminLocaleController extends Controller
{
    public function index(Request $request, LocaleSettingsService $locales): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        return Inertia::render('Admin/Locales', [
            'allLocales' => array_values($locales->allLocales()),
            'enabledCodes' => $locales->enabledCodes(),
            'defaultLocale' => $locales->defaultLocale(),
        ]);
    }

    public function update(Request $request, LocaleSettingsService $locales): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $allCodes = array_keys($locales->allLocales());

        $validated = $request->validate([
            'enabled' => ['required', 'array', 'min:1'],
            'enabled.*' => ['string', 'in:'.implode(',', $allCodes)],
        ]);

        $locales->setEnabledCodes($validated['enabled']);

        return back()->with('success', 'Supported interface languages updated.');
    }
}
