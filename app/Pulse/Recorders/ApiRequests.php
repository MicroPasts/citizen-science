<?php

namespace App\Pulse\Recorders;

use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Routing\Route;
use Laravel\Pulse\Facades\Pulse;

class ApiRequests
{
    public array $listen = [RequestHandled::class];

    public function record(RequestHandled $event): void
    {
        $request = $event->request;

        if (! $request->is('api/v1', 'api/v1/*')) {
            return;
        }

        $route = $request->route();
        $method = $request->method();

        Pulse::record('api_request', json_encode([
            'user' => $request->user('sanctum')?->getAuthIdentifier(),
            'method' => in_array($method, ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], true) ? $method : 'OTHER',
            'route' => $route instanceof Route ? '/'.$route->uri() : 'unmatched',
            'status' => $event->response->getStatusCode(),
        ], JSON_THROW_ON_ERROR))->count()->onlyBuckets();
    }
}
