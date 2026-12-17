<?php

namespace App\Http\Controllers;

use App\Services\SiteSettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSiteSettingsController extends Controller
{
    public function index(Request $request, SiteSettingsService $settings): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        return Inertia::render('Admin/SiteSettings', [
            'settings' => $settings->all(),
        ]);
    }

    public function update(Request $request, SiteSettingsService $settings): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'announcement_enabled' => ['required', 'boolean'],
            'announcement_message' => ['nullable', 'string', 'max:1000'],
            'announcement_level' => ['required', 'string', 'in:info,warning,success'],
            'maintenance_enabled' => ['required', 'boolean'],
            'support_enabled' => ['nullable', 'boolean'],
            'support_payment_url' => ['nullable', 'url', 'max:500'],
            'support_intro' => ['nullable', 'string', 'max:1000'],
            'maintenance_message' => ['nullable', 'string', 'max:1000'],
            'beta_enabled' => ['required', 'boolean'],
            'beta_label' => ['nullable', 'string', 'max:32'],
            'beta_message' => ['nullable', 'string', 'max:500'],
            'invite_only_enabled' => ['sometimes', 'boolean'],
            'invite_only_message' => ['nullable', 'string', 'max:500'],
        ]);

        $settings->update($validated);

        return back()->with('success', 'Site settings updated.');
    }
}
