<?php

namespace App\Jobs;

use App\Models\Annotation;
use App\Models\Project;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class CompositePhotogrammetryMasksJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 600;

    public int $tries = 2;

    public int $uniqueFor = 600;

    public function __construct(public int $projectId)
    {
        $this->onQueue('low');
    }

    public function uniqueId(): string
    {
        return "photogrammetry-masks:project:{$this->projectId}";
    }

    public function handle(): void
    {
        $project = Project::find($this->projectId);
        if (! $project) {
            return;
        }

        $consensusAnnotations = Annotation::where('project_id', $project->id)
            ->where('is_consensus', true)
            ->get();

        if ($consensusAnnotations->isEmpty()) {
            return;
        }

        $payload = [
            'project_id' => $project->id,
            'short_name' => $project->short_name,
            'annotations' => $consensusAnnotations->map(fn (Annotation $a) => [
                'task_id' => $a->task_id,
                'target_uri' => $a->target_uri,
                'target' => $a->target,
                'body' => $a->body,
            ])->values()->all(),
        ];

        $sidecarUrl = rtrim((string) config('services.python_reducer.url', ''), '/');
        if ($sidecarUrl !== '') {
            try {
                $response = Http::timeout(300)->post("{$sidecarUrl}/masks/composite", $payload);
                if ($response->successful()) {
                    Storage::disk('local')->put(
                        "exports/masks/project-{$project->id}-masks.zip",
                        $response->body()
                    );

                    return;
                }
            } catch (\Throwable $e) {
                Log::warning('Python sidecar mask compositing unavailable; writing manifest fallback', [
                    'project_id' => $project->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        Storage::disk('local')->put(
            "exports/masks/project-{$project->id}-masks-manifest.json",
            json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) ?: '{}'
        );
    }
}
