<?php

namespace App\Importers;

use App\Services\PublicHttpClient;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\RateLimiter;
use RuntimeException;
use Throwable;

/**
 * Built-in Museum API connector for:
 * - vna (Victoria & Albert Museum)
 * - aic (Art Institute of Chicago)
 * - cleveland (Cleveland Museum of Art)
 * - met (The Metropolitan Museum of Art)
 * - science_museum (Science Museum Group)
 * - rijksmuseum (Rijksmuseum)
 * - smithsonian (Smithsonian Open Access)
 * - europeana (Europeana)
 *
 * Extracts metadata, persistent URIs, license flags, and CDN/IIIF image URLs
 * without proxying image tiles through Laravel.
 */
class MuseumApiImporter implements TaskImporter
{
    private PublicHttpClient $http;

    public function __construct(?PublicHttpClient $http = null)
    {
        $this->http = $http ?? app(PublicHttpClient::class);
    }

    public static function recordKey(array $record): string
    {
        return is_string($record['source_uri'] ?? null) && $record['source_uri'] !== ''
            ? $record['source_uri']
            : hash('sha256', json_encode($record, JSON_THROW_ON_ERROR));
    }

    public function extract(array $config): iterable
    {
        if (isset($config['approved_records'])) {
            return $config['approved_records'];
        }

        return $this->fetchPage($config, 0, $count, $metadata);
    }

    /**
     * @return array{records: list<array<string, mixed>>, has_more: bool, total: ?int, total_is_exact: ?bool}
     */
    public function previewPage(array $config, int $page, int $size): array
    {
        $config['limit'] = $size;
        $count = 0;
        $metadata = ['total' => null, 'total_is_exact' => null];
        $records = iterator_to_array($this->fetchPage($config, $page, $count, $metadata), false);

        return [
            'records' => $records,
            'has_more' => $count === $size && ($metadata['total'] === null
                || $metadata['total_is_exact'] !== true || ($page + 1) * $size < $metadata['total']),
            ...$metadata,
        ];
    }

    private function fetchPage(array $config, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $provider = (string) ($config['provider'] ?? 'vna');
        $query = trim((string) ($config['query'] ?? ''));
        $limit = min(max((int) ($config['limit'] ?? 25), 1), 100);
        $apiKey = trim((string) ($config['api_key'] ?? ''));
        $question = $config['question'] ?? null;

        if ($query === '') {
            return [];
        }

        $records = match ($provider) {
            'vna' => $this->fetchVna($query, $limit, $question, $page, $count, $metadata),
            'aic' => $this->fetchAic($query, $limit, $question, $page, $count, $metadata),
            'cleveland' => $this->fetchCleveland($query, $limit, $question, $page, $count, $metadata),
            'met' => $this->fetchMet($query, $limit, $question, $page, $count, $metadata),
            'science_museum' => $this->fetchScienceMuseum($query, $limit, $question, $page, $count, $metadata),
            'rijksmuseum' => $this->fetchRijksmuseum($query, $limit, $apiKey, $question, $page, $count, $metadata),
            'smithsonian' => $this->fetchSmithsonian($query, $limit, $apiKey, $question, $page, $count, $metadata),
            'europeana' => $this->fetchEuropeana($query, $limit, $apiKey, $question, $page, $count, $metadata),
            'custom' => $this->fetchCustom($config, $limit, $question, $page, $count, $metadata),
            default => [],
        };

        $records = in_array($provider, ['rijksmuseum', 'smithsonian', 'europeana'], true)
            ? $this->protectCredentialedRequest($records)
            : $records;

        $fieldMap = $config['field_map'] ?? null;

        return is_array($fieldMap) && $fieldMap !== []
            ? $this->mapFields($records, $fieldMap, $question)
            : $records;
    }

