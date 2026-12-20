<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Inertia\Inertia;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectResetTestRunsTest extends TestCase
{
    use DatabaseTransactions;

    public function test_contribution_page_only_marks_a_nonempty_fully_completed_project_as_complete(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Completion Celebration',
            'short_name' => 'completion-celebration',
            'visibility' => 'public',
            'published' => true,
            'n_answers_default' => 1,
            'feature_image_path' => 'project-feature-images/celebration.jpg',
        ]);
        $url = "/projects/{$project->short_name}/contribute";

        $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Contribute')
            ->where('projectCompleted', false)
            ->has('completedSamples', 0));

        $completed = Task::create([
            'project_id' => $project->id,
            'n_answers' => 1,
            'state' => 'completed',
        ]);
        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $completed->id,
            'info' => ['answer' => 'Not yet displayed'],
        ]);
        $ongoing = Task::create([
            'project_id' => $project->id,
            'n_answers' => 1,
            'state' => 'ongoing',
        ]);

        $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('projectCompleted', false)
            ->has('completedSamples', 1));

        $ongoing->update(['state' => 'completed']);

        $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('projectCompleted', true)
            ->where('project.feature_image_url', '/storage/project-feature-images/celebration.jpg'));
    }

    public function test_completed_project_shows_up_to_three_tasks_with_submissions_and_review_status(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Completed records',
            'short_name' => 'completed-records',
            'visibility' => 'public',
            'published' => true,
            'n_answers_default' => 1,
        ]);
        $otherProject = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Other project',
            'short_name' => 'other-records',
            'visibility' => 'public',
            'published' => true,
            'n_answers_default' => 1,
        ]);
        $otherTask = Task::create(['project_id' => $otherProject->id, 'state' => 'completed', 'n_answers' => 1]);
        TaskRun::create(['project_id' => $otherProject->id, 'task_id' => $otherTask->id, 'info' => ['answer' => 'Other project data']]);
        Task::create(['project_id' => $project->id, 'state' => 'completed', 'n_answers' => 1]);

        $tasks = collect(range(1, 4))->map(function (int $number) use ($project, $owner): Task {
            $task = Task::create([
                'project_id' => $project->id,
                'state' => 'completed',
                'n_answers' => 1,
                'info' => ['title' => "Record {$number}"],
            ]);
            TaskRun::create([
                'project_id' => $project->id,
                'task_id' => $task->id,
                'user_id' => $owner->id,
                'user_ip' => '192.0.2.42',
                'info' => ['transcription' => "Submission {$number}"],
            ]);

            return $task;
        });

        Result::create([
            'project_id' => $project->id,
            'task_id' => $tasks[0]->id,
            'last_version' => true,
            'info' => ['qa_approved' => true, 'consensus' => ['transcription' => 'Reviewed']],
        ]);
        Result::create([
            'project_id' => $project->id,
            'task_id' => $tasks[2]->id,
            'last_version' => false,
            'info' => ['qa_approved' => true],
        ]);
        Result::create([
            'project_id' => $project->id,
            'task_id' => $tasks[2]->id,
            'last_version' => true,
            'info' => ['qa_approved' => false],
        ]);

        $url = "/projects/{$project->short_name}/contribute";
        $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('projectCompleted', true)
            ->has('completedSamples', 3)
            ->where('completedSamples.0.id', $tasks[0]->id)
            ->where('completedSamples.0.info.title', 'Record 1')
            ->where('completedSamples.0.submissions.0.info.transcription', 'Submission 1')
            ->missing('completedSamples.0.submissions.0.user_id')
            ->missing('completedSamples.0.submissions.0.user_ip')
            ->where('completedSamples.0.qaApproved', true)
            ->where('completedSamples.0.consensus.transcription', 'Reviewed')
            ->where('completedSamples.1.qaApproved', false)
            ->where('completedSamples.2.qaApproved', false))
            ->assertDontSee('192.0.2.42')
            ->assertDontSee('Other project data')
            ->assertDontSee('Submission 4');

        $this->withHeaders([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => Inertia::getVersion(),
            'X-Inertia-Partial-Component' => 'Projects/Contribute',
            'X-Inertia-Partial-Data' => 'projectCompleted,completedSamples',
        ])->get($url)->assertOk()
            ->assertJsonPath('props.projectCompleted', true)
            ->assertJsonPath('props.completedSamples.0.submissions.0.info.transcription', 'Submission 1');
    }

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
        $this->actingAs($owner)->get("/projects/{$project->short_name}/contribute")->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('completedSamples', 1));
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
