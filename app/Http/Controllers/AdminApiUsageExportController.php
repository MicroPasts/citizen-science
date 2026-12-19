<?php

namespace App\Http\Controllers;

use App\Pulse\ApiUsage;
use Carbon\CarbonInterval;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Laravel\Pulse\Facades\Pulse;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminApiUsageExportController extends Controller
{
    public function __invoke(Request $request): StreamedResponse
    {
        Gate::authorize('viewPulse');

        $validated = $request->validate([
            'period' => ['required', Rule::in(['1_hour', '6_hours', '24_hours', '7_days'])],
        ]);
        $period = $validated['period'];
        $interval = CarbonInterval::hours(match ($period) {
            '1_hour' => 1,
            '6_hours' => 6,
            '24_hours' => 24,
            '7_days' => 168,
        });

        return response()->streamDownload(function () use ($interval): void {
            $output = fopen('php://output', 'w');
            if ($output === false) {
                throw new RuntimeException('Unable to open the API usage CSV output.');
            }

            try {
                $write = function (array $row) use ($output): void {
                    if (fputcsv($output, $row, ',', '"', '') === false) {
                        throw new RuntimeException('Unable to write the API usage CSV.');
                    }
                };
                $write(['user_id', 'method', 'route', 'status', 'count']);

                Pulse::ignore(function () use ($interval, $write): void {
                    foreach (ApiUsage::query($interval)->cursor() as $row) {
                        $usage = ApiUsage::decode($row);
                        $write([$usage['user'], $usage['method'], $usage['route'], $usage['status'], $usage['count']]);
                    }
                });
            } finally {
                fclose($output);
            }
        }, "api-usage-{$period}.csv", [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
