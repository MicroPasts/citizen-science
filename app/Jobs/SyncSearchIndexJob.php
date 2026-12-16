<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SyncSearchIndexJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 120;

    public int $tries = 3;

    public int $uniqueFor = 60;

    public function __construct(
        public int $projectId,
        public ?int $taskId = null,
    ) {
        $this->onQueue('default');
    }

    public function uniqueId(): string
    {
        return "sync-search:project:{$this->projectId}:task:".($this->taskId ?? 'all');
    }

    public function handle(): void
    {
        $project = Project::find($this->projectId);
        if (! $project) {
            return;
        }

        try {
            if (method_exists($project, 'searchable')) {
                $project->searchable();
            }

            if ($this->taskId !== null) {
                $task = Task::find($this->taskId);
                if ($task && method_exists($task, 'searchable')) {
                    $task->searchable();
                }
            }
        } catch (\Throwable $e) {
            Log::warning('SyncSearchIndexJob skipped or failed to reach Meilisearch', [
                'project_id' => $this->projectId,
                'task_id' => $this->taskId,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
