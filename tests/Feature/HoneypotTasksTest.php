<?php

namespace Tests\Feature;

use App\Jobs\BuildCitableSnapshotJob;
use App\Jobs\EvaluateTaskConsensusJob;
use App\Jobs\ScoreCalibrationRun;
use App\Models\Annotation;
use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskCalibration;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\Calibration\CalibrationScorerFactory;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Queue;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HoneypotTasksTest extends TestCase
{
    use DatabaseTransactions;

    public function test_assignment_and_inertia_keep_honeypot_metadata_invisible_and_search_excludes_it(): void
    {
        $user = User::factory()->create();
        $project = $this->project(['info' => [
            'task_search_enabled' => true,
            'honeypots' => ['enabled' => true, 'initial_window' => 1, 'ongoing_rate' => 1, 'max_per_user' => 2],
        ]]);
        $standard = Task::create([
            'project_id' => $project->id,
            'info' => ['title' => 'London standard'],
            'state' => 'ongoing',
            'n_answers' => 2,
        ]);
        $honeypot = $this->honeypot($project, ['title' => 'London secret']);

        $response = $this->actingAs($user)
            ->getJson("/api/v1/projects/{$project->short_name}/newtask")
            ->assertOk()
            ->assertJsonPath('id', $honeypot->id);

        foreach (['is_honeypot', 'gold_payload', 'scorer_type', 'scorer_config', 'mode', 'task_calibration', 'calibration'] as $field) {
            $response->assertJsonMissingPath($field);
        }

        $this->actingAs($user)
            ->getJson("/api/v1/projects/{$project->short_name}/task-search?q=London")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $standard->id);

        $inertia = $this->actingAs($user)
            ->get("/projects/{$project->short_name}/contribute")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->missing('project.info.honeypots')
                ->missing('completedSamples.0.is_honeypot'));
        $inertia->assertDontSee('London secret', false);
    }

    public function test_calibration_submission_is_scored_without_retirement_consensus_or_public_export(): void
    {
        Queue::fake();
        $user = User::factory()->create();
        $project = $this->project();
        $honeypot = $this->honeypot($project);
        Annotation::create([
            'project_id' => $project->id,
            'task_id' => $honeypot->id,
            'annotation_type' => 'w3c_2d',
            'body' => ['classification' => 'Axe'],
            'target' => ['source' => 'https://example.org/axe'],
            'is_consensus' => true,
        ]);

        $this->actingAs($user)->postJson('/api/v1/taskruns', [
            'project_id' => $project->id,
            'task_id' => $honeypot->id,
            'info' => ['classification' => 'Axe'],
        ])->assertCreated()
            ->assertJsonMissingPath('is_calibration')
            ->assertJsonMissingPath('calibration_score');

        $honeypot->refresh();
        $this->assertSame('ongoing', $honeypot->state);
        $this->assertSame(1, $honeypot->taskRuns()->where('is_calibration', true)->count());
        $this->assertSame(0, $honeypot->annotations()->where('is_consensus', false)->count());
        Queue::assertNotPushed(EvaluateTaskConsensusJob::class);
        Queue::assertNotPushed(BuildCitableSnapshotJob::class);

        $this->getJson("/api/v1/projects/{$project->short_name}/tasks.json")
            ->assertJsonMissing(['id' => $honeypot->id]);
        $this->getJson("/api/v1/projects/{$project->short_name}/task_runs.json")
            ->assertJsonMissingPath('data.0');
        $this->getJson("/api/v1/projects/{$project->short_name}/annotations.jsonld")
            ->assertOk()
            ->assertJsonCount(0, 'first.items');
        $this->getJson("/api/v1/projects/{$project->short_name}/consensus-geojson")
            ->assertOk()
            ->assertJsonCount(0, 'features');
    }

    public function test_a_contributor_cannot_submit_the_same_honeypot_twice(): void
    {
        $user = User::factory()->create();
        $project = $this->project();
        $honeypot = $this->honeypot($project);
        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $honeypot->id,
            'user_id' => $user->id,
            'info' => ['classification' => 'Axe'],
            'is_calibration' => true,
        ]);

        $this->actingAs($user)->postJson('/api/v1/taskruns', [
            'project_id' => $project->id,
            'task_id' => $honeypot->id,
            'info' => ['classification' => 'Dagger'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('task_id');

        $this->assertSame(1, $honeypot->taskRuns()->count());
    }

    public function test_calibration_scoring_updates_the_run_and_contributor_reliability(): void
    {
        $user = User::factory()->create();
        $project = $this->project();
        $honeypot = $this->honeypot($project);
        $run = TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $honeypot->id,
            'user_id' => $user->id,
            'info' => ['classification' => 'Axe'],
            'template_category' => 'classification',
            'is_calibration' => true,
        ]);

        app(ScoreCalibrationRun::class, ['taskRunId' => $run->id])->handle(
            app(CalibrationScorerFactory::class)
        );

        $this->assertSame(1.0, (float) $run->fresh()->calibration_score);
        $this->assertDatabaseHas('contributor_reliabilities', [
            'project_id' => $project->id,
            'user_id' => $user->id,
            'template_category' => 'classification',
            'sample_count' => 1,
        ]);
    }

    public function test_only_project_managers_can_promote_a_qa_approved_task(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();
        $project = $this->project(['owner_id' => $owner->id]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['title' => 'Review me'],
            'state' => 'completed',
            'n_answers' => 1,
        ]);
        Result::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'last_version' => true,
            'info' => [
                'qa_approved' => true,
                'consensus' => ['classification' => 'Axe'],
            ],
        ]);

        $payload = ['scorer_type' => 'exact_fields', 'mode' => 'ongoing', 'tolerance' => 0.9];
        $this->actingAs($volunteer)
            ->post("/projects/{$project->short_name}/qa/{$task->id}/promote", $payload)
            ->assertForbidden();

        $this->actingAs($owner)
            ->post("/projects/{$project->short_name}/qa/{$task->id}/promote", $payload)
            ->assertRedirect();

        $this->assertDatabaseHas('task_calibrations', [
            'task_id' => $task->id,
            'project_id' => $project->id,
            'is_honeypot' => true,
            'scorer_type' => 'exact_fields',
            'mode' => 'ongoing',
        ]);
    }

    public function test_only_project_managers_can_remove_a_honeypot_and_calibration_runs_stay_isolated(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();
        $project = $this->project(['owner_id' => $owner->id]);
        $honeypot = $this->honeypot($project);
        $run = TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $honeypot->id,
            'user_id' => $volunteer->id,
            'info' => ['classification' => 'Axe'],
            'is_calibration' => true,
            'calibration_score' => 1,
        ]);

        $this->actingAs($volunteer)
            ->delete("/projects/{$project->short_name}/qa/{$honeypot->id}/honeypot")
            ->assertForbidden();

        $this->actingAs($owner)
            ->delete("/projects/{$project->short_name}/qa/{$honeypot->id}/honeypot")
            ->assertRedirect();

        $this->assertDatabaseMissing('task_calibrations', ['task_id' => $honeypot->id]);
        $this->assertSame('ongoing', $honeypot->fresh()->state);
        $this->assertTrue($run->fresh()->is_calibration);
        $this->assertSame(0, $honeypot->taskRuns()->where('is_calibration', false)->count());
    }

    private function project(array $attributes = []): Project
    {
        return Project::create([
            'owner_id' => User::factory()->create()->id,
            'name' => 'Honeypot project',
            'short_name' => 'honeypot-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'allow_anonymous_contributors' => false,
            'n_answers_default' => 1,
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'image_classification',
                'schema' => [
                    ['key' => 'classification', 'type' => 'select', 'required' => true, 'options' => ['Axe', 'Dagger']],
                ],
            ],
            ...$attributes,
        ]);
    }

    private function honeypot(Project $project, array $info = []): Task
    {
        $task = Task::create([
            'project_id' => $project->id,
            'info' => $info ?: ['title' => 'Hidden London task', 'image_url' => 'https://example.org/axe.jpg'],
            'state' => 'ongoing',
            'n_answers' => 1,
        ]);
        TaskCalibration::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'is_honeypot' => true,
            'gold_payload' => ['classification' => 'Axe'],
            'scorer_type' => 'exact_fields',
            'scorer_config' => [],
            'mode' => 'ongoing',
        ]);

        return $task;
    }
}