    private function fetchCustom(array $config, int $limit, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $template = (string) ($config['custom_api_url'] ?? '');
        if ($template === '') {
            throw new RuntimeException('A custom museum API URL is required.');
        }
        $url = strtr($template, [
            '{query}' => rawurlencode((string) ($config['query'] ?? '')),
            '{page}' => (string) $page,
            '{limit}' => (string) $limit,
        ]);
        $authHeader = trim((string) ($config['auth_header'] ?? ''));
        $payload = $this->http->request('GET', $url, headers: $authHeader !== '' ? ['Authorization' => $authHeader] : [])->json();
        if (! is_array($payload)) {
            throw new RuntimeException('Custom museum API returned an invalid response.');
        }
        $itemsPath = trim((string) ($config['items_path'] ?? ''));
        $items = $itemsPath !== '' ? Arr::get($payload, $itemsPath, []) : $payload;
        if (! is_array($items)) {
            throw new RuntimeException('Custom museum API items path did not contain an array.');
        }
        if (! array_is_list($items)) {
            $items = [$items];
        }
        $count = count($items);
        $totalPath = trim((string) ($config['total_path'] ?? ''));
        $total = $totalPath !== '' ? Arr::get($payload, $totalPath) : null;
        $this->setTotal($metadata, is_numeric($total) ? (int) $total : null);

        foreach (array_slice($items, 0, $limit) as $item) {
            if (is_array($item)) {
                yield $item;
            }
        }
    }

    /** @param array<string, string> $fieldMap */
    private function mapFields(iterable $records, array $fieldMap, ?string $question): iterable
    {
        foreach ($records as $record) {
            $mapped = [];
            foreach ($fieldMap as $target => $source) {
                $value = Arr::get($record, $source);
                if ($value !== null) {
                    Arr::set($mapped, $target, $value);
                }
            }
            if ($question && ! isset($mapped['question'])) {
                $mapped['question'] = $question;
            }
            if ($mapped !== []) {
                yield $mapped;
            }
        }
    }

    private function protectCredentialedRequest(iterable $records): iterable
    {
        try {
            yield from $records;
        } catch (RequestException $exception) {
            throw new RuntimeException("Museum API request failed (HTTP {$exception->response->status()}).");
        } catch (ConnectionException) {
            throw new RuntimeException('Museum API connection failed.');
        }
    }

    private function fetchVna(string $query, int $limit, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $res = Http::timeout(25)->acceptJson()->get('https://api.vam.ac.uk/v2/objects/search', [
            'q' => $query,
            'images_exist' => 1,
            'page_size' => $limit,
            'page' => $page + 1,
        ])->throw()->json();

        $this->setTotal($metadata, $res['info']['record_count'] ?? null, $res['info']['record_count_exact'] ?? null);
        $records = $this->pageRecords($res['records'] ?? null, 'V&A');
        $count = count($records);
        foreach ($records as $rec) {
            $imgId = $rec['_primaryImageId'] ?? null;
            if (! $imgId) {
                continue;
            }
            $iiifService = "https://framemark.vam.ac.uk/collections/{$imgId}";
            $sysNum = $rec['systemNumber'] ?? null;

            yield array_filter([
                'question' => $question,
                'provider' => 'vna',
                'title' => $rec['_primaryTitle'] ?? $rec['objectType'] ?? 'V&A Object',
                'source_uri' => $sysNum ? "https://collections.vam.ac.uk/item/{$sysNum}" : null,
                'license' => 'CC-BY-4.0',
                'image_url' => "{$iiifService}/full/!1000,1000/0/default.jpg",
                'iiif_service' => $iiifService,
                'iiif_info_json' => "{$iiifService}/info.json",
                'date' => $rec['_primaryDate'] ?? null,
                'place' => $rec['_primaryPlace'] ?? null,
            ], fn ($v) => $v !== null);
        }
    }

