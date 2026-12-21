<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ProjectExportTest extends TestCase
{
    use DatabaseTransactions;

    private function seeded(): array
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Export Project',
            'short_name' => 'export-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 1,
        ]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['title' => 'Palstave'],
            'n_answers' => 1,
            'state' => 'completed',
        ]);
        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'user_id' => $owner->id,
            'info' => ['answer' => 'yes'],
        ]);
        Result::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'info' => ['consensus' => ['answer' => 'yes']],
        ]);

        return [$owner, $project, $task];
    }

    public function test_owner_can_export_tasks_task_runs_and_results_as_json_and_csv(): void
    {
        [$owner, $project, $task] = $this->seeded();

        foreach (['tasks' => 'Palstave', 'task-runs' => 'yes', 'results' => 'consensus'] as $kind => $needle) {
            $json = $this->actingAs($owner)->get("/projects/{$project->short_name}/export/{$kind}/json");
            $json->assertOk();
            $this->assertStringContainsString('application/json', $json->headers->get('Content-Type'));
            $decoded = json_decode($json->streamedContent(), true);
            $this->assertIsArray($decoded);
            $this->assertCount(1, $decoded);
            $this->assertStringContainsString($needle, json_encode($decoded));

            $csv = $this->actingAs($owner)->get("/projects/{$project->short_name}/export/{$kind}/csv");
            $csv->assertOk();
            $this->assertStringContainsString('text/csv', $csv->headers->get('Content-Type'));
            $lines = array_filter(explode("\n", trim($csv->streamedContent())));
            $this->assertCount(2, $lines, "{$kind} CSV should have header + 1 row");
        }
    }

    public function test_non_owner_is_forbidden_and_invalid_format_is_404(): void
    {
        [$owner, $project] = $this->seeded();
        $stranger = User::factory()->create();

        $this->actingAs($stranger)->get("/projects/{$project->short_name}/export/tasks/json")->assertForbidden();
        $this->actingAs($stranger)->get("/projects/{$project->short_name}/export/results/csv")->assertForbidden();
        $this->actingAs($owner)->get("/projects/{$project->short_name}/export/tasks/xml")->assertNotFound();
    }

    public function test_guest_is_redirected_to_login(): void
    {
        [, $project] = $this->seeded();

        $this->get("/projects/{$project->short_name}/export/tasks/json")->assertRedirect();
    }
}
