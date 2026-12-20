<?php

namespace App\Services;

use GuzzleHttp\Psr7\Uri;
use GuzzleHttp\Psr7\UriResolver;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class PublicHttpClient
{
    /**
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>|null  $body
     */
    public function request(string $method, string $url, int $timeout = 30, array $headers = [], ?array $body = null): Response
    {
        $method = strtoupper($method);
        $original = $this->parseUrl($url);

        for ($redirects = 0; $redirects <= 5; $redirects++) {
            $parts = $this->parseUrl($url);
            if (($headers !== [] || $body !== null) && $this->origin($parts) !== $this->origin($original)) {
                throw new RuntimeException('External request redirected to a different origin.');
            }
            if ($original['scheme'] === 'https' && $parts['scheme'] !== 'https') {
                throw new RuntimeException('External request redirected to an insecure URL.');
            }

            $addresses = $this->resolveHost($parts['host']);
            if ($addresses === []) {
                throw new RuntimeException('External request hostname could not be resolved.');
            }
            foreach ($addresses as $address) {
                $packed = inet_pton($address);
                if (! filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_GLOBAL_RANGE)
                    || ($packed !== false && strlen($packed) === 4 && (ord($packed[0]) >= 224 || substr($packed, 0, 3) === "\xc0\x58\x63"))
                    || ($packed !== false && strlen($packed) === 16 && (ord($packed[0]) & 0xE0) !== 0x20)) {
                    throw new RuntimeException('External request destination is not a public address.');
                }
            }
            if (! extension_loaded('curl')) {
                throw new RuntimeException('External requests require the PHP cURL extension.');
            }

            $address = $addresses[0];
            $resolvedAddress = str_contains($address, ':') ? "[{$address}]" : $address;
            $curlOptions = [CURLOPT_PROXY => ''];
            if (! filter_var($parts['host'], FILTER_VALIDATE_IP)) {
                $curlOptions[CURLOPT_RESOLVE] = ["{$parts['host']}:{$parts['port']}:{$resolvedAddress}"];
            }
            $request = Http::timeout($timeout)->withHeaders($headers)->withOptions([
                'allow_redirects' => false,
                'proxy' => '',
                'curl' => $curlOptions,
            ]);

            try {
                $response = $body === null ? $request->send($method, $url) : $request->send($method, $url, ['json' => $body]);
            } catch (ConnectionException) {
                throw new RuntimeException('External request connection failed.');
            }

            if ($response->status() >= 300 && $response->status() < 400) {
                $location = $response->header('Location');
                if ($method !== 'GET' || ! is_string($location) || $location === '' || $redirects === 5) {
                    throw new RuntimeException('External request redirect was refused.');
                }
                try {
                    $url = (string) UriResolver::resolve(new Uri($url), new Uri($location));
                } catch (\InvalidArgumentException) {
                    throw new RuntimeException('External request redirect URL is invalid.');
                }

                continue;
            }

            if (! $response->successful()) {
                throw new RuntimeException("External request failed (HTTP {$response->status()}).");
            }

            return $response;
        }

        throw new RuntimeException('External request exceeded its redirect limit.');
    }

    /**
     * @return array{scheme: string, host: string, port: int}
     */
    private function parseUrl(string $url): array
    {
        $parts = parse_url($url);
        if ($parts === false || ! isset($parts['scheme'], $parts['host'])
            || isset($parts['user']) || isset($parts['pass'])
            || ! in_array(strtolower($parts['scheme']), ['http', 'https'], true)) {
            throw new RuntimeException('External request URL is invalid.');
        }

        $host = strtolower(trim($parts['host'], '[]'));
        if (! filter_var($host, FILTER_VALIDATE_IP)
            && (! preg_match('/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/D', $host)
                || preg_match('/^(?:0x[0-9a-f]+|[0-9]+)(?:\.(?:0x[0-9a-f]+|[0-9]+))*$/D', $host))) {
            throw new RuntimeException('External request hostname is invalid.');
        }

        $scheme = strtolower($parts['scheme']);

        return ['scheme' => $scheme, 'host' => $host, 'port' => $parts['port'] ?? ($scheme === 'https' ? 443 : 80)];
    }

    /**
     * @return list<string>
     */
    protected function resolveHost(string $host): array
    {
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            return [$host];
        }

        $records = dns_get_record($host, DNS_A | DNS_AAAA);
        if ($records === false) {
            return [];
        }

        return array_values(array_filter(array_map(
            fn (array $record): ?string => $record['ip'] ?? $record['ipv6'] ?? null,
            $records
        )));
    }

    /** @param array{scheme: string, host: string, port: int} $parts */
    private function origin(array $parts): string
    {
        return "{$parts['scheme']}://{$parts['host']}:{$parts['port']}";
    }
}