    private function fetchAic(string $query, int $limit, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $res = Http::timeout(25)->acceptJson()->get('https://api.artic.edu/api/v1/artworks/search', [
            'q' => $query,
            'limit' => $limit,
            'page' => $page + 1,
            'fields' => 'id,title,image_id,is_public_domain,date_display,place_of_origin',
        ])->throw()->json();

        $this->setTotal($metadata, $res['pagination']['total'] ?? null);
        $iiifBase = rtrim((string) ($res['config']['iiif_url'] ?? 'https://www.artic.edu/iiif/2'), '/');

        $records = $this->pageRecords($res['data'] ?? null, 'Art Institute of Chicago');
        $count = count($records);
        foreach ($records as $item) {
            $imageId = $item['image_id'] ?? null;
            if (! $imageId) {
                continue;
            }
            $iiifService = "{$iiifBase}/{$imageId}";

            yield array_filter([
                'question' => $question,
                'provider' => 'aic',
                'title' => $item['title'] ?? 'Art Institute of Chicago Artwork',
                'source_uri' => isset($item['id']) ? "https://www.artic.edu/artworks/{$item['id']}" : null,
                'license' => ! empty($item['is_public_domain']) ? 'CC0-1.0' : 'InC',
                'image_url' => "{$iiifService}/full/843,/0/default.jpg",
                'iiif_service' => $iiifService,
                'iiif_info_json' => "{$iiifService}/info.json",
                'date' => $item['date_display'] ?? null,
                'place' => $item['place_of_origin'] ?? null,
            ], fn ($v) => $v !== null);
        }
    }

    private function fetchCleveland(string $query, int $limit, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $res = Http::timeout(25)->acceptJson()->get('https://openaccess-api.clevelandart.org/api/artworks/', [
            'q' => $query,
            'has_image' => 1,
            'limit' => $limit,
            'skip' => $page * $limit,
        ])->throw()->json();

        $this->setTotal($metadata, $res['info']['total'] ?? null);
        $records = $this->pageRecords($res['data'] ?? null, 'Cleveland Museum of Art');
        $count = count($records);
        foreach ($records as $item) {
            $imageUrl = $item['images']['web']['url'] ?? null;
            if (! $imageUrl) {
                continue;
            }

            yield array_filter([
                'question' => $question,
                'provider' => 'cleveland',
                'title' => $item['title'] ?? 'Cleveland Museum Artwork',
                'source_uri' => $item['url'] ?? null,
                'license' => ! empty($item['share_license_status']) && $item['share_license_status'] === 'CC0'
                    ? 'CC0-1.0'
                    : 'CC-BY-4.0',
                'image_url' => $imageUrl,
                'date' => $item['creation_date'] ?? null,
                'culture' => $item['culture'][0] ?? null,
            ], fn ($v) => $v !== null);
        }
    }

    private function fetchMet(string $query, int $limit, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $this->reserveMetRequests(1);
        $search = Http::connectTimeout(3)->timeout(10)->acceptJson()
            ->get('https://collectionapi.metmuseum.org/public/collection/v1.1/search', [
                'q' => $query,
                'hasImages' => 'true',
                'offset' => $page * $limit,
                'limit' => $limit,
            ])->throw()->json();

        if (! is_array($search) || ! is_int($search['total'] ?? null) || $search['total'] < 0) {
            throw new RuntimeException('The Met returned an invalid search response.');
        }
        $this->setTotal($metadata, $search['total']);
        if ($search['total'] <= $page * $limit && ($search['objectIDs'] ?? null) === null) {
            $count = 0;

            return;
        }
        $ids = $search['objectIDs'] ?? null;
        if (! is_array($ids) || ! array_is_list($ids) || ($search['total'] > $page * $limit && $ids === [])
            || count($ids) > $limit || array_filter($ids, fn ($id): bool => ! is_int($id) || $id < 1)) {
            throw new RuntimeException('The Met returned an invalid object ID list.');
        }

        $count = count($ids);
        foreach (array_chunk($ids, 10) as $chunk) {
            $this->reserveMetRequests(count($chunk));
            $responses = Http::pool(function (Pool $pool) use ($chunk): void {
                foreach ($chunk as $id) {
                    $pool->as((string) $id)->connectTimeout(3)->timeout(7)->acceptJson()
                        ->get("https://collectionapi.metmuseum.org/public/collection/v1/objects/{$id}");
                }
            });

            foreach ($responses as $id => $response) {
                if ($response instanceof Throwable) {
                    throw $response;
                }
                $item = $response->throw()->json();
                if (! is_array($item) || ($item['objectID'] ?? null) !== $id || ! is_bool($item['isPublicDomain'] ?? null)) {
                    throw new RuntimeException("The Met returned an invalid object response for {$id}.");
                }
                if (! $item['isPublicDomain']) {
                    continue;
                }
                if (! is_string($item['primaryImage'] ?? null)) {
                    throw new RuntimeException("The Met returned an invalid image for object {$id}.");
                }
                if ($item['primaryImage'] === '') {
                    continue;
                }

                yield array_filter([
                    'question' => $question,
                    'provider' => 'met',
                    'title' => ($item['title'] ?? null) ?: 'Metropolitan Museum of Art Object',
                    'source_uri' => ($item['objectURL'] ?? null) ?: "https://www.metmuseum.org/art/collection/search/{$id}",
                    'license' => 'CC0-1.0',
                    'image_url' => $item['primaryImage'],
                    'date' => $item['objectDate'] ?? null,
                    'culture' => $item['culture'] ?? null,
                    'credit_line' => $item['creditLine'] ?? null,
                ], fn ($value): bool => $value !== null && $value !== '');
            }
        }
    }

