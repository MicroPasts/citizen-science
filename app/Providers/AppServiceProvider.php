<?php

namespace App\Providers;

use App\Contracts\PythonReducerClient;
use App\Contracts\TaskPreEnricher;
use App\Services\CompositePreEnricher;
use App\Services\Consensus\HttpPythonReducerClient;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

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
        RateLimiter::for('museum-api', function (object $job) {
            return Limit::perMinute(30)->by($job->config['provider'] ?? 'museum-api');
        });

        RateLimiter::for('iiif-fetch', function () {
            return Limit::perMinute(60)->by('iiif-fetch');
        });

        Gate::define('viewHorizon', function ($user = null) {
            return $user !== null && (bool) ($user->is_admin || ($user->role ?? null) === 'admin');
        });
    }
}
