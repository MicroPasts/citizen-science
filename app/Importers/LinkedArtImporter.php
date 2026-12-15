<?php

namespace App\Importers;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

class LinkedArtImporter implements TaskImporter
{
    public function extract(array $config): iterable
    {
        $question = $config['question'] ?? null;
        $sources = [];

        if (! empty($config['storage_paths']) && is_array($config['storage_paths'])) {
            foreach ($config['storage_paths'] as $path) {
                $raw = Storage::get($path);
                $decoded = json_decode($raw ?? '{}', true);
                Storage::delete($path);
                if (is_array($decoded)) {
                    $sources[] = $decoded;
                }
            }
        } elseif (! empty($config['storage_path'])) {
            $raw = Storage::get($config['storage_path']);
            $decoded = json_decode($raw ?? '{}', true, 512, JSON_THROW_ON_ERROR);
            Storage::delete($config['storage_path']);
            if (is_array($decoded)) {
                $sources[] = $decoded;
            }
        } elseif (! empty($config['url'])) {
            $decoded = Http::timeout(30)
                ->acceptJson()
                ->get($config['url'])
                ->throw()
                ->json();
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

                yield array_filter([
                    'question' => $question,
                    'linked_art_id' => $obj['id'] ?? null,
                    'type' => $obj['type'] ?? null,
                    'title' => $title,
                    'image_url' => $imageUrl,
                    'classifications' => $classifications ?: null,
                    'source_url' => $config['url'] ?? null,
                ], fn ($v) => $v !== null);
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
