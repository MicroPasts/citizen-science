<?php

namespace App\Importers;

use App\Services\ImportFieldMapper;
use App\Services\PublicHttpClient;
use Illuminate\Support\Facades\Storage;

class LinkedArtImporter implements TaskImporter
{
    public function __construct(private PublicHttpClient $http, private ImportFieldMapper $fields) {}

    public function extract(array $config): iterable
    {
        $question = $config['question'] ?? null;
        $sources = [];
        $disk = Storage::disk(config('filesystems.imports'));

        if (! empty($config['storage_paths']) && is_array($config['storage_paths'])) {
            foreach ($config['storage_paths'] as $path) {
                $raw = $disk->get($path);
                if (! is_string($raw)) {
                    throw new \RuntimeException("Could not open staged import [{$path}].");
                }
                $decoded = json_decode($raw, true);
                $disk->delete($path);
                if (is_array($decoded)) {
                    $sources[] = $decoded;
                }
            }
        } elseif (! empty($config['storage_path'])) {
            $raw = $disk->get($config['storage_path']);
            if (! is_string($raw)) {
                throw new \RuntimeException("Could not open staged import [{$config['storage_path']}].");
            }
            $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
            $disk->delete($config['storage_path']);
            if (is_array($decoded)) {
                $sources[] = $decoded;
            }
        } elseif (! empty($config['url'])) {
            $decoded = $this->http->request('GET', $config['url'])->json();
            if (is_array($decoded)) {
                $sources[] = $decoded;
            }
        }

        foreach ($sources as $data) {
            foreach ($this->normalizeObjects($data) as $obj) {
                if (! is_array($obj)) {
                    continue;
                }

                $title = $this->extractTitle($obj);
                $imageUrl = $this->extractImageUrl($obj);
                $classifications = array_values(array_filter(array_map(
                    fn ($c) => is_array($c) ? ($c['_label'] ?? null) : null,
                    $obj['classified_as'] ?? []
                )));

                $normalized = array_filter([
                    'question' => $question,
                    'linked_art_id' => $obj['id'] ?? null,
                    'type' => $obj['type'] ?? null,
                    'title' => $title,
                    'image_url' => $imageUrl,
                    'classifications' => $classifications ?: null,
                    'source_url' => $config['url'] ?? null,
                ], fn ($v) => $v !== null);
                $fieldMap = is_array($config['field_map'] ?? null) ? $config['field_map'] : [];
                $mapped = $this->fields->map(
                    $obj,
                    $fieldMap,
                    isset($config['image_path']) ? (string) $config['image_path'] : null,
                    is_string($question) ? $question : null,
                );

                yield $fieldMap === [] ? array_replace($normalized, array_intersect_key($mapped, array_flip(['image_url']))) : array_replace($normalized, $mapped);
            }
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return list<array<string, mixed>>
     */
    private function normalizeObjects(array $data): array
    {
        if (array_is_list($data)) {
            return $data;
        }
        if (isset($data['orderedItems']) && is_array($data['orderedItems'])) {
            return $data['orderedItems'];
        }
        if (isset($data['member']) && is_array($data['member'])) {
            return $data['member'];
        }

        return [$data];
    }

    /**
     * @param  array<string, mixed>  $obj
     */
    private function extractTitle(array $obj): ?string
    {
        if (! empty($obj['_label']) && is_string($obj['_label'])) {
            return $obj['_label'];
        }

        foreach ($obj['identified_by'] ?? [] as $id) {
            if (is_array($id) && ! empty($id['content']) && is_string($id['content'])) {
                return $id['content'];
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $obj
     */
    private function extractImageUrl(array $obj): ?string
    {
        // Linked Art pattern: representation[].digitally_shown_by[].access_point[].id
        foreach ($obj['representation'] ?? [] as $rep) {
            if (! is_array($rep)) {
                continue;
            }
            foreach ($rep['digitally_shown_by'] ?? [] as $shown) {
                foreach ($shown['access_point'] ?? [] as $ap) {
                    if (! empty($ap['id']) && is_string($ap['id'])) {
                        return $ap['id'];
                    }
                }
            }
            if (! empty($rep['id']) && is_string($rep['id'])) {
                return $rep['id'];
            }
        }

        foreach ($obj['access_point'] ?? [] as $ap) {
            if (! empty($ap['id']) && is_string($ap['id'])) {
                return $ap['id'];
            }
        }

        return null;
    }
}
