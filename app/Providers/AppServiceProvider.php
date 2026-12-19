<?php

namespace App\Providers;

use App\Contracts\PythonReducerClient;
use App\Contracts\TaskPreEnricher;
use App\Livewire\Pulse\ApiRequests;
use App\Services\CompositePreEnricher;
use App\Services\Consensus\HttpPythonReducerClient;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Laravel\Horizon\Horizon;
use Laravel\Pulse\Facades\Pulse;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Laravel\Sentinel\Sentinel;
use Laravel\Telescope\Telescope;
use Livewire\Livewire;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        if ($this->app->environment('local') && class_exists(\Laravel\Telescope\TelescopeServiceProvider::class)) {
            $this->app->register(\Laravel\Telescope\TelescopeServiceProvider::class);
            $this->app->register(TelescopeServiceProvider::class);
        }

        $this->app->bind(TaskPreEnricher::class, CompositePreEnricher::class);
        $this->app->bind(PythonReducerClient::class, HttpPythonReducerClient::class);
    }

    public function boot(): void
    {
        Sanctum::authenticateAccessTokensUsing(
            fn (PersonalAccessToken $token, bool $valid): bool => $valid && (bool) $token->tokenable?->is_active,
        );

        RateLimiter::for('api-v1', function (Request $request) {
            $user = $request->user('sanctum');

            return $user
                ? Limit::perMinute($user->api_rate_limit_per_minute ?? 120)->by('user:'.$user->getAuthIdentifier())
                : Limit::perMinute(60)->by('ip:'.$request->ip());
        });

        Livewire::component('api-requests', ApiRequests::class);
        Pulse::handleExceptionsUsing(fn (\Throwable $exception) => Log::error('Pulse monitoring failed.', ['exception' => $exception]));

        RateLimiter::for('museum-api', function (object $job) {
            return Limit::perMinute(30)->by($job->config['provider'] ?? 'museum-api');
        });

        RateLimiter::for('iiif-fetch', function () {
            return Limit::perMinute(60)->by('iiif-fetch');
        });

        Gate::define('viewHorizon', function ($user = null) {
            return $user !== null && $user->isAdmin();
        });

        Gate::define('viewTelescope', function ($user = null) {
            return $user !== null && $user->isAdmin();
        });

        Gate::define('viewPulse', function ($user = null) {
            return $user !== null && $user->isAdmin();
        });

        if (class_exists(Sentinel::class)) {
            $passthrough = new class
            {
                public function authorize(Request $request): bool
                {
                    return true;
                }
            };

            Sentinel::extend('horizon', fn () => $passthrough);
            Sentinel::extend('telescope', fn () => $passthrough);
        }

        if (class_exists(Horizon::class)) {
            Horizon::auth(function ($request) {
                return (bool) $request->user()?->isAdmin();
            });
        }

        if (class_exists(Telescope::class)) {
            Telescope::auth(function ($request) {
                return (bool) $request->user()?->isAdmin();
            });
        }
    }
}
