<?php

namespace App\Services\Consensus;

use App\Contracts\PythonReducerClient;
use Illuminate\Support\Facades\Http;

/**
 * Adapter to an optional stateless Python sidecar for HTR line-text alignment
 * and photogrammetry alpha-mask compositing, with a deterministic local fallback
 * when PYTHON_REDUCER_URL is not configured.
 */
class HttpPythonReducerClient implements PythonReducerClient
{
    public function reduceTextLines(array $transcriptions): array
    {
        $baseUrl = rtrim((string) config('services.python_reducer.url', ''), '/');

        if ($baseUrl !== '') {
            try {
                $res = Http::timeout(20)->acceptJson()->post("{$baseUrl}/reduce/text", [
                    'transcriptions' => $transcriptions,
                ]);
                if ($res->successful() && is_array($res->json())) {
                    return $res->json();
                }
            } catch (\Throwable) {
                // Fall back to local majority reducer
            }
        }

        // Local deterministic fallback: majority vote / longest normalized string
        $counts = array_count_values(array_map('trim', array_filter($transcriptions)));
        arsort($counts);
        $consensus = array_key_first($counts) ?? '';

        return [
            'reducer' => 'local_fallback',
            'consensus_text' => $consensus,
            'agreement' => count($transcriptions) > 0 && $consensus !== ''
                ? round(($counts[$consensus] ?? 0) / count($transcriptions), 3)
                : 0.0,
        ];
    }

    public function compositeMasks(array $masks): array
    {
        $baseUrl = rtrim((string) config('services.python_reducer.url', ''), '/');

        if ($baseUrl !== '') {
            try {
                $res = Http::timeout(30)->acceptJson()->post("{$baseUrl}/reduce/masks", [
                    'masks' => $masks,
                ]);
                if ($res->successful() && is_array($res->json())) {
                    return $res->json();
                }
            } catch (\Throwable) {
                // Fall back to local summary
            }
        }

        return [
            'reducer' => 'local_fallback',
            'mask_count' => count($masks),
            'status' => 'compositing_deferred_no_sidecar',
        ];
    }
}
