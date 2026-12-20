<?php

namespace App\Providers;

use App\Jobs\ImportMuseumSearchPage;
use App\Jobs\ImportTasksFromGoogle;
use App\Jobs\RunTaskImporter;
use App\Jobs\SyncMuseumConnectorDeltaJob;
use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Laravel\Telescope\IncomingEntry;
use Laravel\Telescope\Telescope;
use Laravel\Telescope\TelescopeApplicationServiceProvider;

class TelescopeServiceProvider extends TelescopeApplicationServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Telescope::night();

        $this->hideSensitiveRequestDetails();

        $isLocal = $this->app->environment('local');

        Telescope::filter(function (IncomingEntry $entry) use ($isLocal) {
            if ($entry->type === 'client_request'
                || ($entry->type === 'job' && in_array($entry->content['name'] ?? null, [
                    ImportMuseumSearchPage::class,
                    ImportTasksFromGoogle::class,
                    RunTaskImporter::class,
                    SyncMuseumConnectorDeltaJob::class,
                ], true))) {
                return false;
            }

            return $isLocal ||
                   $entry->isReportableException() ||
                   $entry->isFailedRequest() ||
                   $entry->isFailedJob() ||
                   $entry->isScheduledTask() ||
                   $entry->hasMonitoredTag();
        });
    }

    /**
     * Prevent sensitive request details from being logged by Telescope.
     */
    protected function hideSensitiveRequestDetails(): void
    {
        Telescope::hideRequestParameters(['_token', 'api_key', 'auth_header', 'access_token']);

        Telescope::hideRequestHeaders([
            'authorization',
            'cookie',
            'set-cookie',
            'x-csrf-token',
            'x-xsrf-token',
        ]);
    }

    /**
     * Register the Telescope gate.
     *
     * This gate determines who can access Telescope in non-local environments.
     */
    protected function gate(): void
    {
        Gate::define('viewTelescope', function (User $user) {
            return (bool) ($user->is_admin || ($user->role ?? null) === 'admin');
        });
    }
}
