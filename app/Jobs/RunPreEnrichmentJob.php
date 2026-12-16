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

    /** @var array<int, int> */
    public array $backoff = [10, 30, 60];

    public int $uniqueFor = 300;

    private const MAX_ATTEMPTS = 3;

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
        $task = Task::with('project')->find($this->taskId);
        if (! $task) {
            return;
        }

        $info = is_array($task->info) ? $task->info : [];
        $attempts = (int) ($info['pre_enrichment_attempts'] ?? 0);
        if ($attempts >= self::MAX_ATTEMPTS) {
            return;
        }

        $info['pre_enrichment_attempts'] = $attempts + 1;
        $task->update(['info' => $info]);

        $options = is_array($task->project?->info['pre_enrichment'] ?? null)
            ? $task->project->info['pre_enrichment']
            : [];

        $enriched = $enricher->enrich($info, $options);

        if ($enriched !== $info) {
            $task->update([
                'info' => array_merge($enriched, [
                    'pre_enriched_at' => now()->toIso8601String(),
                ]),
            ]);
        }
    }
}
