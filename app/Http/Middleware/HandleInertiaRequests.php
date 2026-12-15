<?php

namespace App\Http\Middleware;

use App\Services\ThemeManager;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $themes = app(ThemeManager::class);

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'role' => $request->user()->role ?? ($request->user()->is_admin ? 'admin' : 'volunteer'),
                    'is_admin' => (bool) ($request->user()->is_admin || ($request->user()->role ?? null) === 'admin'),
                    'avatar_url' => $request->user()->avatar_url,
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'systemTheme' => fn () => $themes->active(),
            'availableThemes' => fn () => array_map(
                fn (array $t) => ['slug' => $t['slug'], 'name' => $t['name'], 'description' => $t['description']],
                $themes->all()
            ),
        ];
    }
}
