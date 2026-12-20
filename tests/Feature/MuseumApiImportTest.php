<?php

namespace Tests\Feature;

use App\Contracts\TaskPreEnricher;
use App\Importers\MuseumApiImporter;
use App\Jobs\ImportMuseumSearchPage;
use App\Jobs\RunTaskImporter;
use App\Models\Project;
use App\Models\User;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Client\Request;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class MuseumApiImportTest extends TestCase
{
    use DatabaseTransactions;

    #[TestWith(['vna', 'api.vam.ac.uk/v2/objects/search*', 'page', 3, ['records' => []]])]
    #[TestWith(['aic', 'api.artic.edu/api/v1/artworks/search*', 'page', 3, ['data' => []]])]
    #[TestWith(['cleveland', 'openaccess-api.clevelandart.org/api/artworks/*', 'skip', 20, ['data' => []]])]
    #[TestWith(['met', 'collectionapi.metmuseum.org/public/collection/v1.1/search*', 'offset', 20, ['total' => 0, 'objectIDs' => null]])]
    #[TestWith(['rijksmuseum', 'www.rijksmuseum.nl/api/en/collection*', 'p', 3, ['artObjects' => []]])]
    #[TestWith(['smithsonian', 'api.si.edu/openaccess/api/v1.0/search*', 'start', 20, ['response' => ['rows' => []]]])]
    #[TestWith(['europeana', 'api.europeana.eu/record/v2/search.json*', 'start', 21, ['items' => []]])]
    public function test_museum_provider_requests_the_selected_page(string $provider, string $url, string $parameter, int $expected, array $response): void
    {
        Http::preventStrayRequests();
        Http::fake([$url => Http::response($response)]);

        $result = (new MuseumApiImporter)->previewPage(['provider' => $provider, 'query' => 'bronze', 'api_key' => 'test'], 2, 10);

        $this->assertSame([], $result['records']);
        $this->assertFalse($result['has_more']);
        Http::assertSent(fn (Request $request): bool => (int) $request[$parameter] === $expected);
    }

    public function test_science_museum_requests_the_selected_page(): void
    {
        Http::preventStrayRequests();
        Http::fake(['collection.sciencemuseumgroup.org.uk/search/objects*' => Http::response(['data' => []])]);

        $result = (new MuseumApiImporter)->previewPage(['provider' => 'science_museum', 'query' => 'steam'], 2, 10);

        $this->assertFalse($result['has_more']);
        Http::assertSent(fn (Request $request): bool => (int) $request['page']['number'] === 2);
    }

    public function test_custom_museum_api_maps_configured_fields_into_task_info(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://8.8.8.8/search*' => Http::response([
            'meta' => ['total' => 1],
            'data' => [['name' => 'Custom object', 'media' => ['primary' => 'https://example.org/image.jpg'], 'id' => 42]],
        ])]);

        $result = (new MuseumApiImporter)->previewPage([
            'provider' => 'custom',
            'query' => 'bronze axe',
            'custom_api_url' => 'https://8.8.8.8/search?q={query}&page={page}&limit={limit}',
            'items_path' => 'data',
            'total_path' => 'meta.total',
            'field_map' => [
                'title' => 'name',
                'image_url' => 'media.primary',
                'source_uri' => 'id',
            ],
        ], 3, 10);

        $this->assertSame([[
            'title' => 'Custom object',
            'image_url' => 'https://example.org/image.jpg',
            'source_uri' => 42,
        ]], $result['records']);
        $this->assertSame(1, $result['total']);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), 'q=bronze%20axe')
            && str_contains($request->url(), 'page=3')
            && str_contains($request->url(), 'limit=10'));
    }

    public function test_task_importer_enforces_the_configured_maximum_records(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Limit', 'short_name' => 'museum-limit-test']);

        (new RunTaskImporter($project->id, MuseumApiImporter::class, [
            'approved_records' => [
                ['title' => 'One', 'source_uri' => 'one'],
                ['title' => 'Two', 'source_uri' => 'two'],
                ['title' => 'Three', 'source_uri' => 'three'],
            ],
            'max_records' => 2,
        ]))->handle(app(TaskPreEnricher::class));

        $this->assertSame(['One', 'Two'], $project->tasks()->orderBy('id')->get()
            ->map(fn ($task): string => $task->info['title'])->all());
    }

    public function test_previewed_pages_require_approval_and_respect_the_search_limit(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-pages-test', 'n_answers_default' => 1]);
        $url = "/projects/{$project->short_name}/import/museum-api";
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => function (Request $request) {
            $page = (int) $request['page'];
            $records = array_map(fn (int $number): array => [
                'systemNumber' => "O{$page}{$number}", '_primaryTitle' => "Object {$page}-{$number}",
                '_primaryImageId' => $page === 1 && $number === 1 ? null : "image{$page}{$number}",
            ], range(1, 10));

            return Http::response(['records' => $records]);
        }]);
        $search = ['provider' => 'vna', 'query' => 'bronze', 'limit' => 11, 'page' => 0, 'new_search' => true];

        $this->actingAs($owner)->postJson($url, ['token' => str_repeat('x', 40)])->assertUnprocessable();
        $first = $this->postJson("{$url}/preview", $search)->assertOk()->assertJsonPath('has_more', true)->json();
        $this->assertCount(9, $first['records']);
        Queue::assertNothingPushed();
        $this->postJson($url, ['token' => $first['token'], 'approved_records' => [['title' => 'Injected']]])
            ->assertOk()->assertJsonPath('queued', 9);
        $this->postJson($url, ['token' => $first['token']])->assertUnprocessable();
        Queue::assertPushed(RunTaskImporter::class, fn (RunTaskImporter $job): bool => $job->config['approved_records'] === $first['records']);

        $revisited = $this->postJson("{$url}/preview", array_merge($search, ['new_search' => false]))
            ->assertOk()->assertJsonPath('remaining', 2)->json();
        $this->assertSame([], $revisited['records']);
        $this->postJson($url, ['token' => $revisited['token']])->assertUnprocessable();

        $second = $this->postJson("{$url}/preview", array_merge($search, ['page' => 1, 'new_search' => false]))
            ->assertOk()->assertJsonPath('remaining', 2)->json();
        $this->assertCount(10, $second['records']);
        $this->assertSame('Object 2-1', $second['records'][0]['title']);
        $this->postJson($url, ['token' => $second['token'], 'selected' => [1, 9]])->assertOk()->assertJsonPath('queued', 2);
        Queue::assertPushed(RunTaskImporter::class, fn (RunTaskImporter $job): bool => $job->config['approved_records'] === [$second['records'][1], $second['records'][9]]);
        $this->postJson("{$url}/preview", array_merge($search, ['page' => 2, 'new_search' => false]))
            ->assertUnprocessable()->assertJsonValidationErrors('limit');
    }

    public function test_selected_records_are_queued_and_unselected_records_remain_available(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-selection-test', 'n_answers_default' => 1]);
        $url = "/projects/{$project->short_name}/import/museum-api";
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => Http::response([
            'info' => ['record_count' => 23, 'record_count_exact' => true],
            'records' => [
                ['systemNumber' => 'O1', '_primaryTitle' => 'First', '_primaryImageId' => 'one'],
                ['systemNumber' => 'O2', '_primaryTitle' => 'Second', '_primaryImageId' => 'two'],
                ['systemNumber' => 'O3', '_primaryTitle' => 'Third', '_primaryImageId' => 'three'],
            ],
        ])]);

        $preview = $this->actingAs($owner)->postJson("{$url}/preview", [
            'provider' => 'vna', 'query' => 'bronze', 'limit' => 2, 'page' => 0, 'new_search' => true,
        ])->assertOk()->assertJsonPath('total', 23)->assertJsonPath('total_is_exact', true)->json();
        $this->assertCount(3, $preview['records']);
        $this->postJson($url, ['token' => $preview['token'], 'selected' => []])->assertUnprocessable();
        $this->postJson($url, ['token' => $preview['token'], 'selected' => [0, 0]])->assertUnprocessable();
        $this->postJson($url, ['token' => $preview['token'], 'selected' => [4]])->assertUnprocessable();
        $this->postJson($url, ['token' => $preview['token'], 'selected' => [0, 1, 2]])->assertUnprocessable();
        Queue::assertNothingPushed();

        $result = $this->postJson($url, ['token' => $preview['token'], 'selected' => [2], 'approved_records' => [['title' => 'Injected']]])
            ->assertOk()->assertJsonPath('queued', 1)->assertJsonPath('remaining', 1)->json();
        Queue::assertPushed(RunTaskImporter::class, fn (RunTaskImporter $job): bool => $job->config['approved_records'] === [$preview['records'][2]]);
        $this->assertSame(['First', 'Second'], array_column($result['records'], 'title'));
        $this->postJson($url, ['token' => $preview['token'], 'selected' => [0]])->assertUnprocessable();
        $this->postJson($url, ['token' => $result['token'], 'selected' => [1]])->assertOk()->assertJsonPath('queued', 1);
        Queue::assertPushed(RunTaskImporter::class, fn (RunTaskImporter $job): bool => $job->config['approved_records'] === [$preview['records'][1]]);
    }

    public function test_bulk_import_preserves_unchecked_records_and_remaining_limit(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-bulk-test', 'n_answers_default' => 1]);
        $url = "/projects/{$project->short_name}/import/museum-api";
        $search = ['provider' => 'vna', 'query' => 'bronze', 'limit' => 3, 'api_key' => 'test', 'question' => ''];
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => function (Request $request) {
            $page = (int) $request['page'];

            return Http::response(['records' => array_map(fn (int $number): array => [
                'systemNumber' => "O{$page}{$number}", '_primaryTitle' => "Object {$page}-{$number}", '_primaryImageId' => "image{$page}{$number}",
            ], range(1, 10))]);
        }]);

        $first = $this->actingAs($owner)->postJson("{$url}/preview", $search + ['page' => 0, 'new_search' => true])->assertOk()->json();
        $second = $this->postJson("{$url}/preview", $search + [
            'page' => 1, 'new_search' => false, 'selection_token' => $first['token'], 'selected' => [0, 3, 4, 5, 6, 7, 8, 9],
        ])->assertOk()->json();
        $this->postJson($url, ['token' => $second['token'], 'selected' => [0]])->assertOk()->assertJsonPath('remaining', 2);
        $revisited = $this->postJson("{$url}/preview", $search + ['page' => 0, 'new_search' => false])
            ->assertOk()->json();
        $this->assertNotContains(1, $revisited['selected']);
        $this->assertNotContains(2, $revisited['selected']);
        $this->postJson("{$url}/all", $search + ['token' => $first['token'], 'selected' => [0]])->assertUnprocessable();
        $this->postJson("{$url}/all", array_merge($search, ['limit' => 4, 'token' => $revisited['token'], 'selected' => [0]]))->assertUnprocessable();
        $this->postJson("{$url}/all", $search + ['token' => $revisited['token'], 'selected' => [0, 2, 3, 4, 5, 6, 7, 8, 9]])
            ->assertOk()->assertJsonPath('limit', 3)->assertJsonPath('remaining', 2);

        Queue::assertPushed(ImportMuseumSearchPage::class, fn (ImportMuseumSearchPage $job): bool => $job->remaining === 2
            && isset($job->excluded['https://collections.vam.ac.uk/item/O12'])
            && isset($job->excluded['https://collections.vam.ac.uk/item/O21'])
            && isset($job->excluded['https://collections.vam.ac.uk/item/O22'])
            && ! isset($job->excluded['https://collections.vam.ac.uk/item/O11'])
            && ! isset($job->excluded['https://collections.vam.ac.uk/item/O13'])
            && ! isset($job->config['api_key'])
            && $job instanceof ShouldBeEncrypted);
        $this->postJson("{$url}/all", $search + ['token' => $revisited['token'], 'selected' => [0]])->assertUnprocessable();
        $this->postJson("{$url}/preview", $search + ['page' => 1, 'new_search' => false])->assertUnprocessable();
    }

    public function test_bulk_import_pages_through_results_without_exceeding_limit(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-bulk-pages', 'n_answers_default' => 1]);
        Queue::fake([ImportMuseumSearchPage::class]);
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => function (Request $request) {
            $page = (int) $request['page'];
            $numbers = $page === 1 ? range(1, 10) : [1, 2];

            return Http::response(['records' => array_map(fn (int $number): array => [
                'systemNumber' => "O{$page}{$number}", '_primaryTitle' => "Object {$page}-{$number}",
                '_primaryImageId' => $page === 1 && $number > 2 ? null : "image{$page}{$number}",
            ], $numbers)]);
        }]);
        $job = new ImportMuseumSearchPage($project->id, 'bulk-run', ['provider' => 'vna', 'query' => 'bronze'], 2, [
            'https://collections.vam.ac.uk/item/O11' => true,
        ]);

        $job->handle(app(MuseumApiImporter::class), app(TaskPreEnricher::class));
        $this->assertSame(['Object 1-2'], $project->tasks()->get()->map(fn ($task) => $task->info['title'])->all());
        Queue::assertPushed(ImportMuseumSearchPage::class, fn (ImportMuseumSearchPage $next): bool => $next->page === 1 && $next->remaining === 1);
        $next = Queue::pushed(ImportMuseumSearchPage::class)->first();
        $next->handle(app(MuseumApiImporter::class), app(TaskPreEnricher::class));
        $this->assertSame(['Object 1-2', 'Object 2-1'], $project->tasks()->orderBy('id')->get()->map(fn ($task) => $task->info['title'])->all());
        Queue::assertPushedTimes(ImportMuseumSearchPage::class, 1);
    }

    public function test_bulk_import_accepts_and_imports_up_to_500_records(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-500-test', 'n_answers_default' => 1]);
        $url = "/projects/{$project->short_name}/import/museum-api";
        $search = ['provider' => 'vna', 'query' => 'bronze', 'limit' => 500];
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => function (Request $request) {
            $page = (int) $request['page'];

            return Http::response(['info' => ['record_count' => 510, 'record_count_exact' => true], 'records' => array_map(fn (int $number): array => [
                'systemNumber' => "O{$page}-{$number}", '_primaryTitle' => "Object {$page}-{$number}", '_primaryImageId' => "image{$page}-{$number}",
            ], range(1, 10))]);
        }]);

        $preview = $this->actingAs($owner)->postJson("{$url}/preview", $search + ['page' => 0, 'new_search' => true])
            ->assertOk()->assertJsonPath('remaining', 500)->json();
        $this->postJson("{$url}/all", $search + ['token' => $preview['token'], 'selected' => range(0, 9)])
            ->assertOk()->assertJsonPath('remaining', 500)->assertJsonPath('limit', 500);

        for ($page = 0; $page < 50; $page++) {
            $job = Queue::pushed(ImportMuseumSearchPage::class)[$page];
            $job->handle(app(MuseumApiImporter::class), app(TaskPreEnricher::class));
        }

        $this->assertSame(500, $project->tasks()->count());
        Queue::assertPushedTimes(ImportMuseumSearchPage::class, 50);
    }

    public function test_museum_search_rejects_limits_above_500(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-over-limit-test', 'n_answers_default' => 1]);
        $url = "/projects/{$project->short_name}/import/museum-api";
        $search = ['provider' => 'vna', 'query' => 'bronze', 'limit' => 501];
        Queue::fake();
        Http::preventStrayRequests();

        $this->actingAs($owner)->postJson("{$url}/preview", $search + ['page' => 0, 'new_search' => true])
            ->assertUnprocessable()->assertJsonValidationErrors(['limit']);
        $this->postJson("{$url}/all", $search + ['token' => str_repeat('x', 40), 'selected' => []])
            ->assertUnprocessable()->assertJsonValidationErrors(['limit']);
        Queue::assertNothingPushed();
    }

    #[TestWith(['vna', 'api.vam.ac.uk/v2/objects/search*', ['records' => [], 'info' => ['record_count' => 10000, 'record_count_exact' => false]], 10000, false])]
    #[TestWith(['aic', 'api.artic.edu/api/v1/artworks/search*', ['data' => [], 'pagination' => ['total' => 123]], 123, true])]
    #[TestWith(['cleveland', 'openaccess-api.clevelandart.org/api/artworks/*', ['data' => [], 'info' => ['total' => 456]], 456, true])]
    #[TestWith(['met', 'collectionapi.metmuseum.org/public/collection/v1.1/search*', ['total' => 0, 'objectIDs' => null], 0, true])]
    #[TestWith(['science_museum', 'collection.sciencemuseumgroup.org.uk/search/objects*', ['data' => [], 'meta' => ['count' => ['type' => ['objects' => 321]]]], 321, true])]
    #[TestWith(['rijksmuseum', 'www.rijksmuseum.nl/api/en/collection*', ['artObjects' => [], 'count' => 111], 111, true])]
    #[TestWith(['smithsonian', 'api.si.edu/openaccess/api/v1.0/search*', ['response' => ['rows' => [], 'rowCount' => 222]], 222, true])]
    #[TestWith(['europeana', 'api.europeana.eu/record/v2/search.json*', ['items' => [], 'totalResults' => 333], 333, true])]
    public function test_provider_search_totals_are_reported(string $provider, string $url, array $response, int $total, bool $exact): void
    {
        Http::preventStrayRequests();
        Http::fake([$url => Http::response($response)]);

        $result = (new MuseumApiImporter)->previewPage(['provider' => $provider, 'query' => 'bronze', 'api_key' => 'test'], 0, 10);

        $this->assertSame($total, $result['total']);
        $this->assertSame($exact, $result['total_is_exact']);
    }

    #[TestWith([10, false])]
    #[TestWith([11, true])]
    public function test_exact_total_controls_navigation_after_a_full_page(int $total, bool $hasMore): void
    {
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => Http::response([
            'info' => ['record_count' => $total, 'record_count_exact' => true],
            'records' => array_fill(0, 10, ['_primaryImageId' => 'image']),
        ])]);

        $result = (new MuseumApiImporter)->previewPage(['provider' => 'vna', 'query' => 'bronze'], 0, 10);

        $this->assertSame($hasMore, $result['has_more']);
    }

    public function test_approved_records_are_imported_without_refetching_the_museum(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-snapshot-test', 'n_answers_default' => 1]);
        $records = [['provider' => 'vna', 'title' => 'Reviewed object', 'source_uri' => 'https://collections.vam.ac.uk/item/O123', 'image_url' => 'https://example.org/image.jpg']];
        Http::preventStrayRequests();
        Http::fake();

        (new RunTaskImporter($project->id, MuseumApiImporter::class, ['provider' => 'vna', 'approved_records' => $records]))
            ->handle(app(TaskPreEnricher::class));

        $this->assertSame('Reviewed object', $project->tasks()->firstOrFail()->info['title']);
        Http::assertNothingSent();
    }

    public function test_malformed_provider_response_does_not_appear_as_an_empty_page(): void
    {
        Http::preventStrayRequests();
        Http::fake(['api.vam.ac.uk/v2/objects/search*' => Http::response(['unexpected' => []])]);

        $this->expectException(\RuntimeException::class);
        (new MuseumApiImporter)->previewPage(['provider' => 'vna', 'query' => 'bronze'], 0, 10);
    }

    public function test_another_user_cannot_approve_a_museum_page(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'V&A', 'short_name' => 'museum-approval-test', 'n_answers_default' => 1]);
        Queue::fake();

        $this->actingAs($other)->postJson("/projects/{$project->short_name}/import/museum-api", ['token' => str_repeat('x', 40)])
            ->assertForbidden();

        Queue::assertNothingPushed();
    }

    public function test_owner_can_queue_a_science_museum_import_without_a_key(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Science', 'short_name' => 'science-museum-test', 'n_answers_default' => 1]);
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake([
            'collection.sciencemuseumgroup.org.uk/search/objects*' => Http::response(['data' => [['type' => 'objects', 'id' => 'co123']]]),
            'collection.sciencemuseumgroup.org.uk/objects/co123' => Http::response(['data' => [
                'id' => 'co123', 'type' => 'objects', 'attributes' => ['multimedia' => [[
                    'legal' => ['rights' => [['licence' => 'CC0']]],
                    '@processed' => ['large' => ['location' => 'https://media.example/steam.jpg']],
                ]]],
            ]]),
        ]);

        $preview = $this->actingAs($owner)->postJson("/projects/{$project->short_name}/import/museum-api/preview", [
            'provider' => 'science_museum', 'query' => 'steam', 'limit' => 3, 'api_key' => 'unused', 'page' => 0, 'new_search' => true,
        ])->assertOk()->json();
        Queue::assertNothingPushed();
        $this->postJson("/projects/{$project->short_name}/import/museum-api", ['token' => $preview['token']])->assertOk()->assertJsonPath('queued', 1);

        Queue::assertPushed(RunTaskImporter::class, fn (RunTaskImporter $job): bool => $job->projectId === $project->id
            && $job->config['provider'] === 'science_museum' && ! isset($job->config['api_key'])
            && $job->config['approved_records'] === $preview['records']);
    }

    public function test_science_museum_import_preserves_image_licence_and_attribution(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Science', 'short_name' => 'science-museum-import', 'n_answers_default' => 1]);
        Http::preventStrayRequests();
        Http::fake([
            'collection.sciencemuseumgroup.org.uk/search/objects*' => Http::response(['data' => [
                ['type' => 'objects', 'id' => 'co123'],
                ['type' => 'objects', 'id' => 'co124'],
                ['type' => 'objects', 'id' => 'co125'],
            ]]),
            'collection.sciencemuseumgroup.org.uk/objects/co123' => Http::response(['data' => [
                'id' => 'co123', 'type' => 'objects',
                'links' => ['self' => 'https://collection.sciencemuseumgroup.org.uk/objects/co123/steam-engine'],
                'attributes' => [
                    'summary' => ['title' => 'Steam engine'],
                    'creation' => ['date' => [['value' => '1890']]],
                    'multimedia' => [[
                        'author' => 'Photographer', 'credit' => ['value' => 'Science Museum Group'],
                        'legal' => ['rights' => [['licence' => 'CC BY-NC-SA', 'copyright' => 'Science Museum Group']]],
                        '@processed' => ['large' => ['location' => 'https://media.sciencemuseumgroup.org.uk/large/steam.jpg']],
                    ]],
                ],
            ]]),
            'collection.sciencemuseumgroup.org.uk/objects/co124' => Http::response(['data' => [
                'id' => 'co124', 'type' => 'objects', 'attributes' => ['multimedia' => [[
                    '@processed' => ['large' => ['location' => 'https://media.sciencemuseumgroup.org.uk/large/unknown.jpg']],
                ]]],
            ]]),
            'collection.sciencemuseumgroup.org.uk/objects/co125' => Http::response(['data' => [
                'id' => 'co125', 'type' => 'objects', 'attributes' => ['multimedia' => [[
                    'legal' => ['rights' => [['licence' => 'CC BY-NC-ND', 'copyright' => 'Someone']]],
                    '@processed' => ['large' => ['location' => 'https://media.sciencemuseumgroup.org.uk/large/nd.jpg']],
                ]]],
            ]]),
        ]);
        $job = new RunTaskImporter($project->id, MuseumApiImporter::class, ['provider' => 'science_museum', 'query' => 'steam', 'limit' => 3]);

        $job->handle(app(TaskPreEnricher::class));
        $job->handle(app(TaskPreEnricher::class));

        $this->assertSame(1, $project->tasks()->count());
        $task = $project->tasks()->firstOrFail();
        $this->assertSame('CC-BY-NC-SA-4.0', $task->license);
        $this->assertSame('https://collection.sciencemuseumgroup.org.uk/objects/co123/steam-engine', $task->source_uri);
        $this->assertSame('https://media.sciencemuseumgroup.org.uk/large/steam.jpg', $task->info['image_url']);
        $this->assertSame('Photographer', $task->info['image_creator']);
        $this->assertSame('Science Museum Group', $task->info['credit_line']);
        $this->assertSame('1890', $task->info['date']);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/search/objects')
            && $request['q'] === 'steam' && $request['images'] === 'true'
            && (int) $request['page']['size'] === 3);
    }

    public function test_science_museum_failure_is_not_treated_as_an_empty_import(): void
    {
        Http::preventStrayRequests();
        Http::fake(['collection.sciencemuseumgroup.org.uk/search/objects*' => Http::response([], 503)]);

        $this->expectException(RequestException::class);
        iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'science_museum', 'query' => 'steam']));
    }

    public function test_science_museum_finds_a_licensed_image_after_an_unlicensed_image(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'collection.sciencemuseumgroup.org.uk/search/objects*' => Http::response(['data' => [['type' => 'objects', 'id' => 'co123']]]),
            'collection.sciencemuseumgroup.org.uk/objects/co123' => Http::response(['data' => [
                'id' => 'co123', 'type' => 'objects', 'attributes' => [
                    'summary' => ['title' => 'Object'],
                    'multimedia' => [
                        ['@processed' => ['large' => ['location' => 'https://media.example/first.jpg']]],
                        [
                            'legal' => ['rights' => [['licence' => 'CC BY 3.0', 'copyright' => 'Museum']]],
                            '@processed' => ['medium' => ['location' => 'https://media.example/second.jpg']],
                        ],
                    ],
                ],
            ]]),
        ]);

        $records = iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'science_museum', 'query' => 'steam']));

        $this->assertCount(1, $records);
        $this->assertSame('CC-BY-3.0', $records[0]['license']);
        $this->assertSame('https://media.example/second.jpg', $records[0]['image_url']);
        $this->assertSame('https://collection.sciencemuseumgroup.org.uk/objects/co123', $records[0]['source_uri']);
        Http::assertSentCount(2);
    }

    public function test_science_museum_malformed_search_fails_the_import(): void
    {
        Http::preventStrayRequests();
        Http::fake(['collection.sciencemuseumgroup.org.uk/search/objects*' => Http::response(['data' => [['type' => 'objects', 'id' => '../unexpected']]])]);

        $this->expectException(\RuntimeException::class);
        iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'science_museum', 'query' => 'steam']));
    }

    public function test_owner_can_queue_a_met_import_without_an_api_key(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Met', 'short_name' => 'met-test', 'n_answers_default' => 1]);
        Queue::fake();
        Http::preventStrayRequests();
        Http::fake([
            'collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 1, 'objectIDs' => [1]]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/1' => Http::response([
                'objectID' => 1, 'isPublicDomain' => true, 'primaryImage' => 'https://images.metmuseum.org/art.jpg',
            ]),
        ]);

        $this->actingAs($other)->postJson("/projects/{$project->short_name}/import/museum-api/preview", [
            'provider' => 'met', 'query' => 'bronze', 'limit' => 3, 'page' => 0, 'new_search' => true,
        ])->assertForbidden();
        $preview = $this->actingAs($owner)->postJson("/projects/{$project->short_name}/import/museum-api/preview", [
            'provider' => 'met', 'query' => 'bronze', 'limit' => 3, 'api_key' => 'unused', 'page' => 0, 'new_search' => true,
        ])->assertOk()->json();
        $this->postJson("/projects/{$project->short_name}/import/museum-api", ['token' => $preview['token']])->assertOk();

        Queue::assertPushed(RunTaskImporter::class, fn (RunTaskImporter $job): bool => $job->projectId === $project->id
            && $job->importerClass === MuseumApiImporter::class && $job->config['provider'] === 'met'
            && ! isset($job->config['api_key']) && $job->queue === 'low');
    }

    public function test_met_import_creates_and_deduplicates_public_domain_image_tasks(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Met', 'short_name' => 'met-import', 'n_answers_default' => 2]);
        Http::preventStrayRequests();
        Http::fake([
            'collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 3, 'objectIDs' => [1, 2, 3]]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/1' => Http::response([
                'objectID' => 1, 'isPublicDomain' => true, 'primaryImage' => 'https://images.metmuseum.org/art.jpg',
                'objectURL' => 'https://www.metmuseum.org/art/collection/search/1',
                'title' => 'Bronze figure', 'objectDate' => '200 BCE', 'culture' => 'Greek', 'creditLine' => 'The Met',
            ]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/2' => Http::response([
                'objectID' => 2, 'isPublicDomain' => true, 'primaryImage' => '',
            ]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/3' => Http::response([
                'objectID' => 3, 'isPublicDomain' => false, 'primaryImage' => 'https://images.metmuseum.org/restricted.jpg',
            ]),
        ]);
        $job = new RunTaskImporter($project->id, MuseumApiImporter::class, ['provider' => 'met', 'query' => 'bronze', 'limit' => 3, 'question' => 'Describe it']);

        $job->handle(app(TaskPreEnricher::class));
        $job->handle(app(TaskPreEnricher::class));

        $this->assertSame(1, $project->tasks()->count());
        $task = $project->tasks()->firstOrFail();
        $this->assertSame('https://www.metmuseum.org/art/collection/search/1', $task->source_uri);
        $this->assertSame('CC0-1.0', $task->license);
        $this->assertSame('Bronze figure', $task->info['title']);
        $this->assertSame('https://images.metmuseum.org/art.jpg', $task->info['image_url']);
        $this->assertSame('200 BCE', $task->info['date']);
        $this->assertSame('Greek', $task->info['culture']);
        $this->assertSame('The Met', $task->info['credit_line']);
        $this->assertSame('Describe it', $task->info['question']);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/v1.1/search')
            && $request['q'] === 'bronze' && $request['hasImages'] === 'true' && (int) $request['limit'] === 3);
    }

    public function test_met_search_with_no_results_does_not_fetch_objects(): void
    {
        Http::preventStrayRequests();
        Http::fake(['collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 0, 'objectIDs' => null])]);

        $records = iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'met', 'query' => 'nothing']));

        $this->assertSame([], $records);
        Http::assertSentCount(1);
    }

    public function test_met_object_failure_fails_the_import(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 1, 'objectIDs' => [1]]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/1' => Http::response([], 503),
        ]);

        $this->expectException(RequestException::class);
        iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'met', 'query' => 'bronze']));
    }

    public function test_met_import_fetches_more_than_one_object_batch(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 12, 'objectIDs' => range(1, 12)]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/*' => function (Request $request) {
                $id = (int) basename($request->url());

                return Http::response([
                    'objectID' => $id,
                    'isPublicDomain' => $id === 12,
                    'primaryImage' => 'https://images.metmuseum.org/art.jpg',
                    'title' => 'Final artwork',
                ]);
            },
        ]);

        $records = iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'met', 'query' => 'bronze', 'limit' => 12]));

        $this->assertCount(1, $records);
        $this->assertSame('https://www.metmuseum.org/art/collection/search/12', $records[0]['source_uri']);
        Http::assertSentCount(13);
    }

    public function test_met_malformed_object_response_fails_the_import(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 1, 'objectIDs' => [1]]),
            'collectionapi.metmuseum.org/public/collection/v1/objects/1' => Http::response(['objectID' => 2, 'isPublicDomain' => true]),
        ]);

        $this->expectException(\RuntimeException::class);
        iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'met', 'query' => 'bronze']));
    }

    public function test_met_malformed_search_response_fails_the_import(): void
    {
        Http::preventStrayRequests();
        Http::fake(['collectionapi.metmuseum.org/public/collection/v1.1/search*' => Http::response(['total' => 2])]);

        $this->expectException(\RuntimeException::class);
        iterator_to_array((new MuseumApiImporter)->extract(['provider' => 'met', 'query' => 'bronze']));
    }
}
