<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CrowdsourcingWorkflowTest extends TestCase
{
    use DatabaseTransactions;

    public function test_volunteer_can_claim_task_submit_run_track_progress_and_retire_task(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Bronze Age Workflow Test',
            'short_name' => 'workflow-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'allow_anonymous_contributors' => false,
            'n_answers_default' => 1,
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'image_classification',
                'schema' => [
                    ['key' => 'classification', 'label' => 'Classification', 'type' => 'select', 'required' => true, 'options' => ['Axe', 'Dagger']],
                ],
            ],
        ]);

        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/axe.jpg'],
            'n_answers' => 1,
            'state' => 'ongoing',
        ]);

        $this->actingAs($volunteer)->get("/projects/{$project->short_name}/contribute")
            ->assertInertia(fn (Assert $page) => $page->where('projectCompleted', false));

        // Initial progress is 0 of 1
        $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/userprogress")
            ->assertOk()
            ->assertJson(['done' => 0, 'total' => 1]);

        // Request next available task
        $newTaskRes = $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/newtask")
            ->assertOk();

        $this->assertSame($task->id, $newTaskRes->json('id'));

        // Submit a valid task run
        $this->actingAs($volunteer)
            ->postJson('/api/v1/taskruns', [
                'project_id' => $project->id,
                'task_id' => $task->id,
                'info' => ['classification' => 'Axe'],
            ])
            ->assertCreated()
            ->assertJsonPath('info.classification', 'Axe');

        $this->actingAs($volunteer)->get("/projects/{$project->short_name}/contribute")
            ->assertInertia(fn (Assert $page) => $page->where('projectCompleted', true));

        $this->actingAs(User::factory()->create())
            ->postJson('/api/v1/taskruns', [
                'project_id' => $project->id,
                'task_id' => $task->id,
                'info' => ['classification' => 'Axe'],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('task_id');
        $this->assertSame(1, $task->taskRuns()->count());

        // Progress is now 1 of 1
        $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/userprogress")
            ->assertOk()
            ->assertJson(['done' => 1, 'total' => 1]);

        // Task reached n_answers=1 so no more tasks are returned for this volunteer
        $afterRes = $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/newtask");

        $this->assertTrue(in_array($afterRes->status(), [200, 204], true));
        if ($afterRes->status() === 200) {
            $this->assertNull($afterRes->json('id'));
        }
    }

    public function test_authenticated_user_can_post_and_list_task_comments(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Comments Test Project',
            'short_name' => 'comments-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/card.jpg'],
            'n_answers' => 3,
            'state' => 'ongoing',
        ]);

        $this->actingAs($volunteer)
            ->postJson("/api/v1/tasks/{$task->id}/comments", [
                'body' => 'Could this be a Middle Bronze Age palstave?',
            ])
            ->assertCreated();

        $this->getJson("/api/v1/tasks/{$task->id}/comments")
            ->assertOk()
            ->assertJsonFragment(['body' => 'Could this be a Middle Bronze Age palstave?']);
    }
}
