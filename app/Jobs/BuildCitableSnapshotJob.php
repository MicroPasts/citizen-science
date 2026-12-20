<?php

namespace App\Jobs;

use App\Models\Annotation;
use App\Models\Project;
use App\Models\Result;
use App\Models\TaskRun;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;

class BuildCitableSnapshotJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 300;

    public int $tries = 2;

    public int $uniqueFor = 300;

    public function __construct(public int $projectId)
    {
        $this->onQueue('default');
    }

    public function uniqueId(): string
    {
        return "citable-snapshot:project:{$this->projectId}";
    }

    public function handle(): void
    {
        $project = Project::find($this->projectId);
        if (! $project) {
            return;
        }

        $version = now()->format('YmdHis');
        $baseDir = "snapshots/project-{$project->id}/{$version}";

        // 1. W3C AnnotationCollection JSON-LD
        $annotations = Annotation::where('project_id', $project->id)
            ->where('is_consensus', true)
            ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))
            ->get();

        $annotationCollection = [
            '@context' => 'http://www.w3.org/ns/anno.jsonld',
            'id' => url("/api/v1/projects/{$project->short_name}/annotations"),
            'type' => 'AnnotationCollection',
            'total' => $annotations->count(),
            'generated' => now()->toIso8601String(),
            'items' => $annotations->map(fn (Annotation $a) => [
                'id' => url("/api/v1/annotations/{$a->id}"),
                'type' => 'Annotation',
                'body' => $a->body,
                'target' => $a->target,
            ])->values()->all(),
        ];

        Storage::disk('local')->put(
            "{$baseDir}/annotations.jsonld",
            json_encode($annotationCollection, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) ?: '{}'
        );

        // 2. Contributor credit manifest
        $contributors = TaskRun::where('project_id', $project->id)
            ->where('is_calibration', false)
            ->whereNotNull('user_id')
            ->selectRaw('user_id, COUNT(*) as contributions')
            ->groupBy('user_id')
            ->orderByDesc('contributions')
            ->get();

        Storage::disk('local')->put(
            "{$baseDir}/contributors.json",
            json_encode([
                'project_id' => $project->id,
                'short_name' => $project->short_name,
                'generated_at' => now()->toIso8601String(),
                'results_count' => Result::where('project_id', $project->id)->where('last_version', true)
                    ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))->count(),
                'contributors' => $contributors,
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) ?: '{}'
        );

        // 3. Outbound IIIF Change Discovery ActivityStream entry
        $outboxPath = 'outbox/iiif-change-discovery.json';
        $existing = Storage::disk('local')->exists($outboxPath)
            ? json_decode((string) Storage::disk('local')->get($outboxPath), true)
            : null;

        $orderedItems = is_array($existing['orderedItems'] ?? null) ? $existing['orderedItems'] : [];
        $orderedItems[] = [
            'type' => 'Update',
            'object' => [
                'id' => url("/api/v1/projects/{$project->short_name}/annotations"),
                'type' => 'AnnotationCollection',
            ],
            'endTime' => now()->toIso8601String(),
        ];

        Storage::disk('local')->put(
            $outboxPath,
            json_encode([
                '@context' => 'http://iiif.io/api/discovery/1/context.json',
                'id' => url('/api/v1/iiif/discovery/outbox'),
                'type' => 'OrderedCollection',
                'totalItems' => count($orderedItems),
                'orderedItems' => array_slice($orderedItems, -500),
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) ?: '{}'
        );
    }
}
