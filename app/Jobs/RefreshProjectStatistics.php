<?php

namespace App\Jobs;

use App\Models\Project;
use Illuminate\Contracts\Queue\ShouldBeUniqueUntilProcessing;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RefreshProjectStatistics implements ShouldBeUniqueUntilProcessing, ShouldQueue
{
    use Queueable;

    public int $timeout = 30;

    public int $tries = 3;

    public int $uniqueFor = 120;

    public function __construct(public int $projectId)
    {
        $this->onQueue('critical');
    }

    public function uniqueId(): string
    {
        return (string) $this->projectId;
    }

    public function handle(): void
    {
        $project = Project::find($this->projectId);
        if ($project) {
            $project->broadcastTaskCountsChanged();
        }
    }
}
