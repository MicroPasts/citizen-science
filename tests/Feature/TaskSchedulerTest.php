<?php

namespace Tests\Feature;

use App\Jobs\EvaluateTaskConsensusJob;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\TaskScheduler;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Bus;
use Tests\TestCase;

class TaskSchedulerTest extends TestCase
{
    use DatabaseTransactions;

    private function project(int $nAnswers = 2): Project
    {
        $owner = User::factory()->create();

        return Project::create([
            'owner_id' => $owner->id,
            'name' => 'Scheduler Project',
            'short_name' => 'sched-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => $nAnswers,
        ]);
    }

    private function task(Project $project, array $attrs = []): Task
    {
        return Task::create($attrs + [
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/a.jpg'],
            'n_answers' => $project->n_answers_default,
            'state' => 'ongoing',
        ]);
    }

    public function test_next_task_prefers_higher_priority_and_skips_completed_tasks(): void
    {
        $project = $this->project();
        $this->task($project, ['state' => 'completed', 'priority_0' => 1.0]);
        $low = $this->task($project, ['priority_0' => 0.1]);
        $high = $this->task($project, ['priority_0' => 0.9]);

        $next = app(TaskScheduler::class)->nextTask($project, User::factory()->create(), null);

        $this->assertSame($high->id, $next->id);
        $this->assertNotSame($low->id, $next->id);
    }

    public function test_next_task_excludes_tasks_the_user_already_answered(): void
    {
        $project = $this->project();
        $user = User::factory()->create();
        $answered = $this->task($project);
        $fresh = $this->task($project);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $answered->id, 'user_id' => $user->id, 'info' => ['a' => 1]]);

        $next = app(TaskScheduler::class)->nextTask($project, $user, null);

        $this->assertSame($fresh->id, $next->id);
    }

    public function test_next_task_returns_null_when_user_has_answered_everything(): void
    {
        $project = $this->project();
        $user = User::factory()->create();
        $task = $this->task($project);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $task->id, 'user_id' => $user->id, 'info' => ['a' => 1]]);

        $this->assertNull(app(TaskScheduler::class)->nextTask($project, $user, null));
    }

    public function test_next_task_prefers_unclaimed_over_actively_leased_tasks(): void
    {
        $project = $this->project();
        $leased = $this->task($project, ['claimed_until' => now()->addMinutes(5)]);
        $free = $this->task($project);

        $next = app(TaskScheduler::class)->nextTask($project, User::factory()->create(), null);

        $this->assertSame($free->id, $next->id);
        $this->assertNotSame($leased->id, $next->id);
    }

    public function test_anonymous_ip_runs_are_tracked_separately_for_exclusion(): void
    {
        $project = $this->project();
        $answered = $this->task($project);
        $other = $this->task($project);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $answered->id, 'user_ip' => '192.0.2.1', 'info' => ['a' => 1]]);

        $this->assertSame($other->id, app(TaskScheduler::class)->nextTask($project, null, '192.0.2.1')->id);
        $this->assertSame($answered->id, app(TaskScheduler::class)->nextTask($project, null, '192.0.2.2')->id);
    }

    public function test_submit_run_completes_task_dispatches_consensus_and_releases_lease(): void
    {
        Bus::fake([EvaluateTaskConsensusJob::class]);
        $project = $this->project(1);
        $user = User::factory()->create();
        $task = $this->task($project, ['n_answers' => 1, 'claimed_until' => now()->addMinutes(2)]);

        $run = app(TaskScheduler::class)->submitRun($project, $task, ['answer' => 'Axe'], $user, null);

        $this->assertSame($task->id, $run->task_id);
        $this->assertNull($run->user_ip);
        $task->refresh();
        $this->assertSame('completed', $task->state);
        $this->assertNull($task->claimed_until);
        Bus::assertDispatched(EvaluateTaskConsensusJob::class);
        $this->assertDatabaseHas('annotations', ['task_run_id' => $run->id, 'annotation_type' => 'w3c_2d']);
    }

    public function test_submit_run_below_redundancy_keeps_task_ongoing_and_stores_ip_for_anonymous(): void
    {
        Bus::fake([EvaluateTaskConsensusJob::class]);
        $project = $this->project(3);
        $task = $this->task($project);

        $run = app(TaskScheduler::class)->submitRun($project, $task, ['answer' => 'x'], null, '192.0.2.5');

        $this->assertSame('192.0.2.5', $run->user_ip);
        $this->assertNull($run->user_id);
        $this->assertSame('ongoing', $task->fresh()->state);
        Bus::assertNotDispatched(EvaluateTaskConsensusJob::class);
    }

    public function test_submit_run_with_valid_coordinates_creates_georeference_annotation(): void
    {
        Bus::fake([EvaluateTaskConsensusJob::class]);
        $project = $this->project(3);
        $task = $this->task($project);

        $run = app(TaskScheduler::class)->submitRun($project, $task, ['lat' => 51.5, 'lon' => -0.12], User::factory()->create(), null);

        $this->assertDatabaseHas('annotations', ['task_run_id' => $run->id, 'annotation_type' => 'georeference_gcp']);
    }

    public function test_submit_run_ignores_out_of_range_coordinates(): void
    {
        Bus::fake([EvaluateTaskConsensusJob::class]);
        $project = $this->project(3);
        $task = $this->task($project);

        $run = app(TaskScheduler::class)->submitRun($project, $task, ['lat' => 123, 'lon' => 500], User::factory()->create(), null);

        $this->assertDatabaseHas('annotations', ['task_run_id' => $run->id, 'annotation_type' => 'w3c_2d']);
    }

    public function test_user_progress_counts_distinct_tasks_per_user(): void
    {
        $project = $this->project();
        $user = User::factory()->create();
        $a = $this->task($project);
        $this->task($project);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $a->id, 'user_id' => $user->id, 'info' => ['a' => 1]]);

        $this->assertSame(['done' => 1, 'total' => 2], app(TaskScheduler::class)->userProgress($project, $user, null));
        $this->assertSame(['done' => 0, 'total' => 2], app(TaskScheduler::class)->userProgress($project, User::factory()->create(), null));
    }
}
