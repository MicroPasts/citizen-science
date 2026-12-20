<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
use App\Services\ImportFieldMapper;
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
        public ?int $maxRecords = null,
        public array $fieldMap = [],
        public ?string $imagePath = null,
    ) {}

    public function handle(ImportFieldMapper $fields): void
    {
        $project = Project::findOrFail($this->projectId);
        $disk = Storage::disk(config('filesystems.imports'));
        $raw = $disk->get($this->storagePath);
        if (! is_string($raw)) {
            throw new \RuntimeException("Could not open staged import [{$this->storagePath}].");
        }
        $items = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

        if (! is_array($items)) {
            return;
        }

        $nAnswers = $this->nAnswers ?? $project->n_answers_default;
        $now = now();

        $maxRecords = min(
            (int) config('imports.hard_max_records'),
            $this->maxRecords ?? (int) config('imports.default_max_records')
        );
        foreach (array_chunk(array_slice($items, 0, $maxRecords), 500) as $chunk) {
            $batch = array_map(fn ($item) => [
                'project_id' => $project->id,
                'state' => 'ongoing',
                'n_answers' => $nAnswers,
                'priority_0' => 0.0,
                'info' => json_encode(
                    is_array($item) ? $fields->map($item, $this->fieldMap, $this->imagePath) : ['value' => $item],
                    JSON_THROW_ON_ERROR
                ),
                'created_at' => $now,
                'updated_at' => $now,
            ], $chunk);

            Task::insert($batch);
            $project->broadcastTaskCountsChanged();
        }

        $disk->delete($this->storagePath);
    }
}
