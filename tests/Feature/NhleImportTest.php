<?php

namespace Tests\Feature;

use App\Contracts\TaskPreEnricher;
use App\Importers\NhleImporter;
use App\Jobs\ImportNhlePage;
use App\Jobs\RunTaskImporter;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Client\Request;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class NhleImportTest extends TestCase
{
    use DatabaseTransactions;

    public function test_manager_can_queue_search_and_other_users_cannot(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-test', 'n_answers_default' => 1]);
        Queue::fake();

        $this->actingAs($other)->post("/projects/{$project->short_name}/import/nhle", [
            'mode' => 'search', 'query' => 'Stonehenge', 'layer' => '6',
        ])->assertForbidden();
        $this->actingAs($owner)->post("/projects/{$project->short_name}/import/nhle", [
            'mode' => 'search', 'query' => 'Stonehenge', 'layer' => '6',
        ])->assertRedirect()->assertSessionHasNoErrors();

        Queue::assertPushed(ImportNhlePage::class, fn (ImportNhlePage $job): bool => $job->projectId === $project->id
            && $job->config['query'] === 'Stonehenge' && $job->layer === 6);
    }

    public function test_area_requires_a_valid_nonempty_bounding_box(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-area', 'n_answers_default' => 1]);
        Queue::fake();

        $this->actingAs($owner)->post("/projects/{$project->short_name}/import/nhle", [
            'mode' => 'area', 'west' => 1, 'south' => 53, 'east' => -1, 'north' => 52, 'limit' => 10,
        ])->assertSessionHasErrors(['east', 'north']);

        Queue::assertNothingPushed();
    }

    public function test_manager_can_queue_a_bounding_box_import(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-valid-area', 'n_answers_default' => 1]);
        Queue::fake();

        $this->actingAs($owner)->post("/projects/{$project->short_name}/import/nhle", [
            'mode' => 'area', 'west' => -2, 'south' => 51, 'east' => -1, 'north' => 52, 'limit' => 10,
        ])->assertRedirect()->assertSessionHasNoErrors();

        Queue::assertPushed(ImportNhlePage::class, fn (ImportNhlePage $job): bool => $job->layer === 0
            && $job->config['west'] === -2 && $job->config['east'] === -1);
    }

    public function test_invalid_layer_is_not_queued(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-layer', 'n_answers_default' => 1]);
        Queue::fake();

        $this->actingAs($owner)->post("/projects/{$project->short_name}/import/nhle", [
            'mode' => 'search', 'query' => 'Test', 'layer' => '5',
        ])->assertSessionHasErrors('layer');

        Queue::assertNothingPushed();
    }

    public function test_selected_layer_imports_all_pages_and_retries_do_not_duplicate_tasks(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-pages', 'n_answers_default' => 2]);
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(function (Request $request) {
            $offset = (int) $request['resultOffset'];
            $ids = $offset === 0 ? range(1000001, 1000100) : range(1000101, 1000121);

            return Http::response([
                'features' => array_map(fn (int $id): array => ['attributes' => ['ListEntry' => $id, 'Name' => 'Test']], $ids),
                'exceededTransferLimit' => $offset === 0,
            ]);
        });

        $job = new ImportNhlePage($project->id, ['mode' => 'search', 'query' => 'Test', 'layer' => '6'], 6);
        $job->handle(app(NhleImporter::class));
        $job->handle(app(NhleImporter::class));
        Queue::pushed(ImportNhlePage::class)->first()->handle(app(NhleImporter::class));

        $this->assertSame(121, $project->tasks()->count());
        $this->assertSame(2, $project->tasks()->firstOrFail()->n_answers);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/6/query') && (int) $request['resultOffset'] === 100);
        Http::assertNotSent(fn (Request $request): bool => ! str_contains($request->url(), '/6/query'));
    }

    public function test_short_pages_with_more_results_continue_and_all_layers_are_visited(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-all-pages', 'n_answers_default' => 1]);
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(function (Request $request) {
            if (str_contains($request->url(), '/0/query') && (int) $request['resultOffset'] === 0) {
                return Http::response(['features' => [['attributes' => ['ListEntry' => 1000001, 'Name' => 'First']]], 'exceededTransferLimit' => true]);
            }
            if (str_contains($request->url(), '/6/query')) {
                return Http::response(['features' => [
                    ['attributes' => ['ListEntry' => 1000001, 'Name' => 'First']],
                    ['attributes' => ['ListEntry' => 1000002, 'Name' => 'Second']],
                ]]);
            }

            return Http::response(['features' => []]);
        });

        $job = new ImportNhlePage($project->id, ['mode' => 'search', 'query' => 'Test', 'layer' => 'all'], 0);
        $job->handle(app(NhleImporter::class));
        for ($index = 0; $index < 6; $index++) {
            Queue::pushed(ImportNhlePage::class)[$index]->handle(app(NhleImporter::class));
        }

        $this->assertSame(2, $project->tasks()->count());
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/0/query') && (int) $request['resultOffset'] === 1);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/10/query'));
        Queue::assertPushed(ImportNhlePage::class, 6);
    }

    public function test_empty_page_claiming_more_results_fails_instead_of_stopping(): void
    {
        Http::preventStrayRequests();
        Http::fake(['*FeatureServer/*/query*' => Http::response(['features' => [], 'exceededTransferLimit' => true])]);
        $this->expectException(\RuntimeException::class);

        (new NhleImporter)->page(['mode' => 'search', 'query' => 'Test'], 0, 0);
    }

    public function test_failed_page_can_be_retried_without_losing_the_import(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-retry', 'n_answers_default' => 1]);
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(['*FeatureServer/*/query*' => Http::sequence()
            ->push(['error' => ['message' => 'Unavailable']], 503)
            ->push(['features' => [['attributes' => ['ListEntry' => 1000001, 'Name' => 'Recovered']]]])]);
        $job = new ImportNhlePage($project->id, ['mode' => 'search', 'query' => 'Test', 'layer' => '6'], 6);

        try {
            $job->handle(app(NhleImporter::class));
            $this->fail('The failed page must fail the job.');
        } catch (RequestException $exception) {
            $this->assertSame(503, $exception->response->status());
        }
        $this->assertSame(0, $project->tasks()->count());
        Queue::assertNothingPushed();

        $job->handle(app(NhleImporter::class));
        $this->assertSame(1, $project->tasks()->count());
    }

    public function test_import_creates_and_deduplicates_tasks_from_historic_england(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-import', 'n_answers_default' => 1]);
        Http::preventStrayRequests();
        Http::fake([
            '*FeatureServer/0/query*' => Http::response(['features' => [['attributes' => [
                'ListEntry' => 1000001, 'Name' => 'Test building', 'Grade' => 'II', 'NGR' => 'SU 123 456',
            ]]]]),
        ]);
        $job = new RunTaskImporter($project->id, NhleImporter::class, ['mode' => 'search', 'query' => 'Test', 'limit' => 1]);

        $job->handle(app(TaskPreEnricher::class));
        $job->handle(app(TaskPreEnricher::class));

        $this->assertSame(1, $project->tasks()->count());
        $task = $project->tasks()->firstOrFail();
        $this->assertSame('https://historicengland.org.uk/listing/the-list/list-entry/1000001', $task->source_uri);
        $this->assertSame('Test building', $task->info['title']);
        $this->assertStringContainsString('Crown copyright', $task->info['attribution']);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/0/query') && str_contains($request['where'], 'TEST'));
    }

    public function test_area_import_sends_exact_boundary_with_holes_to_historic_england(): void
    {
        Http::preventStrayRequests();
        Http::fake(['*FeatureServer/*/query*' => Http::response(['features' => []])]);
        $boundary = json_encode(['type' => 'Polygon', 'coordinates' => [
            [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]],
            [[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]],
        ]]);

        iterator_to_array((new NhleImporter)->extract([
            'mode' => 'area', 'west' => 0, 'south' => 0, 'east' => 4, 'north' => 4,
            'boundary' => $boundary, 'limit' => 10,
        ]));

        Http::assertSent(fn (Request $request): bool => $request['geometryType'] === 'esriGeometryPolygon'
            && json_decode($request['geometry'], true)['rings'] === [
                [[0, 0], [0, 4], [4, 4], [4, 0], [0, 0]],
                [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]],
            ]);
    }

    public function test_area_import_uses_bounding_box_and_surfaces_upstream_errors(): void
    {
        Http::preventStrayRequests();
        Http::fake(['*FeatureServer/0/query*' => Http::response(['error' => ['message' => 'Service unavailable']])]);

        try {
            iterator_to_array((new NhleImporter)->extract([
                'mode' => 'area', 'west' => -2, 'south' => 51, 'east' => -1, 'north' => 52, 'limit' => 10,
            ]));
            $this->fail('The failed upstream response must fail the import.');
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString('Service unavailable', $exception->getMessage());
        }

        Http::assertSent(fn (Request $request): bool => $request['geometryType'] === 'esriGeometryEnvelope'
            && $request['geometry'] === '-2,51,-1,52');
    }

    public function test_malformed_exact_boundary_is_rejected_before_queueing(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'NHLE', 'short_name' => 'nhle-boundary', 'n_answers_default' => 1]);
        Queue::fake();

        $this->actingAs($owner)->post("/projects/{$project->short_name}/import/nhle", [
            'mode' => 'area', 'west' => -2, 'south' => 51, 'east' => -1, 'north' => 52,
            'boundary' => '{"type":"Point","coordinates":[-1,52]}', 'limit' => 10,
        ])->assertSessionHasErrors('boundary');

        Queue::assertNothingPushed();
    }
}
