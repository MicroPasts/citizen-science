<?php

namespace App\Http\Middleware;

use App\Services\InstanceSetupService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureInstanceInstalled
{
    public function __construct(private readonly InstanceSetupService $setup) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (
            app()->runningUnitTests()
            || $request->is('setup', 'setup/*', 'up', 'api/*', '_debugbar/*', 'telescope/*')
        ) {
            return $next($request);
        }

        if (! $this->setup->isInstalled()) {
            return redirect()->route('setup.show');
        }

        return $next($request);
    }
}
