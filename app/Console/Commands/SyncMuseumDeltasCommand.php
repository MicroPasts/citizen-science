<?php

namespace App\Console\Commands;

use App\Jobs\SyncMuseumConnectorDeltaJob;
use App\Models\Project;
use Illuminate\Console\Command;

class SyncMuseumDeltasCommand extends Command
{
    protected $signature = 'citsci:sync-museum-deltas';

    protected $description = 'Dispatch nightly rate-limited delta sync jobs for configured institutional museum connectors.';

    public function handle(): int
    {
        $dispatched = 0;

        Project::where('published', true)
            ->chunkById(50, function ($projects) use (&$dispatched) {
                foreach ($projects as $project) {
                    $info = is_array($project->info) ? $project->info : [];
                    $connector = $info['museum_connector'] ?? null;

                    if (! is_array($connector) || empty($connector['provider'])) {
                        continue;
                    }

                    SyncMuseumConnectorDeltaJob::dispatch($project->id, $connector);
                    $dispatched++;
                }
            });

        $this->info("Dispatched {$dispatched} museum delta sync job(s).");

        return self::SUCCESS;
    }
}
