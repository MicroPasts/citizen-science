<?php

namespace Tests\Feature;

use App\Contracts\TaskPreEnricher;
use App\Events\CampaignProgressUpdated;
use App\Events\ProjectListChanged;
use App\Importers\ImageUrlListImporter;
use App\Jobs\BroadcastCampaignProgressJob;
use App\Jobs\ImportTasksFromCsv;
use App\Jobs\ImportTasksFromJson;
use App\Jobs\IngestIiifResourceJob;
use App\Jobs\RunTaskImporter;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\TaskScheduler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Laravel\Scout\EngineManager;
use Laravel\Scout\Engines\MeilisearchEngine;
use Mockery;
use Tests\TestCase;

class ReverbBroadcastTest extends TestCase
{
    use RefreshDatabase;

    public function test_project_creation_and_visibility_changes_notify_the_correct_lists(): void
    {
        $owner = User::factory()->create(['role' => 'curator']);
        Event::fake([ProjectListChanged::class]);

        $this->actingAs($owner)->post('/projects', [
            'name' => 'A Draft',
            'n_answers_default' => 1,
            'published' => false,
        ])->assertRedirect();

        $project = Project::where('name', 'A Draft')->firstOrFail();
        Event::assertDispatched(ProjectListChanged::class, function (ProjectListChanged $event) use ($owner): bool {
            return array_map(fn ($channel) => $channel->name, $event->broadcastOn()) === ["private-project-owner.{$owner->id}"]
                && $event->broadcastWith() === [];
        });

        Event::fake([ProjectListChanged::class]);
        $project->update(['visibility' => 'public', 'published' => true]);
        $project->update(['visibility' => 'draft', 'published' => false]);
        Event::assertDispatchedTimes(ProjectListChanged::class, 2);
        foreach (Event::dispatched(ProjectListChanged::class) as [$event]) {
            $this->assertContains('projects', array_map(fn ($channel) => $channel->name, $event->broadcastOn()));
        }
    }

    public function test_public_project_creation_and_deletion_refresh_public_list(): void
    {
        $owner = User::factory()->create(['role' => 'curator']);
        Event::fake([ProjectListChanged::class]);

        $this->actingAs($owner)->post('/projects', [
            'name' => 'A Public Project',
            'n_answers_default' => 1,
            'published' => true,
        ])->assertRedirect();

        $project = Project::where('name', 'A Public Project')->firstOrFail();
        $this->assertSame('public', $project->visibility);
        $project->delete();

        Event::assertDispatchedTimes(ProjectListChanged::class, 2);
        foreach (Event::dispatched(ProjectListChanged::class) as [$event]) {
            $this->assertContains('projects', array_map(fn ($channel) => $channel->name, $event->broadcastOn()));
        }
    }

    public function test_project_change_is_not_dispatched_when_transaction_rolls_back(): void
    {
        $owner = User::factory()->create();
        Event::fake([ProjectListChanged::class]);

        DB::beginTransaction();
        Project::create(['owner_id' => $owner->id, 'name' => 'Rolled Back', 'short_name' => 'rolled-back']);
        DB::rollBack();

        Event::assertNotDispatched(ProjectListChanged::class);
    }

    public function test_project_owner_channel_only_authorizes_its_owner(): void
    {
        config()->set('broadcasting.default', 'reverb');
        config()->set('broadcasting.connections.reverb.key', 'test-key');
        config()->set('broadcasting.connections.reverb.secret', 'test-secret');
        config()->set('broadcasting.connections.reverb.app_id', 'test-app');
        require base_path('routes/channels.php');

        $owner = User::factory()->create();
        $other = User::factory()->create();
        $payload = ['socket_id' => '123.456', 'channel_name' => "private-project-owner.{$owner->id}"];

        $this->postJson('/broadcasting/auth', $payload)->assertForbidden();
        $this->actingAs($other)->postJson('/broadcasting/auth', $payload)->assertForbidden();
        $this->actingAs($owner)->postJson('/broadcasting/auth', $payload)->assertOk()->assertJsonStructure(['auth']);
    }

