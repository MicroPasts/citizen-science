<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class IngestProjectSourceJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 300;

    public int $tries = 3;

    public int $uniqueFor = 300;

    /**
     * @param  array<string, mixed>  $sourceConfig
     */
    public function __construct(
        public int $projectId,
        public string $importerKey,
        public array $sourceConfig,
        public string $defaultLicense = 'CC BY 4.0',
        public bool $runPreEnrichment = false,
    ) {
        $this->onQueue('default');
    }

    public function uniqueId(): string
    {
        return sprintf(
            'ingest-source:%d:%s:%s',
            $this->projectId,
            $this->importerKey,
            md5(json_encode($this->sourceConfig) ?: '')
        );
    }

    public function handle(): void
    {
        $project = Project::find($this->projectId);
        if (! $project) {
            return;
        }

        $beforeMaxId = (int) (Task::where('project_id', $project->id)->max('id') ?? 0);

        // Delegate to the existing importer pipeline
        RunTaskImporter::dispatchSync($project->id, $this->importerKey, $this->sourceConfig);

        // Ensure newly ingested tasks carry normalized inherited license flags (CC0, CC BY 4.0, NC)
        $newTasks = Task::where('project_id', $project->id)
            ->where('id', '>', $beforeMaxId)
            ->get();

        foreach ($newTasks as $task) {
            $info = is_array($task->info) ? $task->info : [];
            if (empty($info['license'])) {
                $info['license'] = $this->defaultLicense;
                $task->update(['info' => $info]);
            }

            if ($this->runPreEnrichment) {
                RunPreEnrichmentJob::dispatch($task->id);
            }
        }

        SyncSearchIndexJob::dispatch($project->id);
    }
}
