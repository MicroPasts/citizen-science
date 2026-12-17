<?php

namespace App\Http\Middleware;

use App\Services\SiteSettingsService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckInviteOnlyMode
{
    public function handle(Request $request, Closure $next): Response
    {
        $settings = app(SiteSettingsService::class)->all();

        if (! ($settings['invite_only_enabled'] ?? false)) {
            return $next($request);
        }

        // Authenticated users get full access to the site.
        if ($request->user()) {
            return $next($request);
        }

        // Allow essential auth, landing, setup, and healthcheck routes for guests.
        if ($request->is(
            '/',
            'login',
            'logout',
            'register',
            'invite-request',
            'forgot-password',
            'reset-password',
            'reset-password/*',
            'two-factor-challenge',
            'two-factor-challenge/*',
            'auth/*',
            'locale',
            'setup',
            'up',
            'webhooks/*'
        )) {
            return $next($request);
        }

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'This platform is currently in closed beta (invite-only). Please sign in or register with an invite code.',
            ], 403);
        }

        return redirect()->route('home');
    }
}
