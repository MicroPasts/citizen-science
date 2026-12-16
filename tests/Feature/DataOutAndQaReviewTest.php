<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class DataOutAndQaReviewTest extends TestCase
{
    use DatabaseTransactions;

    public function test_standards_native_data_out_endpoints_return_valid_privacy_safe_payloads(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Data Out Test Project',
            'short_name' => 'dataout-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 2,
        ]);

        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/object.jpg'],
            'n_answers' => 2,
            'state' => 'completed',
        ]);

        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'user_id' => $volunteer->id,
            'user_ip' => '192.0.2.99',
            'info' => ['transcription' => 'Bronze spearhead'],
        ]);

        // Tasks & TaskRuns JSON
        $this->getJson("/api/v1/projects/{$project->short_name}/tasks.json")
            ->assertOk();

        $taskRunsRes = $this->getJson("/api/v1/projects/{$project->short_name}/task_runs.json")
            ->assertOk();
        $this->assertStringNotContainsString('192.0.2.99', $taskRunsRes->getContent());

        // W3C Web Annotation JSON-LD (privacy-safe)
        $jsonLdRes = $this->getJson("/api/v1/projects/{$project->short_name}/annotations.jsonld")
            ->assertOk()
            ->assertJsonPath('type', 'AnnotationCollection');
        $this->assertStringNotContainsString('192.0.2.99', $jsonLdRes->getContent());

        // GeoJSON & DataCite citation
        $this->getJson("/api/v1/projects/{$project->short_name}/consensus-geojson")
            ->assertOk()
            ->assertJsonPath('type', 'FeatureCollection');

        $this->getJson("/api/v1/projects/{$project->short_name}/citation.json")
            ->assertOk()
            ->assertJsonStructure(['title']);
    }

    public function test_qa_review_console_and_approval_enforce_rbac_and_complete_task(): void
    {
        $owner = User::factory()->create();
        $stranger = User::factory()->create();
        $volunteer = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'QA Review Test Project',
            'short_name' => 'qa-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 2,
        ]);

        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/card.jpg'],
            'n_answers' => 2,
            'state' => 'ongoing',
        ]);

        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'user_id' => $volunteer->id,
            'info' => ['object_type' => 'Palstave'],
        ]);

        // Stranger is forbidden
        $this->actingAs($stranger)
            ->get("/projects/{$project->short_name}/qa")
            ->assertForbidden();

        $this->actingAs($stranger)
            ->post("/projects/{$project->short_name}/qa/{$task->id}/approve", [
                'consensus_json' => json_encode(['object_type' => 'Palstave']),
                'mark_completed' => true,
            ])
            ->assertForbidden();

        // Owner can view QA console and approve consensus
        $this->actingAs($owner)
            ->get("/projects/{$project->short_name}/qa")
            ->assertOk();

        $this->actingAs($owner)
            ->post("/projects/{$project->short_name}/qa/{$task->id}/approve", [
                'consensus_json' => json_encode(['object_type' => 'Palstave']),
                'mark_completed' => true,
            ])
            ->assertRedirect();

        $task->refresh();
        $this->assertSame('completed', $task->state);

        $result = Result::where('task_id', $task->id)->first();
        $this->assertNotNull($result);
        $this->assertTrue((bool) data_get($result->info, 'qa_approved'));
        $this->assertSame('Palstave', data_get($result->info, 'consensus.object_type'));
    }
}
