<?php

namespace App\Http\Middleware;

use App\Services\LocaleSettingsService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpFoundation\Response;

class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $service = app(LocaleSettingsService::class);
        $supported = $service->enabledCodes();
        $default = in_array($service->defaultLocale(), $supported, true)
            ? $service->defaultLocale()
            : ($supported[0] ?? 'en');

        $candidate = $request->session()->get('locale')
            ?? $request->user()?->locale
            ?? $request->getPreferredLanguage($supported)
            ?? $default;

        $locale = in_array($candidate, $supported, true) ? $candidate : $default;

        App::setLocale($locale);

        return $next($request);
    }
}
