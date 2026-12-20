<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
use App\Services\ImportFieldMapper;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use League\Csv\Reader;

class ImportTasksFromCsv implements ShouldQueue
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
        $stream = $disk->readStream($this->storagePath);
        if ($stream === false) {
            throw new \RuntimeException("Could not open staged import [{$this->storagePath}].");
        }

        try {
            $csv = Reader::createFromStream($stream);
            $csv->setHeaderOffset(0);

            $nAnswers = $this->nAnswers ?? $project->n_answers_default;
            $now = now();
            $batch = [];
            $imported = 0;
            $maxRecords = min(
                (int) config('imports.hard_max_records'),
                $this->maxRecords ?? (int) config('imports.default_max_records')
            );

            foreach ($csv->getRecords() as $record) {
                if ($imported >= $maxRecords) {
                    break;
                }
                $batch[] = [
                    'project_id' => $project->id,
                    'state' => 'ongoing',
                    'n_answers' => $nAnswers,
                    'priority_0' => 0.0,
                    'info' => json_encode($fields->map($record, $this->fieldMap, $this->imagePath), JSON_THROW_ON_ERROR),
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
                $imported++;

                if (count($batch) >= 500) {
                    Task::insert($batch);
                    $project->broadcastTaskCountsChanged();
                    $batch = [];
                }
            }

            if ($batch !== []) {
                Task::insert($batch);
                $project->broadcastTaskCountsChanged();
            }
        } finally {
            fclose($stream);
        }

        $disk->delete($this->storagePath);
    }
}
