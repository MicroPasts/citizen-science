<?php

namespace App\Http\Controllers;

use App\Models\BetaInvite;
use App\Services\SiteSettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminInviteController extends Controller
{
    public function index(Request $request, SiteSettingsService $settings): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $invites = BetaInvite::with('creator:id,name,email')
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (BetaInvite $invite) => [
                'id' => $invite->id,
                'code' => $invite->code,
                'email' => $invite->email,
                'max_uses' => $invite->max_uses,
                'uses_count' => $invite->uses_count,
                'expires_at' => $invite->expires_at?->toIso8601String(),
                'revoked_at' => $invite->revoked_at?->toIso8601String(),
                'note' => $invite->note,
                'created_at' => $invite->created_at?->toIso8601String(),
                'creator' => $invite->creator ? [
                    'id' => $invite->creator->id,
                    'name' => $invite->creator->name,
                ] : null,
                'is_valid' => $invite->isValid(),
                'register_url' => route('register', ['invite' => $invite->code]),
            ]);

        $siteSettings = $settings->all();

        return Inertia::render('Admin/Invites', [
            'invites' => $invites,
            'inviteOnlyEnabled' => (bool) ($siteSettings['invite_only_enabled'] ?? false),
            'inviteOnlyMessage' => (string) ($siteSettings['invite_only_message'] ?? ''),
        ]);
    }

    public function updateSettings(Request $request, SiteSettingsService $settings): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'invite_only_enabled' => ['required', 'boolean'],
            'invite_only_message' => ['nullable', 'string', 'max:500'],
        ]);

        $settings->update($validated);

        return back()->with('success', 'Invite-only settings updated.');
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'email' => ['nullable', 'email', 'max:255'],
            'max_uses' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'expires_in_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $invite = BetaInvite::create([
            'code' => BetaInvite::generateCode(),
            'email' => ! empty($validated['email']) ? strtolower(trim($validated['email'])) : null,
            'max_uses' => $validated['max_uses'] ?? 1,
            'expires_at' => ! empty($validated['expires_in_days'])
                ? now()->addDays((int) $validated['expires_in_days'])
                : null,
            'note' => ! empty($validated['note']) ? trim($validated['note']) : null,
            'created_by' => $request->user()->id,
        ]);

        return back()->with('success', "Invite {$invite->code} created.");
    }

    public function revoke(Request $request, BetaInvite $invite): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        if ($invite->revoked_at === null) {
            $invite->forceFill(['revoked_at' => now()])->save();
        }

        return back()->with('success', "Invite {$invite->code} revoked.");
    }

    public function destroy(Request $request, BetaInvite $invite): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $code = $invite->code;
        $invite->delete();

        return back()->with('success', "Invite {$code} deleted.");
    }
}
