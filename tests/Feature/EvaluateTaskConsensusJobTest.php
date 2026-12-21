<?php

namespace Tests\Feature;

use App\Contracts\PythonReducerClient;
use App\Jobs\BroadcastCampaignProgressJob;
use App\Jobs\EvaluateTaskConsensusJob;
use App\Jobs\SyncSearchIndexJob;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\Consensus\PostgisSpatialReducer;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Bus;
use Mockery;
use Tests\TestCase;

class EvaluateTaskConsensusJobTest extends TestCase
{
    use DatabaseTransactions;

    private function taskWithRuns(int $nAnswers, int $runs): Task
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Consensus Project',
            'short_name' => 'consensus-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => $nAnswers,
        ]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/a.jpg'],
            'n_answers' => $nAnswers,
            'state' => 'ongoing',
        ]);
        for ($i = 0; $i < $runs; $i++) {
            TaskRun::create([
                'project_id' => $project->id,
                'task_id' => $task->id,
                'user_id' => User::factory()->create()->id,
                'info' => ['answer' => 'Axe'],
            ]);
        }

        return $task;
    }

    private function handle(int $taskId): void
    {
        (new EvaluateTaskConsensusJob($taskId))->handle(
            Mockery::mock(PostgisSpatialReducer::class)->shouldIgnoreMissing(),
            Mockery::mock(PythonReducerClient::class)->shouldIgnoreMissing(),
        );
    }

    public function test_missing_task_is_ignored(): void
    {
        Bus::fake();

        $this->handle(999999999);

        Bus::assertNothingDispatched();
    }

    public function test_task_is_not_retired_until_replication_threshold_is_reached(): void
    {
        Bus::fake();
        $task = $this->taskWithRuns(3, 2);

        $this->handle($task->id);

        $this->assertSame('ongoing', $task->fresh()->state);
        Bus::assertNotDispatched(BroadcastCampaignProgressJob::class);
        Bus::assertNotDispatched(SyncSearchIndexJob::class);
    }

    public function test_job_uses_critical_queue_and_task_scoped_unique_id(): void
    {
        $job = new EvaluateTaskConsensusJob(42);

        $this->assertSame('critical', $job->queue);
        $this->assertSame('evaluate-consensus:task:42', $job->uniqueId());
    }
}
