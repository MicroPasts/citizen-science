<?php

namespace Tests\Feature;

use App\Models\PresenterTemplate;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MeilisearchDiscoveryTest extends TestCase
{
    use DatabaseTransactions;

    public function test_discover_shows_task_completion_and_only_enabled_templates_used_by_public_projects(): void
    {
        config(['scout.driver' => 'collection']);
        app(PresenterTemplateRegistry::class)->enabled();
        PresenterTemplate::where('slug', 'audio_transcription')->update(['is_enabled' => false]);
        $owner = User::factory()->create();

        $public = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Public image project',
            'short_name' => 'public-image-project',
            'visibility' => 'public',
            'presenter_config' => ['template' => 'image_classification'],
        ]);
        Task::create(['project_id' => $public->id, 'n_answers' => 1, 'state' => 'completed']);
        Task::create(['project_id' => $public->id, 'n_answers' => 1, 'state' => 'ongoing']);
        Project::create([
            'owner_id' => $owner->id,
            'name' => 'Public disabled template',
            'short_name' => 'public-disabled-template',
            'visibility' => 'public',
            'presenter_config' => ['template' => 'audio_transcription'],
        ]);
        Project::create([
            'owner_id' => $owner->id,
            'name' => 'Private template',
            'short_name' => 'private-template',
            'visibility' => 'draft',
            'presenter_config' => ['template' => 'ocr_transcription'],
        ]);

        $response = $this->get('/discover')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Discover')
            ->has('availableTemplates', 1)
            ->where('availableTemplates.0.slug', 'image_classification'));

        $result = collect($response->inertiaProps('results'))->firstWhere('id', $public->id);
        $this->assertSame(2, $result['tasks_count']);
        $this->assertSame(1, $result['completed_tasks_count']);
    }

    private function requireMeilisearch(): void
    {
        if (config('scout.driver') !== 'meilisearch') {
            $this->markTestSkipped('Requires live Meilisearch driver (SCOUT_DRIVER=meilisearch).');
        }
    }

    public function test_discover_page_and_api_use_live_meilisearch_engine(): void
    {
        $this->requireMeilisearch();

        $this->get('/discover')->assertOk();

        $res = $this->getJson('/api/v1/discover')
            ->assertOk()
            ->assertJsonPath('engine', 'meilisearch');

        $this->assertGreaterThan(0, count($res->json('results')));
    }

    public function test_meilisearch_supports_typo_tolerant_search(): void
    {
        $this->requireMeilisearch();

        // Intentional typo: "brnze" instead of "bronze"
        $res = $this->getJson('/api/v1/discover?q=brnze')
            ->assertOk()
            ->assertJsonPath('engine', 'meilisearch');

        $slugs = collect($res->json('results'))->pluck('short_name')->all();
        $this->assertContains('demo-bronze-age-index', $slugs);
    }

    public function test_meilisearch_supports_faceted_template_filtering(): void
    {
        $this->requireMeilisearch();

        $res = $this->getJson('/api/v1/discover?template=image_classification')
            ->assertOk()
            ->assertJsonPath('engine', 'meilisearch');

        $slugs = collect($res->json('results'))->pluck('short_name')->all();
        $this->assertContains('demo-image-classification', $slugs);
        $this->assertNotContains('demo-bronze-age-index', $slugs);
    }

    public function test_draft_projects_are_not_searchable(): void
    {
        $draft = new Project([
            'name' => 'Secret Draft',
            'visibility' => 'draft',
            'published' => false,
        ]);
        $public = new Project([
            'name' => 'Public Project',
            'visibility' => 'public',
            'published' => true,
        ]);

        $this->assertFalse($draft->shouldBeSearchable());
        $this->assertTrue($public->shouldBeSearchable());
    }

    public function test_discover_api_falls_back_to_pgsql_when_meilisearch_is_not_configured(): void
    {
        config(['scout.driver' => 'collection']);

        $this->getJson('/api/v1/discover?template=audio_transcription')
            ->assertOk()
            ->assertJsonPath('engine', 'pgsql-fallback');
    }
}
