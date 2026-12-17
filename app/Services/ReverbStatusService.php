<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Throwable;

class ReverbStatusService
{
    /**
     * Query Reverb's Pusher-compatible HTTP API for active channels.
     *
     * @return array{
     *     configured: bool,
     *     reachable: bool,
     *     host: string,
     *     port: int,
     *     scheme: string,
     *     channels: array<int, array{name: string, subscription_count: int|null}>,
     *     error: string|null,
     * }
     */
    public function status(): array
    {
        $appId = (string) config('broadcasting.connections.reverb.app_id', '');
        $key = (string) config('broadcasting.connections.reverb.key', '');
        $secret = (string) config('broadcasting.connections.reverb.secret', '');
        $options = (array) config('broadcasting.connections.reverb.options', []);

        $host = (string) ($options['host'] ?? '127.0.0.1');
        $port = (int) ($options['port'] ?? 8080);
        $scheme = (string) ($options['scheme'] ?? 'http');

        if ($appId === '' || $key === '' || $secret === '') {
            return [
                'configured' => false,
                'reachable' => false,
                'host' => $host,
                'port' => $port,
                'scheme' => $scheme,
                'channels' => [],
                'error' => 'Reverb credentials (REVERB_APP_ID, REVERB_APP_KEY, REVERB_APP_SECRET) are not configured.',
            ];
        }

        $path = "/apps/{$appId}/channels";
        $params = [
            'auth_key' => $key,
            'auth_timestamp' => (string) time(),
            'auth_version' => '1.0',
            'info' => 'subscription_count',
        ];
        ksort($params);
        $query = http_build_query($params);
        $params['auth_signature'] = hash_hmac('sha256', "GET\n{$path}\n{$query}", $secret);

        try {
            $response = Http::timeout(3)->get("{$scheme}://{$host}:{$port}{$path}", $params);
            if (! $response->successful()) {
                return [
                    'configured' => true,
                    'reachable' => false,
                    'host' => $host,
                    'port' => $port,
                    'scheme' => $scheme,
                    'channels' => [],
                    'error' => "Reverb HTTP API returned status {$response->status()}.",
                ];
            }

            $rawChannels = (array) ($response->json('channels') ?? []);
            $channels = [];
            foreach ($rawChannels as $name => $meta) {
                $channels[] = [
                    'name' => (string) $name,
                    'subscription_count' => isset($meta['subscription_count']) ? (int) $meta['subscription_count'] : null,
                ];
            }

            return [
                'configured' => true,
                'reachable' => true,
                'host' => $host,
                'port' => $port,
                'scheme' => $scheme,
                'channels' => $channels,
                'error' => null,
            ];
        } catch (Throwable $e) {
            return [
                'configured' => true,
                'reachable' => false,
                'host' => $host,
                'port' => $port,
                'scheme' => $scheme,
                'channels' => [],
                'error' => $e->getMessage(),
            ];
        }
    }
}
