<?php

namespace App\Pulse;

use Carbon\CarbonInterval;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class ApiUsage
{
    public static function query(CarbonInterval $interval): Builder
    {
        $period = (int) ($interval->totalSeconds / 60);
        $firstBucket = (int) (floor(now()->getTimestamp() / $period) * $period - 59 * $period);

        return DB::connection(config('pulse.storage.database.connection'))
            ->table('pulse_aggregates')
            ->select('key')
            ->selectRaw('SUM(value) as count')
            ->where('type', 'api_request')
            ->where('aggregate', 'count')
            ->where('period', $period)
            ->where('bucket', '>=', $firstBucket)
            ->groupBy('key')
            ->orderByDesc('count');
    }

    /**
     * @return array{user: int|null, method: string, route: string, status: int, count: int}
     */
    public static function decode(object $row): array
    {
        $request = json_decode($row->key, true, flags: JSON_THROW_ON_ERROR);
        $request['count'] = (int) $row->count;

        return $request;
    }
}
