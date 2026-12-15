<?php

namespace App\Importers;

use Illuminate\Support\Facades\Http;

/**
 * Built-in Museum API connector for:
 * - vna (Victoria & Albert Museum)
 * - aic (Art Institute of Chicago)
 * - cleveland (Cleveland Museum of Art)
 * - rijksmuseum (Rijksmuseum)
 * - smithsonian (Smithsonian Open Access)
 * - europeana (Europeana)
 *
 * Extracts metadata, persistent URIs, license flags, and CDN/IIIF image URLs
 * without proxying image tiles through Laravel.
 */
class MuseumApiImporter implements TaskImporter
{
    public function extract(array $config): iterable
    {
        $provider = (string) ($config['provider'] ?? 'vna');
        $query = trim((string) ($config['query'] ?? ''));
        $limit = min(max((int) ($config['limit'] ?? 25), 1), 100);
        $apiKey = trim((string) ($config['api_key'] ?? ''));
        $question = $config['question'] ?? null;

        if ($query === '') {
            return [];
        }

        return match ($provider) {
            'vna' => $this->fetchVna($query, $limit, $question),
            'aic' => $this->fetchAic($query, $limit, $question),
            'cleveland' => $this->fetchCleveland($query, $limit, $question),
            'rijksmuseum' => $this->fetchRijksmuseum($query, $limit, $apiKey, $question),
            'smithsonian' => $this->fetchSmithsonian($query, $limit, $apiKey, $question),
            'europeana' => $this->fetchEuropeana($query, $limit, $apiKey, $question),
            default => [],
        };
    }

    private function fetchVna(string $query, int $limit, ?string $question): iterable
    {
        $res = Http::timeout(25)->acceptJson()->get('https://api.vam.ac.uk/v2/objects/search', [
            'q' => $query,
            'images_exist' => 1,
            'page_size' => $limit,
        ])->throw()->json();

        foreach ($res['records'] ?? [] as $rec) {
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

    private function fetchAic(string $query, int $limit, ?string $question): iterable
    {
        $res = Http::timeout(25)->acceptJson()->get('https://api.artic.edu/api/v1/artworks/search', [
            'q' => $query,
            'limit' => $limit,
            'fields' => 'id,title,image_id,is_public_domain,date_display,place_of_origin',
        ])->throw()->json();

        $iiifBase = rtrim((string) ($res['config']['iiif_url'] ?? 'https://www.artic.edu/iiif/2'), '/');

        foreach ($res['data'] ?? [] as $item) {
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

    private function fetchCleveland(string $query, int $limit, ?string $question): iterable
    {
        $res = Http::timeout(25)->acceptJson()->get('https://openaccess-api.clevelandart.org/api/artworks/', [
            'q' => $query,
            'has_image' => 1,
            'limit' => $limit,
        ])->throw()->json();

        foreach ($res['data'] ?? [] as $item) {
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

    private function fetchRijksmuseum(string $query, int $limit, string $apiKey, ?string $question): iterable
    {
        $key = $apiKey ?: (string) config('services.rijksmuseum.key', '');
        if ($key === '') {
            throw new \RuntimeException('Rijksmuseum API key is required.');
        }

        $res = Http::timeout(25)->acceptJson()->get('https://www.rijksmuseum.nl/api/en/collection', [
            'key' => $key,
            'q' => $query,
            'imgonly' => 'True',
            'ps' => $limit,
        ])->throw()->json();

        foreach ($res['artObjects'] ?? [] as $obj) {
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

    private function fetchSmithsonian(string $query, int $limit, string $apiKey, ?string $question): iterable
    {
        $key = $apiKey ?: (string) config('services.smithsonian.key', '');
        if ($key === '') {
            throw new \RuntimeException('Smithsonian Open Access API key is required.');
        }

        $res = Http::timeout(25)->acceptJson()->get('https://api.si.edu/openaccess/api/v1.0/search', [
            'api_key' => $key,
            'q' => $query,
            'rows' => $limit,
        ])->throw()->json();

        foreach ($res['response']['rows'] ?? [] as $row) {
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

    private function fetchEuropeana(string $query, int $limit, string $apiKey, ?string $question): iterable
    {
        $key = $apiKey ?: (string) config('services.europeana.key', '');
        if ($key === '') {
            throw new \RuntimeException('Europeana API key is required.');
        }

        $res = Http::timeout(25)->acceptJson()->get('https://api.europeana.eu/record/v2/search.json', [
            'wskey' => $key,
            'query' => $query,
            'rows' => $limit,
            'media' => 'true',
        ])->throw()->json();

        foreach ($res['items'] ?? [] as $item) {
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
}
