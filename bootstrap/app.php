<?php

use App\Http\Middleware\CheckInviteOnlyMode;
use App\Http\Middleware\CheckMaintenanceMode;
use App\Http\Middleware\EnsureInstanceInstalled;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\IdempotencyKey;
use App\Http\Middleware\RequestId;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\ThrottleApiV1;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        channels: __DIR__.'/../routes/channels.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->prepend(RequestId::class);
        $middleware->prepend(SecurityHeaders::class);
        $middleware->trustProxies(at: '*');
        $middleware->statefulApi();
        $middleware->api(append: [
            IdempotencyKey::class,
        ]);
        $middleware->prependToPriorityList(AuthenticatesRequests::class, ThrottleApiV1::class);
        $middleware->web(append: [
            EnsureInstanceInstalled::class,
            SetLocale::class,
            HandleInertiaRequests::class,
            CheckMaintenanceMode::class,
            CheckInviteOnlyMode::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontFlash(['api_key', 'auth_header', 'access_token']);
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
