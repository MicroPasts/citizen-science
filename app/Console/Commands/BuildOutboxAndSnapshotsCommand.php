<?php

namespace App\Console\Commands;

use App\Jobs\BuildCitableSnapshotJob;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Console\Command;

class BuildOutboxAndSnapshotsCommand extends Command
{
    protected $signature = 'citsci:build-outbox-snapshots';

    protected $description = 'Regenerate W3C AnnotationCollection outbox feeds and build citable dataset snapshots for completed campaigns.';

    public function handle(): int
    {
        $dispatched = 0;

        Project::where('published', true)
            ->chunkById(50, function ($projects) use (&$dispatched) {
                foreach ($projects as $project) {
                    $total = Task::where('project_id', $project->id)
                        ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                        ->count();
                    if ($total === 0) {
                        continue;
                    }

                    $completed = Task::where('project_id', $project->id)
                        ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                        ->where('state', 'completed')
                        ->count();

                    // Build citable snapshot & refresh outbox when campaign reaches 100% retirement
                    if ($completed === $total) {
                        BuildCitableSnapshotJob::dispatch($project->id);
                        $dispatched++;
                    }
                }
            });

        $this->info("Dispatched {$dispatched} citable snapshot & outbox job(s).");

        return self::SUCCESS;
    }
}