    private function reserveMetRequests(int $count): void
    {
        $deadline = microtime(true) + 5;
        do {
            $reserved = Cache::lock('met-api:rate-lock', 5)->block(5, function () use ($count): bool {
                // Two adjacent one-second windows remain below the Met's 80 requests/second limit.
                if (RateLimiter::remaining('met-api:requests', 30) < $count) {
                    return false;
                }
                RateLimiter::increment('met-api:requests', 1, $count);

                return true;
            });
            if ($reserved) {
                return;
            }
            usleep(100000);
        } while (microtime(true) < $deadline);

        throw new RuntimeException('The Met API request rate limit is busy; retry the import.');
    }

    private function fetchScienceMuseum(string $query, int $limit, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $base = 'https://collection.sciencemuseumgroup.org.uk';
        $search = Http::connectTimeout(3)->timeout(15)->acceptJson()->withUserAgent('MicroPasts/1.0')
            ->get("{$base}/search/objects", [
                'q' => $query,
                'images' => 'true',
                'page' => ['number' => $page, 'size' => $limit],
            ])->throw()->json();
        if (! is_array($search) || ! is_array($search['data'] ?? null) || ! array_is_list($search['data']) || count($search['data']) > $limit) {
            throw new RuntimeException('Science Museum Group returned an invalid search response.');
        }

        $this->setTotal($metadata, $search['meta']['count']['type']['objects'] ?? null);
        $count = count($search['data']);
        $ids = [];
        foreach ($search['data'] as $result) {
            $id = $result['id'] ?? null;
            if (($result['type'] ?? null) !== 'objects' || ! is_string($id) || ! preg_match('/^co\d+$/', $id)) {
                throw new RuntimeException('Science Museum Group returned an invalid object identifier.');
            }
            $ids[$id] = $id;
        }

        foreach (array_chunk($ids, 10) as $chunk) {
            $responses = Http::pool(function (Pool $pool) use ($chunk, $base): void {
                foreach ($chunk as $id) {
                    $pool->as($id)->connectTimeout(3)->timeout(7)->acceptJson()->withUserAgent('MicroPasts/1.0')
                        ->get("{$base}/objects/{$id}");
                }
            });
            foreach ($responses as $id => $response) {
                if ($response instanceof Throwable) {
                    throw $response;
                }
                $item = $response->throw()->json('data');
                if (! is_array($item) || ($item['id'] ?? null) !== $id || ($item['type'] ?? null) !== 'objects'
                    || ! is_array($item['attributes'] ?? null)) {
                    throw new RuntimeException("Science Museum Group returned an invalid object response for {$id}.");
                }
                $attributes = $item['attributes'];
                $images = $attributes['multimedia'] ?? [];
                if (! is_array($images)) {
                    throw new RuntimeException("Science Museum Group returned invalid images for {$id}.");
                }
                foreach ($images as $image) {
                    $rights = $image['legal']['rights'][0] ?? [];
                    $licence = $this->scienceMuseumLicence($rights['licence'] ?? null);
                    $url = $image['@processed']['large']['location']
                        ?? $image['@processed']['medium']['location']
                        ?? null;
                    $credit = is_string($image['credit']['value'] ?? null) ? trim($image['credit']['value']) : '';
                    $copyright = is_string($rights['copyright'] ?? null) ? trim($rights['copyright']) : '';
                    if (! $licence || ! is_string($url) || ! str_starts_with($url, 'https://') || ! filter_var($url, FILTER_VALIDATE_URL)
                        || ($credit === '' && $copyright === '' && $licence['id'] !== 'CC0-1.0')) {
                        continue;
                    }
                    $source = $item['links']['self'] ?? '';
                    if (! is_string($source) || ! preg_match('~^https://collection\.sciencemuseumgroup\.org\.uk/objects/'.preg_quote($id, '~').'(?:/[^?#]*)?$~', $source)) {
                        $source = "{$base}/objects/{$id}";
                    }

                    yield array_filter([
                        'question' => $question,
                        'provider' => 'science_museum',
                        'title' => $attributes['summary']['title'] ?? 'Science Museum Group object',
                        'source_uri' => $source,
                        'license' => $licence['id'],
                        'license_url' => $licence['url'],
                        'image_url' => $url,
                        'date' => $attributes['creation']['date'][0]['value'] ?? null,
                        'image_creator' => is_string($image['author'] ?? null) ? $image['author'] : ($image['author']['value'] ?? null),
                        'image_copyright' => $copyright,
                        'credit_line' => $credit,
                    ], fn ($value): bool => $value !== null && $value !== '');
                    break;
                }
            }
        }
    }

