<?php

namespace App\Services\Consensus;

use App\Models\Task;
use Illuminate\Support\Facades\DB;

/**
 * Tier-1 Spatial Consensus Reducer using native PostGIS ST_ClusterDBSCAN.
 */
class PostgisSpatialReducer
{
    /**
     * Cluster all spatial task_runs for a task and return the dominant consensus centroid.
     *
     * @return array<string, mixed>|null
     */
    public function clusterTaskRuns(Task $task, float $epsDegrees = 0.01, int $minPoints = 2): ?array
    {
        if (DB::getDriverName() !== 'pgsql') {
            return null;
        }

        $row = DB::selectOne(
            'WITH clustered AS (
                SELECT
                    id,
                    geom,
                    ST_ClusterDBSCAN(geom, eps => ?, minpoints => ?) OVER () AS cid
                FROM task_runs
                WHERE task_id = ? AND geom IS NOT NULL AND is_calibration = false
            )
            SELECT
                cid,
                COUNT(*) AS cluster_size,
                ST_AsGeoJSON(ST_Centroid(ST_Collect(geom))) AS centroid_geojson,
                ST_Y(ST_Centroid(ST_Collect(geom))) AS lat,
                ST_X(ST_Centroid(ST_Collect(geom))) AS lon
            FROM clustered
            WHERE cid IS NOT NULL
            GROUP BY cid
            ORDER BY cluster_size DESC
            LIMIT 1',
            [$epsDegrees, $minPoints, $task->id]
        );

        if (! $row) {
            return null;
        }

        return [
            'reducer' => 'postgis_st_clusterdbscan',
            'cluster_id' => (int) $row->cid,
            'cluster_size' => (int) $row->cluster_size,
            'lat' => (float) $row->lat,
            'lon' => (float) $row->lon,
            'centroid_geojson' => json_decode((string) $row->centroid_geojson, true),
        ];
    }
}
