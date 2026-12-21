<?php

namespace Tests\Feature;

use App\Jobs\ImportTasksFromCsv;
use App\Jobs\ImportTasksFromGoogle;
use App\Jobs\ImportTasksFromJson;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class TaskImportTest extends TestCase
{
    use DatabaseTransactions;

    private function project(int $nAnswers = 3): Project
    {
        $owner = User::factory()->create();

        return Project::create([
            'owner_id' => $owner->id,
            'name' => 'Import Project',
            'short_name' => 'import-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => $nAnswers,
        ]);
    }

    public function test_csv_job_creates_one_task_per_row_and_deletes_the_upload(): void
    {
        Storage::fake();
        $project = $this->project(4);
        Storage::put('imports/tasks.csv', "image_url,title\nhttps://e.org/1.jpg,Axe\nhttps://e.org/2.jpg,Dagger\n");

        app()->call([new ImportTasksFromCsv($project->id, 'imports/tasks.csv'), "handle"]);

        $tasks = Task::where('project_id', $project->id)->orderBy('id')->get();
        $this->assertCount(2, $tasks);
        $this->assertSame('Axe', $tasks[0]->info['title']);
        $this->assertSame('https://e.org/2.jpg', $tasks[1]->info['image_url']);
        $this->assertSame(4, (int) $tasks[0]->n_answers);
        $this->assertSame('ongoing', $tasks[0]->state);
        Storage::assertMissing('imports/tasks.csv');
    }

    public function test_csv_job_honours_n_answers_override(): void
    {
        Storage::fake();
        $project = $this->project(3);
        Storage::put('imports/one.csv', "title\nOnly\n");

        app()->call([new ImportTasksFromCsv($project->id, 'imports/one.csv', 7), "handle"]);

        $this->assertSame(7, (int) Task::where('project_id', $project->id)->value('n_answers'));
    }

    public function test_json_job_imports_objects_and_wraps_scalars(): void
    {
        Storage::fake();
        $project = $this->project();
        Storage::put('imports/tasks.json', json_encode([['title' => 'Axe'], 'plain-string']));

        app()->call([new ImportTasksFromJson($project->id, 'imports/tasks.json'), "handle"]);

        $tasks = Task::where('project_id', $project->id)->orderBy('id')->get();
        $this->assertCount(2, $tasks);
        $this->assertSame('Axe', $tasks[0]->info['title']);
        $this->assertSame('plain-string', $tasks[1]->info['value']);
        Storage::assertMissing('imports/tasks.json');
    }

    public function test_json_job_rejects_malformed_json_without_creating_tasks(): void
    {
        Storage::fake();
        $project = $this->project();
        Storage::put('imports/bad.json', '{not json');

        try {
            app()->call([new ImportTasksFromJson($project->id, 'imports/bad.json'), "handle"]);
            $this->fail('Expected JsonException');
        } catch (\JsonException) {
            $this->assertSame(0, Task::where('project_id', $project->id)->count());
        }
    }

    public function test_api_import_requires_authentication(): void
    {
        $project = $this->project();

        $this->postJson("/api/v1/projects/{$project->short_name}/import/csv")->assertUnauthorized();
        $this->postJson("/api/v1/projects/{$project->short_name}/import/json")->assertUnauthorized();
        $this->postJson("/api/v1/projects/{$project->short_name}/import/google")->assertUnauthorized();
    }

    public function test_api_csv_and_json_imports_validate_and_queue_jobs(): void
    {
        Storage::fake();
        Queue::fake();
        $project = $this->project();
        $this->actingAs(User::findOrFail($project->owner_id), 'sanctum');

        $this->postJson("/api/v1/projects/{$project->short_name}/import/csv", [])
            ->assertStatus(422)->assertJsonValidationErrors(['file']);

        $csv = UploadedFile::fake()->createWithContent('t.csv', "title\nAxe\n");
        $this->postJson("/api/v1/projects/{$project->short_name}/import/csv", ['file' => $csv, 'n_answers' => 2])
            ->assertStatus(202)->assertJson(['status' => 'queued', 'source' => 'csv']);
        Queue::assertPushed(ImportTasksFromCsv::class, fn ($j) => $j->projectId === $project->id && $j->nAnswers === 2);

        $json = UploadedFile::fake()->createWithContent('t.json', '[{"title":"Axe"}]');
        $this->postJson("/api/v1/projects/{$project->short_name}/import/json", ['file' => $json])
            ->assertStatus(202)->assertJson(['source' => 'json']);
        Queue::assertPushed(ImportTasksFromJson::class);
    }

    public function test_api_google_import_validates_source_type_and_queues_job(): void
    {
        Queue::fake();
        $project = $this->project();
        $this->actingAs(User::findOrFail($project->owner_id), 'sanctum');

        $this->postJson("/api/v1/projects/{$project->short_name}/import/google", [
            'source_type' => 'pdf',
            'document_id' => 'abc',
        ])->assertStatus(422)->assertJsonValidationErrors(['source_type']);

        $this->postJson("/api/v1/projects/{$project->short_name}/import/google", [
            'source_type' => 'sheet',
            'document_id' => 'abc123',
        ])->assertStatus(202)->assertJson(['source' => 'google_sheet']);

        Queue::assertPushed(ImportTasksFromGoogle::class);
    }
}
