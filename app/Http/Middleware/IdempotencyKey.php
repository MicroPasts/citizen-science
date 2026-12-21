<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class IdempotencyKey
{
    private const TTL_SECONDS = 86400;

    /**
     * Cache and replay responses for mutating requests carrying an Idempotency-Key header.
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return $next($request);
        }

        $key = $request->header('Idempotency-Key');
        if (! is_string($key) || trim($key) === '') {
            return $next($request);
        }

        $actor = $request->user()?->getAuthIdentifier() ?? $request->ip();
        $cacheKey = 'idempotency:'.sha1($actor.'|'.$request->method().'|'.$request->path().'|'.trim($key));

        $cached = Cache::get($cacheKey);
        if (is_array($cached) && isset($cached['status'], $cached['body'], $cached['headers'])) {
            return response($cached['body'], (int) $cached['status'])
                ->withHeaders($cached['headers'])
                ->header('X-Idempotency-Replayed', 'true');
        }

        /** @var Response $response */
        $response = $next($request);

        if ($response->getStatusCode() < 500) {
            $headers = [];
            if ($response->headers->has('Content-Type')) {
                $headers['Content-Type'] = $response->headers->get('Content-Type');
            }

            Cache::put($cacheKey, [
                'status' => $response->getStatusCode(),
                'body' => $response->getContent(),
                'headers' => $headers,
            ], self::TTL_SECONDS);
        }

        return $response;
    }
}
