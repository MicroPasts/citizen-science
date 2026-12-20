<?php

namespace Tests\Feature;

use App\Models\PresenterTemplate;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OwnerPresenterTemplateTest extends TestCase
{
    use DatabaseTransactions;

    public function test_owner_can_save_and_reuse_a_private_template_with_badge_category(): void
    {
        $owner = User::factory()->create();
        $project = $this->project($owner);
        $otherProject = $this->project($owner);
        $other = User::factory()->create();
        $otherUsersProject = $this->project($other);
        $this->actingAs($owner)->post("/projects/{$project->short_name}/presenter-templates", $this->input())
            ->assertRedirect()->assertSessionHasNoErrors();
        $template = PresenterTemplate::where('owner_id', $owner->id)->where('is_custom', true)->firstOrFail();
        $this->assertSame($this->input()['schema'], $template->schema);

        $this->get("/projects/{$otherProject->short_name}/manage")->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('availableTemplates', fn ($list) => collect($list)->contains('slug', $template->slug)));
        $this->getJson('/api/v1/templates')->assertOk()->assertJsonFragment(['id' => $template->slug]);
        $this->patch("/projects/{$otherProject->short_name}", [
            'name' => $otherProject->name,
            'n_answers_default' => 1,
            'presenter_config' => ['template' => $template->slug, 'schema' => $template->schema],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->actingAs($other)->getJson('/api/v1/templates')->assertOk()->assertJsonMissing(['id' => $template->slug]);
        $this->get("/projects/{$otherUsersProject->short_name}/manage")->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('availableTemplates', fn ($list) => ! collect($list)->contains('slug', $template->slug)));
        $this->patch("/projects/{$otherUsersProject->short_name}", [
            'name' => $otherUsersProject->name,
            'n_answers_default' => 1,
            'presenter_config' => ['template' => $template->slug, 'schema' => $template->schema],
        ])->assertSessionHasErrors('presenter_config.template');

        $task = Task::create(['project_id' => $otherProject->id, 'state' => 'ongoing', 'n_answers' => 2, 'info' => []]);
        $this->postJson('/api/v1/taskruns', ['project_id' => $otherProject->id, 'task_id' => $task->id, 'info' => ['memory' => 'A story']])->assertCreated();
        $run = TaskRun::where('task_id', $task->id)->firstOrFail();
        $this->assertSame($template->slug, $run->template_slug);
        $this->assertSame('Geography & Maps', $run->template_category);
        $template->update(['category' => 'General Crowdsourcing']);
        $this->assertSame('Geography & Maps', $run->fresh()->template_category);
    }

    public function test_invalid_template_and_unauthorized_creation_are_rejected(): void
    {
        $owner = User::factory()->create();
        $project = $this->project($owner);
        $url = "/projects/{$project->short_name}/presenter-templates";

        $this->actingAs(User::factory()->create())->post($url, $this->input())->assertForbidden();
        $this->actingAs($owner)->post($url, [
            ...$this->input(),
            'category' => 'Invented category',
            'schema' => [['key' => 'bad key', 'label' => '', 'type' => 'invalid']],
        ])->assertSessionHasErrors(['category', 'schema.0.key', 'schema.0.label', 'schema.0.type']);
        $this->assertDatabaseCount('presenter_templates', count(app(PresenterTemplateRegistry::class)->all()));
    }

    private function project(User $owner): Project
    {
        return Project::create([
            'owner_id' => $owner->id,
            'name' => 'Owner template project',
            'short_name' => 'template-'.uniqid(),
            'visibility' => 'public',
            'published' => true,
            'presenter_type' => 'react',
            'n_answers_default' => 1,
            'allow_anonymous_contributors' => true,
        ]);
    }

    private function input(): array
    {
        return [
            'name' => 'Memories of places',
            'category' => 'Geography & Maps',
            'question' => 'What do you remember?',
            'schema' => [['key' => 'memory', 'label' => 'Memory', 'type' => 'textarea', 'required' => true]],
        ];
    }
}
