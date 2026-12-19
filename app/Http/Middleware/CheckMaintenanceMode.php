<?php

namespace App\Http\Middleware;

use App\Services\SiteSettingsService;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CheckMaintenanceMode
{
    public function handle(Request $request, Closure $next): Response
    {
        $settings = app(SiteSettingsService::class)->all();
        if (! ($settings['maintenance_enabled'] ?? false)) {
            return $next($request);
        }

        // Allow admins to bypass maintenance mode completely
        if ($request->user()?->isAdmin()) {
            return $next($request);
        }

        // Always allow auth routes & healthcheck so admins can sign in
        if (
            $request->is('login', 'logout', 'two-factor-challenge', 'auth/*', 'up', 'locale')
        ) {
            return $next($request);
        }

        $request->attributes->set('metadata_route', 'maintenance');

        return Inertia::render('Maintenance', [
            'message' => $settings['maintenance_message'] ?? 'We are currently performing scheduled maintenance. Please check back shortly.',
        ])->toResponse($request)->setStatusCode(503);
    }
}
