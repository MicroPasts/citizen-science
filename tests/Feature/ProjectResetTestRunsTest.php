<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ProjectResetTestRunsTest extends TestCase
{
    use DatabaseTransactions;

    public function test_owner_can_test_draft_project_and_clear_test_task_runs_while_stranger_cannot(): void
    {
        $owner = User::factory()->create();
        $stranger = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Pre-Launch Draft Project',
            'short_name' => 'draft-reset-'.uniqid(),
            'published' => false,
            'visibility' => 'draft',
            'n_answers_default' => 1,
        ]);

        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/test.jpg'],
            'n_answers' => 1,
            'state' => 'completed',
            'claimed_until' => now()->addMinutes(10),
        ]);

        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'user_id' => $owner->id,
            'info' => ['test_field' => 'sample'],
        ]);

        Result::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'info' => ['consensus' => ['test_field' => 'sample']],
        ]);

        // Owner can preview/contribute in draft mode; stranger is forbidden
        $this->actingAs($owner)->get("/projects/{$project->short_name}/contribute")->assertOk();
        $this->actingAs($stranger)->get("/projects/{$project->short_name}/contribute")->assertForbidden();

        // Stranger cannot reset test runs
        $this->actingAs($stranger)
            ->delete("/projects/{$project->short_name}/task-runs/reset")
            ->assertForbidden();

        // Owner resets all test task runs & results while keeping tasks intact
        $this->actingAs($owner)
            ->delete("/projects/{$project->short_name}/task-runs/reset")
            ->assertRedirect();

        $this->assertSame(0, TaskRun::where('project_id', $project->id)->count());
        $this->assertSame(0, Result::where('project_id', $project->id)->count());
        $this->assertSame(1, Task::where('project_id', $project->id)->count());

        $task->refresh();
        $this->assertSame('ongoing', $task->state);
        $this->assertNull($task->claimed_until);

        $this->assertDatabaseHas('audit_logs', [
            'actor_id' => $owner->id,
            'action' => 'project.task_runs.reset',
            'record_count' => 1,
        ]);
    }
}
