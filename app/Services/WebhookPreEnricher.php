<?php

namespace App\Services;

use App\Contracts\TaskPreEnricher;

class WebhookPreEnricher implements TaskPreEnricher
{
    public function __construct(private PublicHttpClient $http) {}

    public function enrich(array $taskInfo, array $options = []): array
    {
        $url = trim((string) ($options['pre_enricher_url'] ?? ''));
        if ($url === '') {
            return $taskInfo;
        }

        $enriched = $this->http->request('POST', $url, 15, body: [
            'task_info' => $taskInfo,
        ])->json();
        if (! is_array($enriched)) {
            throw new \RuntimeException('External enrichment returned an invalid response.');
        }

        return array_merge($taskInfo, ['pre_enrichment' => $enriched]);
    }
}
