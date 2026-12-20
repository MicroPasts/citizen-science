<?php

namespace App\Console\Commands;

use App\Jobs\IngestIiifResourceJob;
use App\Models\Project;
use App\Services\PublicHttpClient;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use RuntimeException;

class HarvestIiifChangeDiscoveryCommand extends Command
{
    protected $signature = 'citsci:harvest-iiif-changes';

    protected $description = 'Poll subscribed IIIF Change Discovery OrderedCollection endpoints and dispatch incremental ingestion jobs.';

    public function handle(PublicHttpClient $http): int
    {
        $dispatched = 0;
        $failed = false;

        Project::where('published', true)
            ->chunkById(50, function ($projects) use (&$dispatched, &$failed, $http) {
                foreach ($projects as $project) {
                    $info = is_array($project->info) ? $project->info : [];
                    $streamUrl = $info['iiif_change_discovery_url'] ?? null;

                    if (! is_string($streamUrl) || $streamUrl === '') {
                        continue;
                    }

                    $cursorKey = "iiif:discovery:cursor:{$project->id}";
                    $lastProcessed = Cache::get($cursorKey);

                    try {
                        $response = $http->request('GET', $streamUrl, 20);
                    } catch (RuntimeException $exception) {
                        $this->error("IIIF discovery failed for project {$project->id}: {$exception->getMessage()}");
                        $failed = true;

                        continue;
                    }

                    $payload = $response->json();
                    $items = is_array($payload['orderedItems'] ?? null) ? $payload['orderedItems'] : [];
                    $latestTime = $lastProcessed;

                    foreach ($items as $activity) {
                        if (! is_array($activity)) {
                            continue;
                        }

                        $endTime = $activity['endTime'] ?? null;
                        if ($lastProcessed && is_string($endTime) && $endTime <= $lastProcessed) {
                            continue;
                        }

                        IngestIiifResourceJob::dispatch($project->id, $activity);
                        $dispatched++;

                        if (is_string($endTime) && ($latestTime === null || $endTime > $latestTime)) {
                            $latestTime = $endTime;
                        }
                    }

                    if ($latestTime !== null) {
                        Cache::forever($cursorKey, $latestTime);
                    }
                }
            });

        $this->info("Dispatched {$dispatched} IIIF Change Discovery resource job(s).");

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
