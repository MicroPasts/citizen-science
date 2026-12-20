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

    public function test_georeference_submission_preserves_allmaps_map_and_control_points(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Map Test',
            'short_name' => 'georeference-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 1,
            'presenter_type' => 'react',
            'presenter_config' => ['template' => 'georeference'],
        ]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['iiif_service' => 'https://example.org/iiif/map'],
            'n_answers' => 1,
            'state' => 'ongoing',
        ]);
        $resource = ['id' => 'https://example.org/iiif/map', 'type' => 'ImageService2', 'width' => 1000, 'height' => 800];
        $points = [
            ['resource' => [0, 0], 'geo' => [-1, 51]],
            ['resource' => [1000, 0], 'geo' => [0, 51]],
            ['resource' => [0, 800], 'geo' => [-1, 50]],
        ];
        $map = [
            'type' => 'GeoreferencedMap',
            'resource' => $resource,
            'gcps' => $points,
            'resourceMask' => [[0, 0], [1000, 0], [1000, 800], [0, 800]],
            'transformation' => ['type' => 'polynomial', 'options' => ['order' => 1]],
        ];
        $answer = ['image' => $resource, 'control_points' => $points, 'georeferenced_map' => $map];

        $this->actingAs($volunteer)->postJson('/api/v1/taskruns', [
            'project_id' => $project->id,
            'task_id' => $task->id,
            'info' => $answer,
        ])->assertCreated()->assertJsonPath('info.georeferenced_map', $map);

        $saved = $task->taskRuns()->firstOrFail()->info;
        $this->assertSame($points[0]['resource'], $saved['control_points'][0]['resource']);
        $this->assertSame($points[1]['geo'], $saved['control_points'][1]['geo']);
        $this->assertSame($points[2]['geo'], $saved['georeferenced_map']['gcps'][2]['geo']);
        $this->assertSame($map['resourceMask'], $saved['georeferenced_map']['resourceMask']);
        $this->assertSame($resource['id'], $saved['georeferenced_map']['resource']['id']);
    }
}
