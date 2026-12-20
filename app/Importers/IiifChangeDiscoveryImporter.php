<?php

namespace App\Importers;

use App\Services\PublicHttpClient;

/**
 * Ingests IIIF Change Discovery API streams (OrderedCollection / OrderedCollectionPage)
 * by extracting Create/Update activities pointing to IIIF Manifests and delegating
 * each manifest to IiifManifestImporter.
 */
class IiifChangeDiscoveryImporter implements TaskImporter
{
    public function __construct(private IiifManifestImporter $manifestImporter, private PublicHttpClient $http) {}

    public function extract(array $config): iterable
    {
        $streamUrl = (string) ($config['stream_url'] ?? '');
        $maxManifests = min(max((int) ($config['max_manifests'] ?? 10), 1), 50);
        $question = $config['question'] ?? null;

        if ($streamUrl === '') {
            return [];
        }

        $doc = $this->http->request('GET', $streamUrl)->json();
        if (! is_array($doc)) {
            return [];
        }

        // If OrderedCollection, follow `last` (newest page) or `first`
        if (($doc['type'] ?? null) === 'OrderedCollection') {
            $pageUrl = $doc['last']['id'] ?? $doc['first']['id'] ?? null;
            if (! $pageUrl) {
                return [];
            }
            $doc = $this->http->request('GET', $pageUrl)->json();
        }

        $seen = 0;
        foreach ($doc['orderedItems'] ?? [] as $activity) {
            if ($seen >= $maxManifests) {
                break;
            }
            $type = $activity['type'] ?? '';
            if (! in_array($type, ['Create', 'Update', 'Add'], true)) {
                continue;
            }
            $object = $activity['object'] ?? null;
            $manifestUrl = is_array($object) ? ($object['id'] ?? null) : null;
            if (! $manifestUrl) {
                continue;
            }

            $seen++;
            foreach ($this->manifestImporter->extract([
                'manifest_url' => $manifestUrl,
                'question' => $question,
            ]) as $taskInfo) {
                $taskInfo['change_discovery_stream'] = $streamUrl;
                yield $taskInfo;
            }
        }
    }
}
