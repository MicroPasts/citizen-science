<?php

namespace App\Jobs;

use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\RateLimited;

class IngestIiifResourceJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 300;

    public int $tries = 3;

    public int $uniqueFor = 300;

    /**
     * @param  array<string, mixed>  $activity
     */
    public function __construct(
        public int $projectId,
        public array $activity,
    ) {
        $this->onQueue('low');
    }

    public function uniqueId(): string
    {
        $objectId = (string) ($this->activity['object']['id'] ?? md5(json_encode($this->activity) ?: ''));

        return "iiif-resource:{$this->projectId}:".md5($objectId);
    }

    public function middleware(): array
    {
        return [new RateLimited('iiif-fetch')];
    }

    public function handle(): void
    {
        $type = (string) ($this->activity['type'] ?? 'Create');
        $object = is_array($this->activity['object'] ?? null) ? $this->activity['object'] : [];
        $objectId = (string) ($object['id'] ?? '');

        if ($objectId === '') {
            return;
        }

        if (in_array($type, ['Delete', 'Remove'], true)) {
            Task::where('project_id', $this->projectId)
                ->where('source_uri', $objectId)
                ->update(['state' => 'deleted']);

            return;
        }

        $task = Task::updateOrCreate(
            [
                'project_id' => $this->projectId,
                'source_uri' => $objectId,
            ],
            [
                'state' => 'ongoing',
                'n_answers' => 3,
                'info' => [
                    'iiif_manifest' => $objectId,
                    'iiif_type' => $object['type'] ?? 'Manifest',
                    'activity_type' => $type,
                    'updated_at_source' => $this->activity['endTime'] ?? now()->toIso8601String(),
                ],
            ]
        );

        if ($task->wasRecentlyCreated) {
            $task->project->broadcastTaskCountsChanged();
        }
    }
}
