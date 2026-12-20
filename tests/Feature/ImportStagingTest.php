<?php

namespace Tests\Feature;

use App\Importers\IiifManifestImporter;
use App\Importers\LinkedArtImporter;
use App\Jobs\ImportTasksFromCsv;
use App\Jobs\ImportTasksFromJson;
use App\Models\Project;
use App\Models\User;
use App\Services\ImportFieldMapper;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ImportStagingTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('staged-imports');
        Storage::fake('wrong-disk');
        config(['filesystems.imports' => 'staged-imports', 'filesystems.default' => 'wrong-disk']);
    }

    public function test_csv_import_reads_streams_from_the_import_disk_and_deletes_the_staged_file(): void
    {
        $project = $this->project();
        Storage::disk('staged-imports')->put('imports/tasks.csv', "title,description\nExample,Description\n");

        (new ImportTasksFromCsv($project->id, 'imports/tasks.csv'))->handle(app(ImportFieldMapper::class));

        $this->assertDatabaseHas('tasks', [
            'project_id' => $project->id,
            'info' => '{"title":"Example","description":"Description"}',
        ]);
        Storage::disk('staged-imports')->assertMissing('imports/tasks.csv');
        Storage::disk('wrong-disk')->assertMissing('imports/tasks.csv');
    }

    public function test_json_import_uses_the_import_disk(): void
    {
        $project = $this->project();
        Storage::disk('staged-imports')->put('imports/tasks.json', '[{"title":"Example"}]');

        (new ImportTasksFromJson($project->id, 'imports/tasks.json'))->handle(app(ImportFieldMapper::class));

        $this->assertDatabaseHas('tasks', [
            'project_id' => $project->id,
            'info' => '{"title":"Example"}',
        ]);
        Storage::disk('staged-imports')->assertMissing('imports/tasks.json');
    }

    public function test_csv_and_json_imports_apply_field_and_image_maps(): void
    {
        $project = $this->project();
        Storage::disk('staged-imports')->put('imports/mapped.csv', "name,media\nExample,https://example.org/csv.jpg\n");
        (new ImportTasksFromCsv(
            $project->id,
            'imports/mapped.csv',
            fieldMap: ['title' => 'name'],
            imagePath: 'media',
        ))->handle(app(ImportFieldMapper::class));
        Storage::disk('staged-imports')->put('imports/mapped.json', '[{"record":{"name":"JSON"},"image":{"url":"https://example.org/json.jpg"}}]');
        (new ImportTasksFromJson(
            $project->id,
            'imports/mapped.json',
            fieldMap: ['title' => 'record.name'],
            imagePath: 'image.url',
        ))->handle(app(ImportFieldMapper::class));

        $info = $project->tasks()->orderBy('id')->get()->pluck('info')->all();
        $this->assertSame(['title' => 'Example', 'image_url' => 'https://example.org/csv.jpg'], $info[0]);
        $this->assertSame(['title' => 'JSON', 'image_url' => 'https://example.org/json.jpg'], $info[1]);
    }

    public function test_linked_art_import_uses_the_import_disk(): void
    {
        Storage::disk('staged-imports')->put('imports/linked-art.json', json_encode([
            'id' => 'urn:object:1',
            '_label' => 'Example',
        ], JSON_THROW_ON_ERROR));

        $records = iterator_to_array(app(LinkedArtImporter::class)->extract([
            'storage_path' => 'imports/linked-art.json',
        ]), false);

        $this->assertSame('Example', $records[0]['title']);
        Storage::disk('staged-imports')->assertMissing('imports/linked-art.json');
    }

    public function test_linked_art_custom_mapping_preserves_normalized_fields_and_custom_image(): void
    {
        Storage::disk('staged-imports')->put('imports/linked-art.json', json_encode([
            'id' => 'urn:object:1',
            '_label' => 'Example',
            'media' => ['large' => 'https://example.org/custom.jpg'],
            'credit' => 'Courtesy',
        ], JSON_THROW_ON_ERROR));

        $records = iterator_to_array(app(LinkedArtImporter::class)->extract([
            'storage_path' => 'imports/linked-art.json',
            'field_map' => ['credit_line' => 'credit'],
            'image_path' => 'media.large',
        ]), false);

        $this->assertSame('Example', $records[0]['title']);
        $this->assertSame('Courtesy', $records[0]['credit_line']);
        $this->assertSame('https://example.org/custom.jpg', $records[0]['image_url']);
    }

    public function test_iiif_import_preserves_manifest_and_canvas_metadata(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://8.8.8.8/manifest' => Http::response([
            '@context' => 'http://iiif.io/api/presentation/3/context.json',
            'id' => 'https://8.8.8.8/manifest',
            'label' => ['en' => ['Manifest']],
            'metadata' => [['label' => ['en' => ['Repository']], 'value' => ['none' => ['Archive']]]],
            'items' => [[
                'id' => 'https://8.8.8.8/canvas/1',
                'label' => ['en' => ['Canvas']],
                'summary' => ['en' => ['Description']],
                'metadata' => [['label' => ['en' => ['Date']], 'value' => ['none' => ['1920']]]],
                'items' => [['items' => [['body' => ['id' => 'https://8.8.8.8/image.jpg']]]]],
            ]],
        ])]);

        $record = iterator_to_array(app(IiifManifestImporter::class)->extract([
            'manifest_url' => 'https://8.8.8.8/manifest',
        ]), false)[0];

        $this->assertSame('Manifest', $record['manifest_label']);
        $this->assertSame([['label' => 'Date', 'value' => '1920']], $record['metadata']);
        $this->assertSame([['label' => 'Repository', 'value' => 'Archive']], $record['manifest_metadata']);
        $this->assertSame('Description', $record['summary']);
    }

    public function test_web_upload_is_staged_on_the_import_disk_before_dispatch(): void
    {
        $project = $this->project();
        Queue::fake([ImportTasksFromCsv::class]);
        $file = UploadedFile::fake()->createWithContent('tasks.csv', "title\nExample\n");

        $this->actingAs($project->owner)
            ->post("/projects/{$project->short_name}/import/csv", ['file' => $file])
            ->assertRedirect();

        Queue::assertPushed(ImportTasksFromCsv::class, function (ImportTasksFromCsv $job): bool {
            Storage::disk('staged-imports')->assertExists($job->storagePath);

            return true;
        });
        $this->assertSame([], Storage::disk('wrong-disk')->allFiles('imports'));
    }

    public function test_api_upload_is_staged_on_the_import_disk_before_dispatch(): void
    {
        $project = $this->project();
        Queue::fake([ImportTasksFromJson::class]);
        $file = UploadedFile::fake()->createWithContent('tasks.json', '[{"title":"Example"}]');

        $this->actingAs($project->owner)
            ->postJson("/api/v1/projects/{$project->short_name}/import/json", ['file' => $file])
            ->assertAccepted();

        Queue::assertPushed(ImportTasksFromJson::class, fn (ImportTasksFromJson $job): bool => Storage::disk('staged-imports')->exists($job->storagePath));
    }

    private function project(): Project
    {
        return Project::create([
            'owner_id' => User::factory()->create()->id,
            'name' => 'Import staging',
            'short_name' => 'import-staging-'.uniqid(),
            'n_answers_default' => 1,
        ]);
    }
}
