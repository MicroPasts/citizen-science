<?php

namespace Tests\Feature;

use App\Events\ProjectListChanged;
use App\Jobs\EvaluateTaskConsensusJob;
use App\Jobs\RefreshProjectStatistics;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\TaskScheduler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class LegacyTaskRunImportTest extends TestCase
{
    use RefreshDatabase;

    private array $files = [];

    protected function tearDown(): void
    {
        foreach ($this->files as $file) {
            unlink($file);
        }

        parent::tearDown();
    }

    public function test_task_import_preserves_ids_and_runs_import_with_anonymous_fallback_and_safe_retries(): void
    {
        $project = $this->project();
        $contributor = User::factory()->create();
        $tasks = $this->file([['id' => 101, 'info' => ['image' => 'example']]]);
        $runs = $this->file([
            ['id' => 201, 'task_id' => 101, 'user_id' => 8, 'info' => ['answer' => 'yes'], 'created_at' => '2020-01-02T03:04:05Z', 'finish_time' => '2020-01-02T03:05:05Z', 'user_ip' => '192.0.2.1'],
            ['id' => 202, 'task_id' => 101, 'user_id' => 9, 'info' => ['answer' => 'no']],
            ['id' => 203, 'task_id' => 101, 'user_id' => 10, 'info' => []],
        ]);
        $users = $this->file((object) ['8' => $contributor->id, '10' => 999999]);

        $this->artisan('citsci:import-tasks', ['project' => $project->id, 'file' => $tasks, '--state' => 'completed'])->assertSuccessful();
        $task = $project->tasks()->firstOrFail();
        $this->assertSame('101', $task->legacy_source_id);
        Event::fake([ProjectListChanged::class]);
        Queue::fake([EvaluateTaskConsensusJob::class, RefreshProjectStatistics::class]);

        $args = ['project' => $project->id, 'file' => $runs, '--user-map' => $users];
        $this->artisan('citsci:import-task-runs', $args)->expectsOutputToContain('Imported 3 task runs; skipped 0')->assertSuccessful();
        $this->artisan('citsci:import-task-runs', $args)->expectsOutputToContain('Imported 0 task runs; skipped 3')->assertSuccessful();

        $imported = $project->taskRuns()->orderBy('legacy_source_id')->get();
        $this->assertCount(3, $imported);
        $this->assertSame($contributor->id, $imported[0]->user_id);
        $this->assertNull($imported[1]->user_id);
        $this->assertNull($imported[2]->user_id);
        $this->assertNull($imported[0]->user_ip);
        $this->assertSame(['answer' => 'yes'], $imported[0]->info);
        $this->assertSame('2020-01-02 03:04:05', $imported[0]->created_at->format('Y-m-d H:i:s'));
        $this->assertSame('2020-01-02 03:05:05', $imported[0]->finish_time->format('Y-m-d H:i:s'));
        $this->assertSame('completed', $task->fresh()->state);
        $this->assertSame('image_classification', $imported[0]->template_slug);
        $this->assertNotNull($imported[0]->template_category);
        $this->assertSame(0, $project->results()->count());
        Queue::assertPushed(EvaluateTaskConsensusJob::class);
        Queue::assertPushed(RefreshProjectStatistics::class);
        Event::assertDispatchedTimes(ProjectListChanged::class, 1);
    }

    public function test_existing_tasks_can_be_explicitly_mapped(): void
    {
        $project = $this->project();
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'state' => 'ongoing']);
        $runs = $this->file([['id' => 50, 'task_id' => 100, 'user_id' => null, 'info' => ['x' => 1]]]);
        $map = $this->file((object) ['100' => $task->id]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs, '--task-map' => $map])->assertSuccessful();

        $this->assertSame($task->id, $project->taskRuns()->firstOrFail()->task_id);
        $this->assertSame('ongoing', $task->fresh()->state);
    }

    public function test_missing_and_cross_project_task_mappings_fail_without_importing_any_runs(): void
    {
        $project = $this->project();
        $task = Task::create(['project_id' => $project->id, 'legacy_source_id' => '100', 'info' => []]);
        $other = $this->project('other');
        $otherTask = Task::create(['project_id' => $other->id, 'info' => []]);
        $runs = $this->file([
            ['id' => 1, 'task_id' => 100, 'info' => []],
            ['id' => 2, 'task_id' => 200, 'info' => []],
        ]);
        $map = $this->file((object) ['200' => $otherTask->id]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs])->assertFailed();
        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs, '--task-map' => $map])->assertFailed();
        $this->assertSame(0, $project->taskRuns()->count());
        $this->assertNotNull($task->fresh());
    }

    public function test_invalid_json_and_duplicate_run_ids_fail_atomically(): void
    {
        $project = $this->project();
        Task::create(['project_id' => $project->id, 'legacy_source_id' => '100', 'info' => []]);
        $invalid = $this->rawFile('{');
        $duplicate = $this->file([
            ['id' => 1, 'task_id' => 100, 'info' => []],
            ['id' => 1, 'task_id' => 100, 'info' => []],
        ]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $invalid])->assertFailed();
        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $duplicate])->assertFailed();
        $this->assertSame(0, $project->taskRuns()->count());
    }

    public function test_duplicate_task_source_ids_do_not_delete_existing_tasks_when_truncating(): void
    {
        $project = $this->project();
        $task = Task::create(['project_id' => $project->id, 'info' => []]);
        $tasks = $this->file([['id' => 100, 'info' => []], ['id' => 100, 'info' => []]]);
        $malformed = $this->file([['id' => 100]]);

        $this->artisan('citsci:import-tasks', ['project' => $project->id, 'file' => $tasks, '--truncate' => true])->assertFailed();
        $this->artisan('citsci:import-tasks', ['project' => $project->id, 'file' => $malformed, '--truncate' => true])->assertFailed();
        $this->assertNotNull($task->fresh());
    }

    public function test_missing_user_and_invalid_mapping_files_are_reported(): void
    {
        $project = $this->project();
        Task::create(['project_id' => $project->id, 'legacy_source_id' => '100', 'info' => []]);
        $user = User::factory()->create();
        $userId = $user->id;
        $user->delete();
        $runs = $this->file([['id' => 1, 'task_id' => 100, 'user_id' => 5, 'info' => []]]);
        $invalid = $this->file([1, 2]);
        $users = $this->file((object) ['5' => $userId]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs, '--user-map' => $invalid])->assertFailed();
        $this->assertSame(0, $project->taskRuns()->count());
        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs, '--user-map' => $users])->assertSuccessful();
        $this->assertNull($project->taskRuns()->firstOrFail()->user_id);
    }

    public function test_admin_can_import_runs_and_non_admin_cannot(): void
    {
        $project = $this->project();
        Task::create(['project_id' => $project->id, 'legacy_source_id' => '100', 'info' => []]);
        $runs = $this->file([['id' => 1, 'task_id' => 100, 'info' => []]]);
        $payload = ['project_id' => $project->id, 'file' => basename($runs)];
        $admin = User::factory()->create(['role' => 'admin', 'is_admin' => true]);
        $user = User::factory()->create();

        $this->actingAs($user)->post('/admin/imports/task-runs', $payload)->assertForbidden();
        $this->actingAs($admin)->post('/admin/imports/task-runs', $payload)->assertRedirect()->assertSessionHas('success');
        $this->assertSame(1, $project->taskRuns()->count());
        $this->actingAs($admin)->post('/admin/imports/task-runs', ['project_id' => $project->id, 'file' => 'missing.json'])
            ->assertRedirect()->assertSessionHas('error');
    }

    public function test_separate_uploads_only_appear_in_their_categories_and_can_be_imported(): void
    {
        $project = $this->project();
        $admin = User::factory()->create(['role' => 'admin', 'is_admin' => true]);
        $this->actingAs($admin);

        $tasks = $this->upload('tasks', [['id' => 100, 'info' => ['name' => 'task']]]);
        $runs = $this->upload('task-runs', [['id' => 200, 'task_id' => 100, 'info' => ['answer' => 'yes']]]);
        $mapping = $this->upload('mappings', (object) ['1' => 2]);

        $props = $this->get('/admin/imports')->assertOk()->viewData('page')['props'];
        $this->assertContains($tasks, array_column($props['taskFiles'], 'path'));
        $this->assertNotContains($runs, array_column($props['taskFiles'], 'path'));
        $this->assertContains($runs, array_column($props['taskRunFiles'], 'path'));
        $this->assertNotContains($tasks, array_column($props['taskRunFiles'], 'path'));
        $this->assertContains($mapping, array_column($props['mappingFiles'], 'path'));

        $this->post('/admin/imports/run', ['project_id' => $project->id, 'file' => $tasks, 'state' => 'ongoing'])
            ->assertRedirect()->assertSessionHas('success');
        $this->post('/admin/imports/task-runs', ['project_id' => $project->id, 'file' => $runs])
            ->assertRedirect()->assertSessionHas('success');
        $this->assertSame(1, $project->tasks()->count());
        $this->assertSame(1, $project->taskRuns()->count());

        $this->post('/admin/imports/run', ['project_id' => $project->id, 'file' => $runs, 'state' => 'ongoing', 'truncate' => true])
            ->assertSessionHasErrors('file');
        $this->post('/admin/imports/task-runs', ['project_id' => $project->id, 'file' => $tasks])
            ->assertSessionHasErrors('file');
        $this->post('/admin/imports/task-runs', ['project_id' => $project->id, 'file' => $runs, 'task_map' => $tasks])
            ->assertSessionHasErrors('task_map');
        $this->assertSame(1, $project->tasks()->count());
    }

    public function test_uploads_reject_wrong_file_types_and_require_admin(): void
    {
        $user = User::factory()->create();
        $admin = User::factory()->create(['role' => 'admin', 'is_admin' => true]);
        $task = json_encode([['id' => 1, 'info' => []]], JSON_THROW_ON_ERROR);
        $run = json_encode([['id' => 2, 'task_id' => 1, 'info' => []]], JSON_THROW_ON_ERROR);

        $this->actingAs($user)->post('/admin/imports/upload', ['type' => 'tasks', 'file' => UploadedFile::fake()->createWithContent('tasks.json', $task)])
            ->assertForbidden();
        $this->actingAs($admin)->post('/admin/imports/upload', ['type' => 'tasks', 'file' => UploadedFile::fake()->createWithContent('runs.json', $run)])
            ->assertSessionHasErrors('file');
        $this->post('/admin/imports/upload', ['type' => 'task-runs', 'file' => UploadedFile::fake()->createWithContent('tasks.json', $task)])
            ->assertSessionHasErrors('file');
        $this->post('/admin/imports/upload', ['type' => 'mappings', 'file' => UploadedFile::fake()->createWithContent('runs.json', $run)])
            ->assertSessionHasErrors('file');
        $this->post('/admin/imports/upload', ['type' => 'tasks', 'file' => UploadedFile::fake()->createWithContent('invalid.json', '{')])
            ->assertSessionHasErrors('file');
    }

    public function test_task_import_rejects_task_runs_even_when_truncating(): void
    {
        $project = $this->project();
        $task = Task::create(['project_id' => $project->id, 'info' => []]);
        $runs = $this->file([['id' => 1, 'task_id' => 100, 'info' => []]]);

        $this->artisan('citsci:import-tasks', ['project' => $project->id, 'file' => $runs, '--truncate' => true])
            ->expectsOutputToContain('contains task runs, not tasks')->assertFailed();
        $this->assertNotNull($task->fresh());
        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $this->file([['id' => 1, 'info' => []]])])
            ->assertFailed();
        $this->assertSame(0, $project->taskRuns()->count());
    }

    public function test_import_closes_only_tasks_that_meet_their_redundancy_and_updates_project_progress(): void
    {
        $project = $this->project();
        $complete = Task::create(['project_id' => $project->id, 'legacy_source_id' => '101', 'info' => [], 'n_answers' => 2, 'state' => 'ongoing']);
        $ongoing = Task::create(['project_id' => $project->id, 'legacy_source_id' => '102', 'info' => [], 'n_answers' => 3, 'state' => 'ongoing']);
        $runs = $this->file([
            ['id' => 1, 'task_id' => 101, 'info' => []],
            ['id' => 2, 'task_id' => 101, 'info' => []],
            ['id' => 3, 'task_id' => 102, 'info' => []],
            ['id' => 4, 'task_id' => 102, 'info' => []],
        ]);
        Event::fake([ProjectListChanged::class]);
        Queue::fake([EvaluateTaskConsensusJob::class, RefreshProjectStatistics::class]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs])
            ->expectsOutputToContain('Completed 1 tasks')->assertSuccessful();

        $this->assertSame('completed', $complete->fresh()->state);
        $this->assertSame('ongoing', $ongoing->fresh()->state);
        $this->assertSame($ongoing->id, app(TaskScheduler::class)->nextTask($project, null, '192.0.2.1')->id);
        $this->assertSame(0, $project->results()->count());
        Queue::assertPushed(EvaluateTaskConsensusJob::class, fn (EvaluateTaskConsensusJob $job) => $job->taskId === $complete->id);
        Queue::assertPushed(RefreshProjectStatistics::class);
        Event::assertDispatchedTimes(ProjectListChanged::class, 1);
        $stats = $this->actingAs($project->owner)->get("/projects/{$project->short_name}/dashboard")
            ->assertOk()->viewData('page')['props']['stats'];
        $this->assertSame(1, $stats['completed_tasks']);
        $this->assertEquals(50, $stats['completion_pct']);
    }

    public function test_retry_reconciles_previously_imported_runs_without_duplicates(): void
    {
        $project = $this->project();
        $task = Task::create(['project_id' => $project->id, 'legacy_source_id' => '101', 'info' => [], 'n_answers' => 2, 'state' => 'ongoing']);
        $runs = $this->file([
            ['id' => 1, 'task_id' => 101, 'info' => []],
            ['id' => 2, 'task_id' => 101, 'info' => []],
        ]);
        $args = ['project' => $project->id, 'file' => $runs];
        $this->artisan('citsci:import-task-runs', $args)->assertSuccessful();
        $task->refresh()->update(['state' => 'ongoing']);
        Event::fake([ProjectListChanged::class]);

        $this->artisan('citsci:import-task-runs', $args)
            ->expectsOutputToContain('Imported 0 task runs; skipped 2')
            ->expectsOutputToContain('Completed 1 tasks')->assertSuccessful();
        $this->assertSame('completed', $task->fresh()->state);
        $this->assertSame(2, $project->taskRuns()->count());
        Event::assertDispatchedTimes(ProjectListChanged::class, 1);
    }

    public function test_retry_backfills_missing_template_snapshots_without_duplicate_runs(): void
    {
        $project = $this->project();
        $project->update(['presenter_config' => ['template' => 'historic_map_feature_recording']]);
        $task = Task::create(['project_id' => $project->id, 'legacy_source_id' => '101', 'info' => [], 'n_answers' => 1, 'state' => 'completed']);
        $runs = $this->file([['id' => 1, 'task_id' => 101, 'info' => ['features' => ['Settlement']]]]);
        Queue::fake([EvaluateTaskConsensusJob::class, RefreshProjectStatistics::class]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs])->assertSuccessful();
        $run = $project->taskRuns()->firstOrFail();
        $run->update(['template_slug' => null, 'template_category' => null]);

        $this->artisan('citsci:import-task-runs', ['project' => $project->id, 'file' => $runs])
            ->expectsOutputToContain('skipped 1 already imported; backfilled 1 template snapshots')
            ->assertSuccessful();

        $run->refresh();
        $this->assertSame(1, $project->taskRuns()->count());
        $this->assertSame('historic_map_feature_recording', $run->template_slug);
        $this->assertSame('Geography & Maps', $run->template_category);
        $this->assertTrue($task->fresh()->is($run->task));
        Queue::assertPushed(EvaluateTaskConsensusJob::class);
        Queue::assertPushed(RefreshProjectStatistics::class);
    }

    public function test_live_submission_schedules_project_refresh_even_before_redundancy_is_met(): void
    {
        $project = $this->project();
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 2, 'state' => 'ongoing']);
        Queue::fake([EvaluateTaskConsensusJob::class, RefreshProjectStatistics::class]);
        Event::fake([ProjectListChanged::class]);
        $scheduler = app(TaskScheduler::class);

        $scheduler->submitRun($project, $task, ['answer' => 'first'], null, '192.0.2.1');
        $this->assertSame('ongoing', $task->fresh()->state);
        Event::assertNotDispatched(ProjectListChanged::class);
        Queue::assertPushed(RefreshProjectStatistics::class, 1);

        $scheduler->submitRun($project, $task, ['answer' => 'second'], null, '192.0.2.2');
        $this->assertSame('completed', $task->fresh()->state);
        Queue::assertPushed(RefreshProjectStatistics::class, 1);
        Queue::assertPushed(EvaluateTaskConsensusJob::class);
    }

    private function upload(string $type, mixed $contents): string
    {
        $response = $this->post('/admin/imports/upload', [
            'type' => $type,
            'file' => UploadedFile::fake()->createWithContent('import.json', json_encode($contents, JSON_THROW_ON_ERROR)),
        ])->assertRedirect()->assertSessionHas('success');

        $message = $response->getSession()->get('success');
        $this->assertSame(1, preg_match('/^Uploaded (.+) to the /', $message, $matches));
        $path = $type.'/'.$matches[1];
        $this->files[] = storage_path('app/imports/'.$path);

        return $path;
    }

    private function project(string $shortName = 'import-test'): Project
    {
        return Project::create(['owner_id' => User::factory()->create()->id, 'name' => 'Import', 'short_name' => $shortName]);
    }

    private function file(mixed $data): string
    {
        return $this->rawFile(json_encode($data, JSON_THROW_ON_ERROR));
    }

    private function rawFile(string $contents): string
    {
        $directory = storage_path('app/imports');
        if (! is_dir($directory)) {
            mkdir($directory, 0755, true);
        }
        $path = tempnam($directory, 'test-import-');
        file_put_contents($path, $contents);
        $this->files[] = $path;

        return $path;
    }
}
