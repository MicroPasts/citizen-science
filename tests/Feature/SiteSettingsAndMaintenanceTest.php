<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use App\Services\SiteSettingsService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class SiteSettingsAndMaintenanceTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        // Always reset site settings after each test so maintenance mode never leaks
        app(SiteSettingsService::class)->update([
            'announcement_enabled' => false,
            'announcement_message' => '',
            'announcement_level' => 'info',
            'maintenance_enabled' => false,
            'maintenance_message' => '',
            'beta_enabled' => false,
            'beta_label' => 'BETA',
            'beta_message' => '',
        ]);

        parent::tearDown();
    }

    public function test_admin_can_configure_global_announcement_beta_banner_and_maintenance_mode(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true, 'role' => 'admin'])->save();

        $volunteer = User::factory()->create();

        // Non-admin is forbidden
        $this->actingAs($volunteer)->get('/admin/site-settings')->assertForbidden();
        $this->actingAs($volunteer)->post('/admin/site-settings', [
            'announcement_enabled' => true,
            'announcement_level' => 'info',
            'maintenance_enabled' => false,
            'beta_enabled' => false,
        ])->assertForbidden();

        // Admin updates settings including enabling maintenance mode
        $this->actingAs($admin)
            ->post('/admin/site-settings', [
                'announcement_enabled' => true,
                'announcement_message' => 'Welcome to the beta launch!',
                'announcement_level' => 'info',
                'maintenance_enabled' => true,
                'maintenance_message' => 'Upgrading PostGIS indexes.',
                'beta_enabled' => true,
                'beta_label' => 'PUBLIC BETA',
                'beta_message' => 'Share feedback with the team.',
            ])
            ->assertRedirect();

        // Guest and volunteer receive 503 during maintenance mode
        auth()->logout();
        $this->get('/')->assertStatus(503);
        $this->actingAs($volunteer)->get('/')->assertStatus(503);

        // Login route remains reachable so admins can sign in
        auth()->logout();
        $this->get('/login')->assertOk();

        // Admin bypasses maintenance mode cleanly
        $this->actingAs($admin)->get('/')->assertOk();
        $this->actingAs($admin)->get('/admin/site-settings')->assertOk();
    }

    public function test_project_owner_can_set_per_project_announcement(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Announcement Project',
            'short_name' => 'ann-proj-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        $this->actingAs($owner)
            ->patch("/projects/{$project->short_name}", [
                'name' => $project->name,
                'n_answers_default' => 3,
                'announcement_message' => 'New batch of 500 manuscripts uploaded today!',
                'announcement_level' => 'success',
            ])
            ->assertRedirect();

        $project->refresh();
        $this->assertSame('New batch of 500 manuscripts uploaded today!', $project->announcement_message);
        $this->assertSame('success', $project->announcement_level);
    }
}
