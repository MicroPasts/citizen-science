<?php

namespace App\Services;

use App\Contracts\TaskPreEnricher;
use Illuminate\Support\Facades\Http;

class WebhookPreEnricher implements TaskPreEnricher
{
    public function enrich(array $taskInfo, array $options = []): array
    {
        $url = trim((string) ($options['pre_enricher_url'] ?? ''));
        if ($url === '') {
            return $taskInfo;
        }

        try {
            $response = Http::timeout(15)->acceptJson()->post($url, [
                'task_info' => $taskInfo,
            ]);

            if ($response->successful()) {
                $enriched = $response->json();
                if (is_array($enriched)) {
                    return array_merge($taskInfo, ['pre_enrichment' => $enriched]);
                }
            }
        } catch (\Throwable) {
            // Non-fatal: fall back to un-enriched payload
        }

        return $taskInfo;
    }
}
