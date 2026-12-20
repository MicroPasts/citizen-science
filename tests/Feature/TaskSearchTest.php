<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\TaskClaimService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class TaskSearchTest extends TestCase
{
    use DatabaseTransactions;

    public function test_search_returns_only_matching_eligible_tasks_and_safe_metadata(): void
    {
        $user = User::factory()->create();
        $project = $this->project();
        $match = $this->task($project, ['title' => 'A London street', 'place' => 'London', 'secret' => 'private']);
        $this->task($project, ['title' => 'London completed'], 'completed');
        $answered = $this->task($project, ['text' => 'London answered']);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $answered->id, 'user_id' => $user->id, 'info' => []]);
        $this->task($project, ['title' => 'York']);
        $this->task($this->project(), ['title' => 'London other project']);

        $this->actingAs($user)->getJson("/api/v1/projects/{$project->short_name}/task-search?q=london")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $match->id)
            ->assertJsonPath('data.0.title', 'A London street')
            ->assertJsonMissingPath('data.0.secret');
    }

    public function test_search_and_selection_enforce_opt_in_access_and_anonymous_rules(): void
    {
        $project = $this->project(['info' => []]);
        $task = $this->task($project, ['title' => 'London']);
        $url = "/api/v1/projects/{$project->short_name}/task-search";

        $this->getJson("{$url}?q=London")->assertNotFound();
        $this->postJson("{$url}/{$task->id}")->assertNotFound();
        $project->update(['info' => ['task_search_enabled' => true], 'allow_anonymous_contributors' => false]);
        $this->getJson("{$url}?q=London")->assertUnauthorized();
        $this->postJson("{$url}/{$task->id}")->assertUnauthorized();
        $project->update(['visibility' => 'invite_only']);
        $this->actingAs(User::factory()->create())->getJson("{$url}?q=London")->assertForbidden();
        $this->postJson("{$url}/{$task->id}")->assertForbidden();
    }

    public function test_search_paginates_matches_and_treats_wildcards_as_literal_text(): void
    {
        $project = $this->project();
        for ($i = 0; $i < 13; $i++) {
            $this->task($project, ['description' => 'A London view']);
        }
        $literal = $this->task($project, ['text' => 'London 100%']);
        $url = "/api/v1/projects/{$project->short_name}/task-search";

        $this->getJson("{$url}?q=London&page=2")->assertOk()
            ->assertJsonPath('total', 14)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('current_page', 2);
        $this->getJson("{$url}?q=100%25")->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $literal->id);
        $this->getJson("{$url}?q=a")->assertUnprocessable()->assertJsonValidationErrors('q');
    }

    public function test_selecting_a_task_rechecks_completion_contributor_and_claim(): void
    {
        $user = User::factory()->create();
        $project = $this->project();
        $available = $this->task($project, ['title' => 'London']);
        $completed = $this->task($project, ['title' => 'London'], 'completed');
        $answered = $this->task($project, ['title' => 'London']);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $answered->id, 'user_id' => $user->id, 'info' => []]);
        $claimed = $this->task($project, ['title' => 'London']);
        $this->assertTrue(app(TaskClaimService::class)->acquire($claimed, 'someone-else'));
        $other = $this->task($this->project(), ['title' => 'London']);
        $url = "/api/v1/projects/{$project->short_name}/task-search";
        $this->actingAs($user);

        foreach ([$completed, $answered, $claimed, $other] as $unavailable) {
            $this->postJson("{$url}/{$unavailable->id}")->assertStatus(409);
        }

        $this->postJson("{$url}/{$available->id}")->assertOk()->assertJsonPath('id', $available->id);
        $this->assertNotNull($available->fresh()->claimed_until);
        $this->postJson("{$url}/{$available->id}")->assertOk()->assertJsonPath('id', $available->id);
    }

    public function test_owner_can_enable_search_without_overwriting_other_settings(): void
    {
        $owner = User::factory()->create();
        $project = $this->project(['owner_id' => $owner->id, 'info' => ['other' => 'preserved']]);

        $this->actingAs($owner)->patch("/projects/{$project->short_name}", [
            'name' => $project->name,
            'n_answers_default' => 1,
            'task_search_enabled' => '1',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertSame(['other' => 'preserved', 'task_search_enabled' => true], $project->fresh()->info);
    }

    private function project(array $attributes = []): Project
    {
        return Project::create([
            'owner_id' => User::factory()->create()->id,
            'name' => 'Search project',
            'short_name' => 'search-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'allow_anonymous_contributors' => true,
            'n_answers_default' => 1,
            'info' => ['task_search_enabled' => true],
            ...$attributes,
        ]);
    }

    private function task(Project $project, array $info, string $state = 'ongoing'): Task
    {
        return Task::create(['project_id' => $project->id, 'info' => $info, 'state' => $state, 'n_answers' => 2]);
    }
}