    /** @return array{id: string, url: string}|null */
    private function scienceMuseumLicence(mixed $value): ?array
    {
        if (! is_string($value)) {
            return null;
        }
        $value = strtoupper(trim($value));
        if (in_array($value, ['CC0', 'CC0 1.0', 'CC0-1.0'], true)) {
            return ['id' => 'CC0-1.0', 'url' => 'https://creativecommons.org/publicdomain/zero/1.0/'];
        }
        if (! preg_match('/^CC[\s-]+BY(?:[\s-]+(NC))?(?:[\s-]+(SA))?(?:[\s-]+(3\.0|4\.0))?$/', $value, $matches)) {
            return null;
        }
        $terms = 'by'.(! empty($matches[1]) ? '-nc' : '').(! empty($matches[2]) ? '-sa' : '');
        $version = $matches[3] ?? '4.0';

        return ['id' => 'CC-'.strtoupper($terms)."-{$version}", 'url' => "https://creativecommons.org/licenses/{$terms}/{$version}/"];
    }

    private function fetchRijksmuseum(string $query, int $limit, string $apiKey, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $key = $apiKey ?: (string) config('services.rijksmuseum.key', '');
        if ($key === '') {
            throw new RuntimeException('Rijksmuseum API key is required.');
        }

        $res = Http::timeout(25)->acceptJson()->get('https://www.rijksmuseum.nl/api/en/collection', [
            'key' => $key,
            'q' => $query,
            'imgonly' => 'True',
            'ps' => $limit,
            'p' => $page + 1,
        ])->throw()->json();

        $this->setTotal($metadata, $res['count'] ?? null);
        $records = $this->pageRecords($res['artObjects'] ?? null, 'Rijksmuseum');
        $count = count($records);
        foreach ($records as $obj) {
            $imageUrl = $obj['webImage']['url'] ?? null;
            if (! $imageUrl) {
                continue;
            }

            yield array_filter([
                'question' => $question,
                'provider' => 'rijksmuseum',
                'title' => $obj['title'] ?? 'Rijksmuseum Object',
                'source_uri' => $obj['links']['web'] ?? null,
                'license' => 'CC0-1.0',
                'image_url' => $imageUrl,
                'object_number' => $obj['objectNumber'] ?? null,
            ], fn ($v) => $v !== null);
        }
    }

