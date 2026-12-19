<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;

class ImportTasksFromJson implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public int $projectId,
        public string $storagePath,
        public ?int $nAnswers = null,
    ) {}

    public function handle(): void
    {
        $project = Project::findOrFail($this->projectId);
        $raw = Storage::get($this->storagePath);
        $items = json_decode($raw ?? '[]', true, 512, JSON_THROW_ON_ERROR);

        if (! is_array($items)) {
            return;
        }

        $nAnswers = $this->nAnswers ?? $project->n_answers_default;
        $now = now();

        foreach (array_chunk($items, 500) as $chunk) {
            $batch = array_map(fn ($item) => [
                'project_id' => $project->id,
                'state' => 'ongoing',
                'n_answers' => $nAnswers,
                'priority_0' => 0.0,
                'info' => json_encode(is_array($item) ? $item : ['value' => $item], JSON_THROW_ON_ERROR),
                'created_at' => $now,
                'updated_at' => $now,
            ], $chunk);

            Task::insert($batch);
            $project->broadcastTaskCountsChanged();
        }

        Storage::delete($this->storagePath);
    }
}
