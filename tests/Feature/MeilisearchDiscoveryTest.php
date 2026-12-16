<?php

namespace Tests\Feature;

use App\Models\Project;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class MeilisearchDiscoveryTest extends TestCase
{
    use DatabaseTransactions;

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

        // Intentional typo: "herbrium" instead of "herbarium"
        $res = $this->getJson('/api/v1/discover?q=herbrium')
            ->assertOk()
            ->assertJsonPath('engine', 'meilisearch');

        $slugs = collect($res->json('results'))->pluck('short_name')->all();
        $this->assertContains('demo-nhm-herbarium-specimens', $slugs);
    }

    public function test_meilisearch_supports_faceted_template_filtering(): void
    {
        $this->requireMeilisearch();

        $res = $this->getJson('/api/v1/discover?template=audio_transcription')
            ->assertOk()
            ->assertJsonPath('engine', 'meilisearch');

        $slugs = collect($res->json('results'))->pluck('short_name')->all();
        $this->assertContains('demo-audio-transcription', $slugs);
        $this->assertNotContains('demo-nhm-herbarium-specimens', $slugs);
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