    public function test_discovery_excludes_projects_that_are_private_in_the_database_even_if_the_index_is_stale(): void
    {
        $owner = User::factory()->create();
        Event::fake([ProjectListChanged::class]);
        [$public, $draft] = Project::withoutSyncingToSearch(fn () => [
            Project::create(['owner_id' => $owner->id, 'name' => 'Public', 'short_name' => 'public', 'visibility' => 'public']),
            Project::create(['owner_id' => $owner->id, 'name' => 'Draft', 'short_name' => 'draft', 'visibility' => 'draft']),
        ]);

        $engine = Mockery::mock(MeilisearchEngine::class)->makePartial();
        $engine->shouldReceive('paginate')->once()->andReturn([
            'hits' => [['id' => $public->id], ['id' => $draft->id]],
            'totalHits' => 2,
        ]);
        app(EngineManager::class)->extend('meilisearch', fn () => $engine);
        config()->set('scout.driver', 'meilisearch');

        $this->getJson('/api/v1/discover')
            ->assertOk()
            ->assertJsonPath('engine', 'meilisearch')
            ->assertJsonCount(1, 'results')
            ->assertJsonPath('results.0.id', $public->id);
    }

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

    public function test_contribution_refreshes_are_coalesced_per_project_and_continue_after_processing(): void
    {
        $this->freezeTime();
        $owner = User::factory()->create();
        $contributor = User::factory()->create(['badge_email_opt_in' => false]);
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'First', 'short_name' => 'first']);
        $other = Project::create(['owner_id' => $owner->id, 'name' => 'Second', 'short_name' => 'second']);
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 10, 'state' => 'ongoing']);
        $otherTask = Task::create(['project_id' => $other->id, 'info' => [], 'n_answers' => 10, 'state' => 'ongoing']);
        Event::fake([ProjectListChanged::class]);
        config()->set('queue.default', 'database');
        $scheduler = app(TaskScheduler::class);

        DB::beginTransaction();
        $scheduler->submitRun($project, $task, ['answer' => 'rolled back'], null, '192.0.2.1');
        DB::rollBack();
        $this->assertSame(0, DB::table('jobs')->where('queue', 'critical')->count());

        $scheduler->submitRun($project, $task, ['answer' => 'one'], $contributor, null);
        $this->travel(2)->seconds();
        $scheduler->submitRun($project, $task, ['answer' => 'two'], null, '192.0.2.2');
        $scheduler->submitRun($other, $otherTask, ['answer' => 'other'], null, '192.0.2.3');
        $this->assertSame(2, DB::table('jobs')->where('queue', 'critical')->count());
        Event::assertNotDispatched(ProjectListChanged::class);

        $this->travel(3)->seconds();
        $this->artisan('queue:work', ['connection' => 'database', '--queue' => 'critical', '--once' => true, '--sleep' => 0])->assertSuccessful();
        Event::assertDispatchedTimes(ProjectListChanged::class, 1);

        $scheduler->submitRun($project, $task, ['answer' => 'three'], $contributor, null);
        $this->assertSame(2, DB::table('jobs')->where('queue', 'critical')->count());
        $this->travel(5)->seconds();
        $this->artisan('queue:work', ['connection' => 'database', '--queue' => 'critical', '--once' => true, '--sleep' => 0])->assertSuccessful();
        $this->artisan('queue:work', ['connection' => 'database', '--queue' => 'critical', '--once' => true, '--sleep' => 0])->assertSuccessful();
        Event::assertDispatchedTimes(ProjectListChanged::class, 3);
        $this->assertSame(0, DB::table('jobs')->where('queue', 'critical')->count());
        $this->assertSame(3, $project->taskRuns()->count());
        $events = Event::dispatched(ProjectListChanged::class)->map(fn (array $event) => array_map(
            fn ($channel) => $channel->name,
            $event[0]->broadcastOn(),
        ));
        $this->assertCount(2, $events->filter(fn (array $channels) => in_array("private-project-tasks.{$project->id}", $channels, true)));
        $this->assertCount(1, $events->filter(fn (array $channels) => in_array("private-project-tasks.{$other->id}", $channels, true)));

        $props = $this->actingAs($owner)->get("/projects/{$project->short_name}/dashboard")
            ->assertOk()->viewData('page')['props'];
        $this->assertSame(3, $props['stats']['task_runs']);
        $this->assertSame(3, end($props['dailyVelocity'])['runs']);
        $this->assertSame($contributor->id, $props['topContributors'][0]->id);
        $this->assertSame(2, $props['topContributors'][0]->runs);
    }

    public function test_bulk_task_import_notifies_project_views_per_batch_without_exposing_drafts(): void
    {
        Storage::fake();
        $owner = User::factory()->create();
        $collaborator = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Draft tasks',
            'short_name' => 'draft-tasks',
            'visibility' => 'draft',
            'n_answers_default' => 1,
        ]);
        $project->collaborators()->attach($collaborator);
        Event::fake([ProjectListChanged::class]);
        Storage::put('tasks.csv', "name\n".str_repeat("task\n", 501));

        app()->call([new ImportTasksFromCsv($project->id, 'tasks.csv', null, 501), 'handle']);

        $this->assertSame(501, $project->tasks()->count());
        Event::assertDispatchedTimes(ProjectListChanged::class, 2);
        foreach (Event::dispatched(ProjectListChanged::class) as [$event]) {
            $channels = array_map(fn ($channel) => $channel->name, $event->broadcastOn());
            $this->assertContains("private-project-owner.{$owner->id}", $channels);
            $this->assertContains("private-project-owner.{$collaborator->id}", $channels);
            $this->assertContains("private-project-tasks.{$project->id}", $channels);
            $this->assertNotContains('projects', $channels);
        }
    }

    public function test_public_task_import_refreshes_public_views_but_empty_import_does_not(): void
    {
        Storage::fake();
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Public tasks',
            'short_name' => 'public-tasks',
            'visibility' => 'public',
            'n_answers_default' => 1,
        ]);
        Event::fake([ProjectListChanged::class]);
        Storage::put('empty.json', '[]');
        app()->call([new ImportTasksFromJson($project->id, 'empty.json'), 'handle']);
        Event::assertNotDispatched(ProjectListChanged::class);

        Storage::put('tasks.json', '[{"name":"one"}]');
        app()->call([new ImportTasksFromJson($project->id, 'tasks.json'), 'handle']);
        $this->assertSame(1, $project->tasks()->count());
        Event::assertDispatched(ProjectListChanged::class, fn (ProjectListChanged $event): bool => in_array('projects', array_map(fn ($channel) => $channel->name, $event->broadcastOn()), true));
    }

    public function test_project_task_channel_only_authorizes_project_managers(): void
    {
        config()->set('broadcasting.default', 'reverb');
        config()->set('broadcasting.connections.reverb.key', 'test-key');
        config()->set('broadcasting.connections.reverb.secret', 'test-secret');
        config()->set('broadcasting.connections.reverb.app_id', 'test-app');
        require base_path('routes/channels.php');

        $owner = User::factory()->create();
        $collaborator = User::factory()->create();
        $other = User::factory()->create();
        Event::fake([ProjectListChanged::class]);
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Private', 'short_name' => 'private']);
        $project->collaborators()->attach($collaborator);
        $payload = ['socket_id' => '123.456', 'channel_name' => "private-project-tasks.{$project->id}"];

        $this->actingAs($other)->postJson('/broadcasting/auth', $payload)->assertForbidden();
        $this->actingAs($owner)->postJson('/broadcasting/auth', $payload)->assertOk();
        $this->actingAs($collaborator)->postJson('/broadcasting/auth', $payload)->assertOk();
        $this->postJson('/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => 'private-project-tasks.invalid'])->assertForbidden();
    }

    public function test_url_and_iiif_imports_notify_when_tasks_are_added(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Imports',
            'short_name' => 'imports',
            'n_answers_default' => 1,
        ]);
        Event::fake([ProjectListChanged::class]);

        (new RunTaskImporter($project->id, ImageUrlListImporter::class, [
            'urls' => "https://example.test/one.jpg\nhttps://example.test/two.jpg",
        ]))->handle(app(TaskPreEnricher::class));
        Event::assertDispatchedTimes(ProjectListChanged::class, 1);
        $this->assertSame(2, $project->tasks()->count());

        $job = new IngestIiifResourceJob($project->id, ['type' => 'Create', 'object' => ['id' => 'https://example.test/manifest']]);
        $job->handle();
        $job->handle();
        Event::assertDispatchedTimes(ProjectListChanged::class, 2);
        $this->assertSame(3, $project->tasks()->count());
    }

    public function test_task_import_refresh_is_discarded_on_transaction_rollback(): void
    {
        Storage::fake();
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Rollback', 'short_name' => 'rollback', 'n_answers_default' => 1]);
        Event::fake([ProjectListChanged::class]);
        Storage::put('rollback.json', '[{"name":"one"}]');

        DB::beginTransaction();
        app()->call([new ImportTasksFromJson($project->id, 'rollback.json'), 'handle']);
        DB::rollBack();

        $this->assertSame(0, $project->tasks()->count());
        Event::assertNotDispatched(ProjectListChanged::class);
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
