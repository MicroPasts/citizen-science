<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ProjectShareCardTest extends TestCase
{
    use DatabaseTransactions;

    public function test_public_project_share_card_and_qr_svg_download_work(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Shareable Heritage Project',
            'short_name' => 'shareable-'.uniqid(),
            'description' => 'Help transcribe museum index cards.',
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        $this->get("/projects/{$project->short_name}/share-card")
            ->assertOk();

        $qrRes = $this->get("/projects/{$project->short_name}/share-card/qr.svg")
            ->assertOk();

        $this->assertStringContainsString('image/svg+xml', (string) $qrRes->headers->get('Content-Type'));
        $this->assertStringContainsString('<svg', $qrRes->getContent());
    }

    public function test_draft_project_share_card_is_restricted_to_owner_and_admin(): void
    {
        $owner = User::factory()->create();
        $stranger = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Draft Private Project',
            'short_name' => 'draft-qr-'.uniqid(),
            'published' => false,
            'visibility' => 'draft',
            'n_answers_default' => 3,
        ]);

        $this->get("/projects/{$project->short_name}/share-card")->assertForbidden();
        $this->actingAs($stranger)->get("/projects/{$project->short_name}/share-card/qr.svg")->assertForbidden();

        $this->actingAs($owner)->get("/projects/{$project->short_name}/share-card")->assertOk();
        $this->actingAs($owner)->get("/projects/{$project->short_name}/share-card/qr.svg")->assertOk();
    }
}
