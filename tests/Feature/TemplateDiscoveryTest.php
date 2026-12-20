<?php

namespace Tests\Feature;

use App\Models\PresenterTemplate;
use App\Models\User;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class TemplateDiscoveryTest extends TestCase
{
    use DatabaseTransactions;

    public function test_templates_are_auto_discovered_from_disk_and_served_by_api(): void
    {
        $registry = app(PresenterTemplateRegistry::class);
        $discovered = $registry->all();

        $slugs = array_column($discovered, 'slug');
        $this->assertContains('audio_transcription', $slugs);
        $this->assertContains('ocr_transcription', $slugs);
        $this->assertContains('nhm_specimen', $slugs);
        $this->assertContains('iiif_annotator', $slugs);
        $this->assertContains('georeference', $slugs);
        $this->assertGreaterThanOrEqual(13, count($discovered));

        $res = $this->getJson('/api/v1/templates')->assertOk();
        $apiIds = collect($res->json('templates'))->pluck('id')->all();
        $this->assertContains('audio_transcription', $apiIds);
        $this->assertContains('georeference', $apiIds);
        $this->assertContains('custom_html', $apiIds);
    }

    public function test_admin_can_enable_and_disable_templates_case_by_case(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true, 'role' => 'admin'])->save();
        $volunteer = User::factory()->create();

        app(PresenterTemplateRegistry::class)->syncFromDisk();
        $audio = PresenterTemplate::where('slug', 'audio_transcription')->firstOrFail();

        // Non-admin blocked
        $this->actingAs($volunteer)
            ->post("/admin/templates/{$audio->id}/toggle")
            ->assertForbidden();

        // Admin disables audio_transcription
        $this->actingAs($admin)
            ->post("/admin/templates/{$audio->id}/toggle")
            ->assertRedirect();

        $audio->refresh();
        $this->assertFalse($audio->is_enabled);

        // Disabled template disappears from /api/v1/templates
        $apiIds = collect($this->getJson('/api/v1/templates')->json('templates'))->pluck('id')->all();
        $this->assertNotContains('audio_transcription', $apiIds);
    }
}
