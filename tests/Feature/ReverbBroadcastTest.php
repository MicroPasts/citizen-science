<?php

namespace Tests\Feature;

use App\Events\CampaignProgressUpdated;
use App\Jobs\BroadcastCampaignProgressJob;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class ReverbBroadcastTest extends TestCase
{
    use RefreshDatabase;

    public function test_broadcast_campaign_progress_job_dispatches_reverb_event_with_counts(): void
    {
        Event::fake([CampaignProgressUpdated::class]);

        $owner = User::factory()->create();
        $project = Project::create([
            'name' => 'Reverb Test Project',
            'short_name' => 'reverb-test-project',
            'owner_id' => $owner->id,
            'n_answers_default' => 1,
        ]);
        Task::create(['project_id' => $project->id, 'state' => 'completed', 'info' => [], 'n_answers' => 1]);
        Task::create(['project_id' => $project->id, 'state' => 'completed', 'info' => [], 'n_answers' => 1]);
        Task::create(['project_id' => $project->id, 'state' => 'ongoing', 'info' => [], 'n_answers' => 1]);
        Task::create(['project_id' => $project->id, 'state' => 'ongoing', 'info' => [], 'n_answers' => 1]);

        (new BroadcastCampaignProgressJob($project->id, ['source' => 'test']))->handle();

        Event::assertDispatched(CampaignProgressUpdated::class, function (CampaignProgressUpdated $event) use ($project): bool {
            $channels = $event->broadcastOn();

            return $event->projectId === $project->id
                && $event->broadcastAs() === 'campaign.progress'
                && count($channels) === 1
                && $channels[0]->name === "campaign.{$project->id}"
                && $event->delta['total_tasks'] === 4
                && $event->delta['completed_tasks'] === 2
                && $event->delta['progress_percent'] === 50.0
                && $event->delta['source'] === 'test';
        });
    }

    public function test_admin_reverb_status_page_is_gated_to_admins(): void
    {
        $volunteer = User::factory()->create(['is_admin' => false, 'role' => 'volunteer']);
        $admin = User::factory()->create(['is_admin' => true, 'role' => 'admin']);

        $this->actingAs($volunteer)->get('/admin/reverb')->assertStatus(403);
        $this->actingAs($admin)->get('/admin/reverb')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Admin/Reverb'));
    }
}
