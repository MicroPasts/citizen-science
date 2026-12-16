<?php

namespace App\Jobs;

use App\Events\CampaignProgressUpdated;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class BroadcastCampaignProgressJob implements ShouldQueue
{
    use Queueable;

    public int $timeout = 30;

    public int $tries = 2;

    public function __construct(
        public int $projectId,
        public array $context = [],
    ) {
        $this->onQueue('critical');
    }

    public function handle(): void
    {
        $project = Project::find($this->projectId);
        if (! $project) {
            return;
        }

        $totalTasks = Task::where('project_id', $project->id)->count();
        $completedTasks = Task::where('project_id', $project->id)
            ->where('state', 'completed')
            ->count();

        $progressPercent = $totalTasks > 0
            ? round(($completedTasks / $totalTasks) * 100, 2)
            : 0.0;

        event(new CampaignProgressUpdated($project->id, array_merge($this->context, [
            'total_tasks' => $totalTasks,
            'completed_tasks' => $completedTasks,
            'progress_percent' => $progressPercent,
        ])));
    }
}
