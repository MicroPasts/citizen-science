<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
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
    ) {}

    public function handle(): void
    {
        $project = Project::findOrFail($this->projectId);
        $fullPath = Storage::path($this->storagePath);

        $csv = Reader::createFromPath($fullPath, 'r');
        $csv->setHeaderOffset(0);

        $nAnswers = $this->nAnswers ?? $project->n_answers_default;
        $now = now();
        $batch = [];

        foreach ($csv->getRecords() as $record) {
            $batch[] = [
                'project_id' => $project->id,
                'state' => 'ongoing',
                'n_answers' => $nAnswers,
                'priority_0' => 0.0,
                'info' => json_encode($record, JSON_THROW_ON_ERROR),
                'created_at' => $now,
                'updated_at' => $now,
            ];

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

        Storage::delete($this->storagePath);
    }
}
