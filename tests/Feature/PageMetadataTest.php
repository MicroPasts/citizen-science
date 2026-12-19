<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use App\Services\SiteSettingsService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PageMetadataTest extends TestCase
{
    use DatabaseTransactions;

    public function test_public_pages_render_page_specific_metadata_in_initial_html_and_inertia_responses(): void
    {
        User::factory()->create();
        config(['app.name' => 'MicroPasts', 'scout.driver' => 'collection']);

        $this->get('/discover')->assertOk()
            ->assertSee('<title inertia>Discover Projects | MicroPasts</title>', false)
            ->assertSee('property="og:title" content="Discover Projects | MicroPasts"', false)
            ->assertSee('property="og:url" content="'.url('/discover').'"', false)
            ->assertSee('name="twitter:card" content="summary_large_image"', false)
            ->assertSee('/themes/micropasts/logo.jpg', false);

        $this->get('/docs')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('seo.title', 'Documentation and API Guide | MicroPasts')
            ->where('seo.url', url('/docs'))
            ->where('seo.image', asset('themes/micropasts/logo.jpg')));
    }

    public function test_project_metadata_uses_its_feature_image_and_escapes_user_content(): void
    {
        $owner = User::factory()->create();
        config(['app.name' => 'MicroPasts', 'scout.driver' => 'collection']);
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Bronze "Age" <script>alert(1)</script>',
            'short_name' => 'bronze-metadata',
            'description' => 'Explore "ancient" objects <img src=x onerror=alert(1)>',
            'feature_image_path' => 'project-feature-images/bronze.jpg',
            'visibility' => 'public',
            'published' => true,
            'n_answers_default' => 1,
        ]);

        $response = $this->get("/projects/{$project->short_name}/contribute")->assertOk()
            ->assertSee('property="og:image" content="'.url('/storage/project-feature-images/bronze.jpg').'"', false)
            ->assertSee('name="twitter:image" content="'.url('/storage/project-feature-images/bronze.jpg').'"', false);

        $head = strstr($response->getContent(), '</head>', true);
        $this->assertIsString($head);
        $this->assertStringNotContainsString('<script>alert(1)</script>', $head);
        $this->assertStringNotContainsString('<img src=x onerror=alert(1)>', $head);
        $this->assertStringContainsString('Bronze &quot;Age&quot;', $head);
    }

    public function test_password_reset_tokens_are_not_included_in_social_metadata(): void
    {
        User::factory()->create();
        $token = 'private-reset-token';

        $response = $this->get("/reset-password/{$token}?email=person%40example.com")->assertOk();

        $head = strstr($response->getContent(), '</head>', true);
        $this->assertIsString($head);
        $this->assertStringNotContainsString($token, $head);
        $this->assertStringNotContainsString('person%40example.com', $head);
        $this->assertStringNotContainsString('rel="canonical"', $head);
    }

    public function test_maintenance_and_closed_beta_pages_use_their_own_titles(): void
    {
        $owner = User::factory()->create();
        Storage::fake('local');
        config(['app.name' => 'MicroPasts']);
        $settings = app(SiteSettingsService::class);
        $settings->update(['maintenance_enabled' => true]);

        $this->get('/')->assertServiceUnavailable()
            ->assertSee('<title inertia>Scheduled Maintenance | MicroPasts</title>', false);

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Private project name',
            'short_name' => 'private-project',
            'visibility' => 'draft',
        ]);
        $this->get("/projects/{$project->short_name}/contribute")->assertServiceUnavailable()
            ->assertDontSee('Private project name');

        $settings->update(['invite_only_enabled' => true]);

        $this->get('/')->assertOk()
            ->assertSee('<title inertia>Closed Beta | MicroPasts</title>', false);
    }
}
