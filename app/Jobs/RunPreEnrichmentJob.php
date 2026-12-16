<?php

namespace App\Jobs;

use App\Contracts\TaskPreEnricher;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class RunPreEnrichmentJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 300;

    public int $tries = 3;

    public int $uniqueFor = 300;

    public function __construct(public int $taskId)
    {
        $this->onQueue('default');
    }

    public function uniqueId(): string
    {
        return "pre-enrich:task:{$this->taskId}";
    }

    public function handle(TaskPreEnricher $enricher): void
    {
        $task = Task::find($this->taskId);
        if (! $task) {
            return;
        }

        $info = is_array($task->info) ? $task->info : [];
        $enriched = $enricher->enrich($info);

        if ($enriched !== $info) {
            $task->update([
                'info' => array_merge($enriched, [
                    'pre_enriched_at' => now()->toIso8601String(),
                ]),
            ]);
        }
    }
}
