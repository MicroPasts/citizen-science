<?php

namespace App\Importers;

use App\Services\PublicHttpClient;

class IiifManifestImporter implements TaskImporter
{
    public function __construct(private PublicHttpClient $http) {}

    public function extract(array $config): iterable
    {
        $manifestUrl = (string) ($config['manifest_url'] ?? '');
        $question = $config['question'] ?? null;

        if ($manifestUrl === '') {
            return [];
        }

        $manifest = $this->http->request('GET', $manifestUrl)->json();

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
                    'metadata' => $this->metadata($canvas['metadata'] ?? []),
                    'manifest_metadata' => $this->metadata($manifest['metadata'] ?? []),
                    'summary' => $this->extractLabel($canvas['summary'] ?? null),
                    'required_statement' => $canvas['requiredStatement'] ?? null,
                    'rights' => $canvas['rights'] ?? $manifest['rights'] ?? null,
                    'provider' => $canvas['provider'] ?? $manifest['provider'] ?? null,
                    'homepage' => $canvas['homepage'] ?? $manifest['homepage'] ?? null,
                    'see_also' => $canvas['seeAlso'] ?? $manifest['seeAlso'] ?? null,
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
                'metadata' => $this->metadata($canvas['metadata'] ?? []),
                'manifest_metadata' => $this->metadata($manifest['metadata'] ?? []),
                'description' => $this->extractLabel($canvas['description'] ?? null),
                'attribution' => $canvas['attribution'] ?? $manifest['attribution'] ?? null,
                'license' => $canvas['license'] ?? $manifest['license'] ?? null,
                'within' => $canvas['within'] ?? $manifest['within'] ?? null,
                'related' => $canvas['related'] ?? $manifest['related'] ?? null,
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

    private function metadata(mixed $metadata): ?array
    {
        if (! is_array($metadata) || $metadata === []) {
            return null;
        }

        return array_values(array_map(fn (array $entry): array => [
            'label' => $this->extractLabel($entry['label'] ?? null),
            'value' => $this->extractLabel($entry['value'] ?? null),
        ], array_filter($metadata, 'is_array')));
    }
}
