<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExternalLookupTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_geonames_lookup_handles_short_queries_and_missing_username(): void
    {
        $this->getJson('/api/v1/lookups/geonames?q=a')
            ->assertOk()
            ->assertExactJson(['results' => []]);

        config(['citsci.geonames_username' => 'demo']);

        $this->getJson('/api/v1/lookups/geonames?q=London')
            ->assertOk()
            ->assertJsonPath('error_code', 'missing_username')
            ->assertJsonPath('results', []);
    }

    public function test_geonames_lookup_proxies_normalizes_and_caches_results(): void
    {
        config(['citsci.geonames_username' => 'test_researcher']);

        Http::fake([
            'https://secure.geonames.org/searchJSON*' => Http::response([
                'geonames' => [
                    [
                        'geonameId' => 2643743,
                        'name' => 'London',
                        'adminName1' => 'England',
                        'countryName' => 'United Kingdom',
                        'countryCode' => 'GB',
                        'lat' => '51.50853',
                        'lng' => '-0.12574',
                        'fclName' => 'city, village,...',
                    ],
                ],
            ], 200),
        ]);

        $this->getJson('/api/v1/lookups/geonames?q=London&country=gb')
            ->assertOk()
            ->assertJsonPath('results.0.geonameId', 2643743)
            ->assertJsonPath('results.0.name', 'London')
            ->assertJsonPath('results.0.uri', 'https://www.geonames.org/2643743');

        // Repeat call hits cache without another outbound HTTP request
        $this->getJson('/api/v1/lookups/geonames?q=London&country=gb')
            ->assertOk()
            ->assertJsonPath('results.0.geonameId', 2643743);

        Http::assertSentCount(1);
    }

    public function test_nhle_lookup_queries_arcgis_maps_grades_and_caches(): void
    {
        Http::fake([
            '*FeatureServer/0/query*' => Http::response([
                'features' => [
                    [
                        'attributes' => [
                            'ListEntry' => '1000001',
                            'Name' => 'Stonehenge Test Monument',
                            'Grade' => 'II*',
                            'NGR' => 'SU122422',
                        ],
                    ],
                ],
            ], 200),
            '*FeatureServer/6/query*' => Http::response([
                'features' => [
                    [
                        'attributes' => [
                            'ListEntry' => '1000001', // Duplicate should be deduplicated
                            'Name' => 'Stonehenge Test Monument',
                            'Grade' => '',
                            'NGR' => 'SU122422',
                        ],
                    ],
                    [
                        'attributes' => [
                            'ListEntry' => '1010140',
                            'Name' => 'Stonehenge',
                            'Grade' => '',
                            'NGR' => 'SU122422',
                        ],
                    ],
                ],
            ], 200),
            '*FeatureServer/7/query*' => Http::response(['features' => []], 200),
        ]);

        $res = $this->getJson('/api/v1/lookups/nhle?q=Stonehenge')
            ->assertOk()
            ->assertJsonPath('source', 'arcgis')
            ->assertJsonCount(2, 'results');

        $this->assertSame('Grade II*', $res->json('results.0.listingStatus'));
        $this->assertSame('Scheduled Monument', $res->json('results.1.listingStatus'));

        // Repeat call is served from cache
        $this->getJson('/api/v1/lookups/nhle?q=Stonehenge')
            ->assertOk()
            ->assertJsonCount(2, 'results');

        Http::assertSentCount(3);
    }

    public function test_place_lookup_caches_requests_and_limits_uncached_requests(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://nominatim.openstreetmap.org/search*' => Http::response([
            ['display_name' => 'Avebury, England', 'boundingbox' => ['51.4', '51.5', '-1.9', '-1.8']],
        ])]);

        $this->getJson('/api/v1/lookups/places?q=Avebury&polygon=1')->assertOk()->assertJsonPath('0.display_name', 'Avebury, England');
        $this->getJson('/api/v1/lookups/places?q=Avebury&polygon=1')->assertOk();
        $this->getJson('/api/v1/lookups/places?q=London')->assertTooManyRequests()->assertHeader('Retry-After', '2');

        Http::assertSentCount(1);
        Http::assertSent(fn ($request): bool => $request['polygon_geojson'] === 1 && str_contains($request->header('User-Agent')[0], 'MicroPasts'));
    }

    public function test_place_lookup_reports_upstream_errors(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://nominatim.openstreetmap.org/search*' => Http::response('Unavailable', 503)]);

        $this->getJson('/api/v1/lookups/places?q=London')
            ->assertStatus(502)
            ->assertJsonPath('error', 'Place search is unavailable. Please try again later.');

        Http::assertSentCount(1);
    }
}
