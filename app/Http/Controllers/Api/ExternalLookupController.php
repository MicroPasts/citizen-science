<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ExternalLookupController extends Controller
{
    private const HE_NHLE_FEATURE_SERVER = 'https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/ArcGIS/rest/services/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer';

    public function places(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:255'],
            'polygon' => ['nullable', 'boolean'],
        ]);
        $query = trim($validated['q']);
        $polygon = (bool) ($validated['polygon'] ?? false);
        $url = rtrim((string) config('services.nominatim.url'), '/');
        $key = 'lookup:places:'.hash('sha256', json_encode([$url, $query, $polygon]));
        if (($cached = Cache::get($key)) !== null) {
            return response()->json($cached);
        }
        if (! Cache::add('lookup:places:rate-limit', true, 2)) {
            return response()->json(['error' => 'Place search is busy. Please wait a moment and try again.'], 429, ['Retry-After' => '2']);
        }

        try {
            $results = Http::connectTimeout(3)->timeout(15)
                ->withUserAgent('MicroPasts ('.config('app.url').')')
                ->acceptJson()->get($url.'/search', [
                    'q' => $query,
                    'format' => 'jsonv2',
                    'limit' => 5,
                    'polygon_geojson' => $polygon ? 1 : 0,
                ])->throw()->json();
            if (! is_array($results) || ! array_is_list($results)) {
                throw new \RuntimeException('Invalid place search response.');
            }
        } catch (ConnectionException|RequestException|\RuntimeException $exception) {
            Log::warning('Place search failed', ['error' => $exception->getMessage()]);

            return response()->json(['error' => 'Place search is unavailable. Please try again later.'], 502);
        }

        Cache::put($key, $results, now()->addDay());

        return response()->json($results);
    }

    /**
     * Proxy search to the GeoNames searchJSON API so GEONAMES_USERNAME stays server-side.
     */
    public function geonames(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return response()->json(['results' => []]);
        }

        $country = strtoupper(trim((string) $request->query('country', '')));
        $featureClass = strtoupper(trim((string) $request->query('featureClass', '')));
        $maxRows = min(20, max(1, (int) $request->query('maxRows', 10)));
        $username = trim((string) config('citsci.geonames_username', ''));

        if ($username === '' || strtolower($username) === 'demo') {
            return response()->json([
                'results' => [],
                'error_code' => 'missing_username',
                'error' => 'GeoNames lookup requires a free GeoNames username. Set GEONAMES_USERNAME in .env (register at https://www.geonames.org/login and enable free webservices).',
            ]);
        }

        $cacheKey = 'lookup:geonames:v2:'.md5(json_encode([$q, $country, $featureClass, $maxRows, $username]));

        if ($cached = Cache::get($cacheKey)) {
            return response()->json($cached);
        }

        $params = [
            'q' => $q,
            'maxRows' => $maxRows,
            'username' => $username,
            'style' => 'MEDIUM',
        ];
        if ($country !== '' && preg_match('/^[A-Z]{2}$/', $country)) {
            $params['country'] = $country;
        }
        if ($featureClass !== '' && preg_match('/^[A-Z]$/', $featureClass)) {
            $params['featureClass'] = $featureClass;
        }

        try {
            $response = Http::timeout(8)
                ->acceptJson()
                ->get('https://secure.geonames.org/searchJSON', $params);

            if (! $response->ok()) {
                return response()->json(['results' => [], 'error' => 'GeoNames API returned HTTP '.$response->status()]);
            }

            $json = $response->json();
            if (isset($json['status']['message'])) {
                return response()->json(['results' => [], 'error' => (string) $json['status']['message']]);
            }

            $rows = is_array($json['geonames'] ?? null) ? $json['geonames'] : [];
            $results = array_map(static fn (array $item) => [
                'geonameId' => (int) ($item['geonameId'] ?? 0),
                'name' => (string) ($item['name'] ?? ''),
                'adminName1' => (string) ($item['adminName1'] ?? ''),
                'countryName' => (string) ($item['countryName'] ?? ''),
                'countryCode' => (string) ($item['countryCode'] ?? ''),
                'lat' => (string) ($item['lat'] ?? ''),
                'lng' => (string) ($item['lng'] ?? ''),
                'fclName' => (string) ($item['fclName'] ?? ''),
                'uri' => 'https://www.geonames.org/'.((int) ($item['geonameId'] ?? 0)),
            ], $rows);

            $payload = ['results' => $results];
            Cache::put($cacheKey, $payload, now()->addMinutes(15));

            return response()->json($payload);
        } catch (\Throwable $e) {
            Log::warning('GeoNames lookup failed', ['query' => $q, 'error' => $e->getMessage()]);

            return response()->json(['results' => [], 'error' => 'Could not reach GeoNames API.']);
        }
    }

    /**
     * Search Historic England National Heritage List for England (NHLE)
     * by List Entry Number or asset name, using local static GeoJSON shards
     * (public/data/nhle) when deployed, or falling back to Historic England's
     * public ArcGIS FeatureServer.
     */
    public function nhle(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return response()->json(['results' => []]);
        }

        $limit = min(20, max(1, (int) $request->query('limit', 10)));
        $cacheKey = 'lookup:nhle:v2:'.md5(json_encode([$q, $limit]));

        if ($cached = Cache::get($cacheKey)) {
            return response()->json($cached);
        }

        // 1. Fast local lookup by List Entry Number if static shards exist under public/data/nhle
        if (preg_match('/^\d{5,8}$/', $q)) {
            $local = $this->lookupLocalNhleShard($q);
            if ($local !== null) {
                $payload = ['source' => 'local-shard', 'results' => [$local]];
                Cache::put($cacheKey, $payload, now()->addMinutes(15));

                return response()->json($payload);
            }
        }

        // 2. Query Historic England ArcGIS FeatureServer (f=json, returnGeometry=false — fast & reliable)
        if (preg_match('/^\d{3,8}$/', $q)) {
            $where = "ListEntry = {$q}";
        } elseif (preg_match('/^([A-Za-z]{2})\s*(\d{2,10})$/', $q, $m)) {
            $compact = strtoupper($m[1]).$m[2];
            $spaced = strtoupper($m[1]).' '.$m[2];
            $where = "UPPER(NGR) LIKE '%{$compact}%' OR UPPER(NGR) LIKE '%{$spaced}%'";
        } else {
            $tokens = array_slice(
                array_values(array_filter(preg_split('/\s+/', strtoupper($q)) ?: [])),
                0,
                4
            );
            $clauses = array_map(
                static fn (string $tok) => "UPPER(Name) LIKE '%".str_replace("'", "''", $tok)."%'",
                $tokens
            );
            $where = $clauses !== []
                ? implode(' AND ', $clauses)
                : "UPPER(Name) LIKE '%".str_replace("'", "''", strtoupper($q))."%'";
        }

        $layers = [
            ['id' => 0, 'category' => 'Listed Buildings'],
            ['id' => 6, 'category' => 'Scheduled Monuments'],
            ['id' => 7, 'category' => 'Registered Parks & Gardens'],
        ];

        $results = [];
        $seen = [];
        $anySucceeded = false;
        $lastError = null;

        foreach ($layers as $layer) {
            if (count($results) >= $limit) {
                break;
            }
            try {
                $response = Http::timeout(15)
                    ->retry(2, 250, throw: false)
                    ->acceptJson()
                    ->get(self::HE_NHLE_FEATURE_SERVER."/{$layer['id']}/query", [
                        'where' => $where,
                        'outFields' => '*',
                        'returnGeometry' => 'false',
                        'resultRecordCount' => $limit,
                        'f' => 'json',
                    ]);

                if (! $response->ok()) {
                    $lastError = 'Historic England API returned HTTP '.$response->status();

                    continue;
                }

                $json = $response->json();
                if (isset($json['error']['message'])) {
                    $lastError = (string) $json['error']['message'];

                    continue;
                }

                $anySucceeded = true;
                $features = is_array($json['features'] ?? null) ? $json['features'] : [];

                foreach ($features as $feature) {
                    $attrs = $feature['attributes'] ?? [];
                    $listEntry = (string) ($attrs['ListEntry'] ?? $attrs['LISTENTRY'] ?? '');
                    $name = (string) ($attrs['Name'] ?? $attrs['NAME'] ?? '');
                    if ($listEntry === '' || $name === '' || isset($seen[$listEntry])) {
                        continue;
                    }
                    $seen[$listEntry] = true;
                    $grade = (string) ($attrs['Grade'] ?? $attrs['GRADE'] ?? '');
                    $ngr = (string) ($attrs['NGR'] ?? $attrs['ngr'] ?? '');

                    $results[] = [
                        'listEntry' => $listEntry,
                        'name' => $name,
                        'grade' => $grade,
                        'listingStatus' => $layer['category'] === 'Scheduled Monuments'
                            ? 'Scheduled Monument'
                            : $this->mapNhleGrade($grade),
                        'ngr' => $ngr,
                        'lat' => '',
                        'lng' => '',
                        'hyperlink' => 'https://historicengland.org.uk/listing/the-list/list-entry/'.rawurlencode($listEntry),
                    ];

                    if (count($results) >= $limit) {
                        break;
                    }
                }
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
                Log::warning('Historic England NHLE lookup failed', [
                    'layer' => $layer['id'],
                    'query' => $q,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        if (! $anySucceeded) {
            return response()->json([
                'source' => 'arcgis',
                'results' => [],
                'error' => 'Could not reach Historic England NHLE API'.($lastError ? " ({$lastError})" : '.'),
            ]);
        }

        $payload = ['source' => 'arcgis', 'results' => $results];
        Cache::put($cacheKey, $payload, now()->addMinutes(15));

        return response()->json($payload);
    }

    /**
     * @return array<string, string>|null
     */
    private function lookupLocalNhleShard(string $listEntry): ?array
    {
        $prefix = substr($listEntry, 0, 4);
        $path = public_path("data/nhle/by-id/{$prefix}.geojson");
        if (! is_file($path)) {
            return null;
        }

        $collection = json_decode((string) file_get_contents($path), true);
        if (! is_array($collection['features'] ?? null)) {
            return null;
        }

        foreach ($collection['features'] as $feature) {
            $props = $feature['properties'] ?? [];
            if ((string) ($props['listEntry'] ?? '') === $listEntry) {
                $coords = $feature['geometry']['coordinates'] ?? [null, null];
                $grade = (string) ($props['grade'] ?? '');

                return [
                    'listEntry' => $listEntry,
                    'name' => (string) ($props['name'] ?? ''),
                    'grade' => $grade,
                    'listingStatus' => $this->mapNhleGrade($grade),
                    'ngr' => (string) ($props['ngr'] ?? ''),
                    'lat' => isset($coords[1]) ? (string) $coords[1] : '',
                    'lng' => isset($coords[0]) ? (string) $coords[0] : '',
                    'hyperlink' => 'https://historicengland.org.uk/listing/the-list/list-entry/'.rawurlencode($listEntry),
                ];
            }
        }

        return null;
    }

    private function mapNhleGrade(string $grade): string
    {
        $normalized = strtoupper(trim($grade));

        return match (true) {
            $normalized === 'I', $normalized === 'GRADE I' => 'Grade I',
            $normalized === 'II*', $normalized === 'GRADE II*' => 'Grade II*',
            $normalized === 'II', $normalized === 'GRADE II' => 'Grade II',
            str_contains($normalized, 'SCHEDULED') => 'Scheduled Monument',
            default => $grade !== '' ? $grade : 'Listed',
        };
    }
}
