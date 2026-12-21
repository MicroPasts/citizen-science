<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    /**
     * Deep readiness probe verifying core backing services.
     */
    public function ready(): JsonResponse
    {
        $checks = [];
        $healthy = true;

        try {
            DB::connection()->select('SELECT 1');
            $checks['database'] = 'ok';
        } catch (Throwable $e) {
            $checks['database'] = 'error';
            $healthy = false;
        }

        try {
            $key = 'health_ready_ping';
            Cache::put($key, '1', 5);
            $checks['cache'] = Cache::get($key) === '1' ? 'ok' : 'error';
            if ($checks['cache'] !== 'ok') {
                $healthy = false;
            }
        } catch (Throwable $e) {
            $checks['cache'] = 'error';
            $healthy = false;
        }

        return response()->json([
            'status' => $healthy ? 'ok' : 'degraded',
            'checks' => $checks,
            'timestamp' => now()->toIso8601String(),
        ], $healthy ? 200 : 503);
    }
}
