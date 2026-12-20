<?php

namespace App\Jobs;

use App\Contracts\PythonReducerClient;
use App\Models\ProjectStage;
use App\Models\Task;
use App\Services\Consensus\PostgisSpatialReducer;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class EvaluateTaskConsensusJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 90;

    public int $tries = 3;

    public int $uniqueFor = 120;

    public function __construct(public int $taskId)
    {
        $this->onQueue('critical');
    }

    public function uniqueId(): string
    {
        return "evaluate-consensus:task:{$this->taskId}";
    }

    public function handle(
        PostgisSpatialReducer $spatialReducer,
        PythonReducerClient $pythonReducer
    ): void {
        $task = Task::with([
            'project',
            'taskRuns' => fn ($query) => $query->where('is_calibration', false),
        ])->find($this->taskId);
        if (! $task || $task->taskCalibration()->where('is_honeypot', true)->exists()) {
            return;
        }

        $requiredRuns = max(1, (int) ($task->n_answers ?: 3));
        if ($task->taskRuns->count() < $requiredRuns) {
            return;
        }

        // Run Tier-1 PostGIS ST_ClusterDBSCAN & Tier-2 Python sidecar consensus
        (new ReduceTaskConsensus($task->id))->handle($spatialReducer, $pythonReducer);

        // Retire the task once consensus is promoted
        if ($task->state !== 'completed') {
            $task->update([
                'state' => 'completed',
                'claimed_until' => null,
            ]);
        }

        // Trigger next chained stage (e.g. QA review) if configured
        $this->triggerNextStageIfPresent($task);

        // Push lightweight state delta over Laravel Reverb & sync Meilisearch
        BroadcastCampaignProgressJob::dispatch($task->project_id, [
            'event' => 'task_retired',
            'task_id' => $task->id,
        ]);

        SyncSearchIndexJob::dispatch($task->project_id, $task->id);
    }

    private function triggerNextStageIfPresent(Task $task): void
    {
        if (! $task->stage_id) {
            return;
        }

        $currentStage = ProjectStage::find($task->stage_id);
        if (! $currentStage) {
            return;
        }

        $nextStage = ProjectStage::where('project_id', $task->project_id)
            ->where('sequence', '>', $currentStage->sequence)
            ->orderBy('sequence')
            ->first();

        if (! $nextStage) {
            return;
        }

        $alreadySpawned = Task::where('project_id', $task->project_id)
            ->where('stage_id', $nextStage->id)
            ->where('parent_task_id', $task->id)
            ->exists();

        if ($alreadySpawned) {
            return;
        }

        Task::create([
            'project_id' => $task->project_id,
            'stage_id' => $nextStage->id,
            'parent_task_id' => $task->id,
            'state' => 'ongoing',
            'n_answers' => max(1, (int) ($nextStage->n_answers ?? 1)),
            'source_uri' => $task->source_uri,
            'info' => $task->info,
        ]);
        $task->project->broadcastTaskCountsChanged();
    }
}
