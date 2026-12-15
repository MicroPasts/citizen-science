<?php

namespace App\Importers;

use Illuminate\Support\Facades\Http;

class IiifManifestImporter implements TaskImporter
{
    public function extract(array $config): iterable
    {
        $manifestUrl = (string) ($config['manifest_url'] ?? '');
        $question = $config['question'] ?? null;

        if ($manifestUrl === '') {
            return [];
        }

        $manifest = Http::timeout(30)
            ->acceptJson()
            ->get($manifestUrl)
            ->throw()
            ->json();

        if (! is_array($manifest)) {
            return [];
        }

        $manifestLabel = $this->extractLabel($manifest['label'] ?? null);

        // IIIF Presentation API v3: items[] are Canvases
        if (isset($manifest['items']) && is_array($manifest['items'])) {
            foreach ($manifest['items'] as $index => $canvas) {
                $body = $canvas['items'][0]['items'][0]['body'] ?? null;
                if (is_array($body) && isset($body[0])) {
                    $body = $body[0];
                }

                $imageUrl = is_array($body) ? ($body['id'] ?? $body['@id'] ?? null) : null;
                $service = is_array($body) ? ($body['service'][0] ?? $body['service'] ?? null) : null;
                $serviceId = is_array($service) ? ($service['id'] ?? $service['@id'] ?? null) : null;

                if (! $imageUrl && ! $serviceId) {
                    continue;
                }

                yield array_filter([
                    'question' => $question,
                    'manifest_url' => $manifestUrl,
                    'manifest_label' => $manifestLabel,
                    'canvas_id' => $canvas['id'] ?? null,
                    'canvas_index' => $index + 1,
                    'label' => $this->extractLabel($canvas['label'] ?? null),
                    'image_url' => $imageUrl ?? ($serviceId ? rtrim($serviceId, '/').'/full/max/0/default.jpg' : null),
                    'iiif_service' => $serviceId,
                    'iiif_info_json' => $serviceId ? rtrim($serviceId, '/').'/info.json' : null,
                ], fn ($v) => $v !== null);
            }

            return;
        }

        // IIIF Presentation API v2: sequences[0].canvases[]
        $canvases = $manifest['sequences'][0]['canvases'] ?? [];
        foreach ($canvases as $index => $canvas) {
            $resource = $canvas['images'][0]['resource'] ?? null;
            $imageUrl = is_array($resource) ? ($resource['@id'] ?? $resource['id'] ?? null) : null;
            $service = is_array($resource) ? ($resource['service'] ?? null) : null;
            if (is_array($service) && isset($service[0])) {
                $service = $service[0];
            }
            $serviceId = is_array($service) ? ($service['@id'] ?? $service['id'] ?? null) : null;

            if (! $imageUrl && ! $serviceId) {
                continue;
            }

            yield array_filter([
                'question' => $question,
                'manifest_url' => $manifestUrl,
                'manifest_label' => $manifestLabel,
                'canvas_id' => $canvas['@id'] ?? null,
                'canvas_index' => $index + 1,
                'label' => $this->extractLabel($canvas['label'] ?? null),
                'image_url' => $imageUrl ?? ($serviceId ? rtrim($serviceId, '/').'/full/full/0/default.jpg' : null),
                'iiif_service' => $serviceId,
                'iiif_info_json' => $serviceId ? rtrim($serviceId, '/').'/info.json' : null,
            ], fn ($v) => $v !== null);
        }
    }

    private function extractLabel(mixed $label): ?string
    {
        if (is_string($label)) {
            return $label;
        }
        if (is_array($label)) {
            if (isset($label['en'][0]) && is_string($label['en'][0])) {
                return $label['en'][0];
            }
            if (isset($label['none'][0]) && is_string($label['none'][0])) {
                return $label['none'][0];
            }
            $first = reset($label);
            if (is_array($first) && isset($first[0]) && is_string($first[0])) {
                return $first[0];
            }
            if (is_string($first)) {
                return $first;
            }
        }

        return null;
    }
}