    private function fetchSmithsonian(string $query, int $limit, string $apiKey, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $key = $apiKey ?: (string) config('services.smithsonian.key', '');
        if ($key === '') {
            throw new RuntimeException('Smithsonian Open Access API key is required.');
        }

        $res = Http::timeout(25)->acceptJson()->get('https://api.si.edu/openaccess/api/v1.0/search', [
            'api_key' => $key,
            'q' => $query,
            'rows' => $limit,
            'start' => $page * $limit,
        ])->throw()->json();

        $this->setTotal($metadata, $res['response']['rowCount'] ?? null);
        $records = $this->pageRecords($res['response']['rows'] ?? null, 'Smithsonian');
        $count = count($records);
        foreach ($records as $row) {
            $media = $row['content']['descriptiveNonRepeating']['online_media']['media'][0] ?? null;
            $imageUrl = is_array($media) ? ($media['content'] ?? $media['thumbnail'] ?? null) : null;
            if (! $imageUrl) {
                continue;
            }

            yield array_filter([
                'question' => $question,
                'provider' => 'smithsonian',
                'title' => $row['title'] ?? 'Smithsonian Item',
                'source_uri' => $row['content']['descriptiveNonRepeating']['guid'] ?? null,
                'license' => 'CC0-1.0',
                'image_url' => $imageUrl,
            ], fn ($v) => $v !== null);
        }
    }

    private function fetchEuropeana(string $query, int $limit, string $apiKey, ?string $question, int $page, ?int &$count, ?array &$metadata): iterable
    {
        $key = $apiKey ?: (string) config('services.europeana.key', '');
        if ($key === '') {
            throw new RuntimeException('Europeana API key is required.');
        }

        $res = Http::timeout(25)->acceptJson()->get('https://api.europeana.eu/record/v2/search.json', [
            'wskey' => $key,
            'query' => $query,
            'rows' => $limit,
            'start' => $page * $limit + 1,
            'media' => 'true',
        ])->throw()->json();

        $this->setTotal($metadata, $res['totalResults'] ?? null);
        $records = $this->pageRecords($res['items'] ?? (($res['totalResults'] ?? null) === 0 ? [] : null), 'Europeana');
        $count = count($records);
        foreach ($records as $item) {
            $imageUrl = $item['edmPreview'][0] ?? null;
            if (! $imageUrl) {
                continue;
            }

            yield array_filter([
                'question' => $question,
                'provider' => 'europeana',
                'title' => $item['title'][0] ?? 'Europeana Record',
                'source_uri' => $item['guid'] ?? null,
                'license' => $item['rights'][0] ?? 'CC-BY-4.0',
                'image_url' => $imageUrl,
            ], fn ($v) => $v !== null);
        }

    }

    private function setTotal(?array &$metadata, mixed $total, mixed $exact = true): void
    {
        if ($metadata === null) {
            return;
        }
        if (is_int($total) && $total >= 0) {
            $metadata['total'] = $total;
        } elseif (is_string($total) && ctype_digit($total) && (string) (int) $total === $total) {
            $metadata['total'] = (int) $total;
        }
        $metadata['total_is_exact'] = $metadata['total'] !== null && is_bool($exact) ? $exact : null;
    }

    /** @return list<array<string, mixed>> */
    private function pageRecords(mixed $records, string $provider): array
    {
        if (! is_array($records) || ! array_is_list($records) || array_filter($records, fn ($record): bool => ! is_array($record))) {
            throw new RuntimeException("{$provider} returned an invalid search response.");
        }

        return $records;
    }
}
