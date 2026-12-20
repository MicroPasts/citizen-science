<?php

namespace App\Jobs;

use App\Contracts\PythonReducerClient;
use App\Models\Annotation;
use App\Models\Result;
use App\Models\Task;
use App\Services\Consensus\PostgisSpatialReducer;
use Clickbar\Magellan\Data\Geometries\Point;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class ReduceTaskConsensus implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 120;

    public int $tries = 3;

    public function __construct(public int $taskId)
    {
        $this->onQueue('critical');
    }

    public function uniqueId(): string
    {
        return "consensus:task:{$this->taskId}";
    }

    public function handle(
        PostgisSpatialReducer $spatialReducer,
        PythonReducerClient $pythonReducer
    ): void {
        $task = Task::with([
            'project',
            'taskRuns' => fn ($query) => $query->where('is_calibration', false),
        ])->find($this->taskId);
        if (! $task || $task->taskCalibration()->where('is_honeypot', true)->exists()) {
            return;
        }

        $runs = $task->taskRuns;
        $answers = $runs->pluck('info')->filter()->values()->all();

        // 1. Tier-1 PostGIS ST_ClusterDBSCAN spatial consensus
        $spatial = $spatialReducer->clusterTaskRuns($task);

        // 2. Tier-2 HTR / transcription consensus (via Python sidecar or local fallback)
        $transcriptions = array_values(array_filter(array_map(
            fn ($info) => is_array($info)
                ? ($info['transcription'] ?? $info['message'] ?? $info['description'] ?? null)
                : null,
            $answers
        ), fn ($v) => is_string($v) && trim($v) !== ''));

        $textConsensus = $transcriptions !== []
            ? $pythonReducer->reduceTextLines($transcriptions)
            : null;

        Result::where('task_id', $task->id)->update(['last_version' => false]);

        $result = Result::create([
            'project_id' => $task->project_id,
            'task_id' => $task->id,
            'last_version' => true,
            'info' => array_filter([
                'total_runs' => $runs->count(),
                'spatial_consensus' => $spatial,
                'text_consensus' => $textConsensus,
                'answers' => $answers,
            ], fn ($v) => $v !== null),
        ]);

        // Store consensus W3C Annotation (with PostGIS geometry if spatial consensus found)
        Annotation::where('task_id', $task->id)->where('is_consensus', true)->delete();

        Annotation::create([
            'project_id' => $task->project_id,
            'stage_id' => $task->stage_id,
            'task_id' => $task->id,
            'result_id' => $result->id,
            'annotation_type' => $spatial ? 'georeference_gcp' : 'w3c_2d',
            'target_uri' => $task->source_uri ?? ($task->info['canvas_id'] ?? $task->info['image_url'] ?? null),
            'body' => array_filter([
                'spatial_consensus' => $spatial,
                'text_consensus' => $textConsensus,
            ], fn ($v) => $v !== null),
            'target' => [
                'source' => $task->source_uri ?? ($task->info['image_url'] ?? null),
            ],
            'geom' => $spatial ? Point::makeGeodetic($spatial['lat'], $spatial['lon']) : null,
            'is_consensus' => true,
        ]);
    }
}
