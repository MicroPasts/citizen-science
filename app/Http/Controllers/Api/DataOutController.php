<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Annotation;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DataOutController extends Controller
{
    public function tasks(Request $request, Project $project): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 50), 1), 200);

        $tasks = $project->tasks()
            ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
            ->select(['id', 'project_id', 'stage_id', 'state', 'n_answers', 'priority_0', 'source_uri', 'license', 'info', 'created_at', 'updated_at'])
            ->orderBy('id')
            ->cursorPaginate($perPage);

        return response()->json($tasks);
    }

    public function taskRuns(Request $request, Project $project): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 50), 1), 200);

        // TaskRun::$hidden strips user_ip automatically
        $runs = $project->taskRuns()
            ->where('is_calibration', false)
            ->select(['id', 'project_id', 'stage_id', 'task_id', 'user_id', 'calibration', 'timeout', 'info', 'finish_time', 'created_at'])
            ->orderBy('id')
            ->cursorPaginate($perPage);

        return response()->json($runs);
    }

    /**
     * Pure W3C Web AnnotationCollection JSON-LD endpoint.
     */
    public function annotationsJsonLd(Request $request, Project $project): JsonResponse
    {
        $onlyConsensus = $request->boolean('consensus', false);

        $annotations = Annotation::query()
            ->where('project_id', $project->id)
            ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))
            ->when($onlyConsensus, fn ($q) => $q->where('is_consensus', true))
            ->orderBy('id')
            ->limit(500)
            ->get();

        return response()->json([
            '@context' => 'http://www.w3.org/ns/anno.jsonld',
            'id' => $request->fullUrl(),
            'type' => 'AnnotationCollection',
            'label' => $project->name,
            'total' => $annotations->count(),
            'first' => [
                'type' => 'AnnotationPage',
                'items' => $annotations->map(fn (Annotation $a) => $a->toW3cArray())->all(),
            ],
        ], 200, ['Content-Type' => 'application/ld+json']);
    }

    /**
     * GeoJSON FeatureCollection of consensus PostGIS geometries.
     */
    public function consensusGeoJson(Project $project): JsonResponse
    {
        $rows = DB::select(
            'SELECT
                a.id,
                a.task_id,
                a.annotation_type,
                a.target_uri,
                a.body,
                ST_AsGeoJSON(a.geom) AS geojson
             FROM annotations a
             WHERE a.project_id = ? AND a.is_consensus = true AND a.geom IS NOT NULL
               AND NOT EXISTS (
                   SELECT 1 FROM task_calibrations tc
                   WHERE tc.task_id = a.task_id AND tc.is_honeypot = true
               )
             ORDER BY a.id',
            [$project->id]
        );

        $features = array_map(fn ($row) => [
            'type' => 'Feature',
            'id' => $row->id,
            'geometry' => json_decode((string) $row->geojson, true),
            'properties' => [
                'task_id' => $row->task_id,
                'annotation_type' => $row->annotation_type,
                'target_uri' => $row->target_uri,
                'body' => json_decode((string) $row->body, true),
            ],
        ], $rows);

        return response()->json([
            'type' => 'FeatureCollection',
            'features' => $features,
        ], 200, ['Content-Type' => 'application/geo+json']);
    }

    /**
     * Citable dataset package metadata (DataCite / Zenodo compatible)
     * with contributor attribution and W3C/GeoJSON feed links.
     */
    public function citation(Project $project): JsonResponse
    {
        $contributors = DB::table('task_runs')
            ->join('users', 'users.id', '=', 'task_runs.user_id')
            ->where('task_runs.project_id', $project->id)
            ->where('task_runs.is_calibration', false)
            ->select('users.name', DB::raw('COUNT(task_runs.id) as contributions'))
            ->groupBy('users.id', 'users.name')
            ->orderByDesc('contributions')
            ->limit(100)
            ->get();

        return response()->json([
            'title' => $project->name,
            'identifier' => url("/projects/{$project->short_name}/contribute"),
            'publisher' => config('app.name', 'MicroPasts'),
            'publicationYear' => now()->year,
            'license' => $project->license ?? 'CC-BY-4.0',
            'description' => $project->description,
            'stats' => [
                'tasks' => $project->tasks()->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))->count(),
                'completed_tasks' => $project->tasks()->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))->where('state', 'completed')->count(),
                'task_runs' => $project->taskRuns()->where('is_calibration', false)->count(),
                'results' => $project->results()->where('last_version', true)
                    ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))->count(),
            ],
            'contributors' => $contributors,
            'feeds' => [
                'w3c_annotations' => url("/api/v1/projects/{$project->short_name}/annotations.jsonld"),
                'consensus_geojson' => url("/api/v1/projects/{$project->short_name}/consensus-geojson"),
                'tasks_json' => url("/api/v1/projects/{$project->short_name}/tasks.json"),
                'task_runs_json' => url("/api/v1/projects/{$project->short_name}/task_runs.json"),
            ],
        ]);
    }
}
