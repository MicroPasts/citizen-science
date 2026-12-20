<?php

namespace App\Jobs;

use App\Contracts\TaskPreEnricher;
use App\Importers\IiifChangeDiscoveryImporter;
use App\Importers\IiifManifestImporter;
use App\Importers\MuseumApiImporter;
use App\Importers\TaskImporter;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\RateLimited;

class RunTaskImporter implements ShouldBeEncrypted, ShouldBeUnique, ShouldQueue
{
    use Queueable;

    /**
     * Strictly less than config/queue.php redis.retry_after (180s).
     */
    public int $timeout = 120;

    public int $tries = 3;

    public int $uniqueFor = 300;

    /**
     * @param  class-string<TaskImporter>  $importerClass
     * @param  array<string, mixed>  $config
     */
    public function __construct(
        public int $projectId,
        public string $importerClass,
        public array $config,
        public ?int $nAnswers = null,
        public ?int $stageId = null,
    ) {
        $this->onQueue(match ($importerClass) {
            MuseumApiImporter::class => 'low',
            IiifManifestImporter::class, IiifChangeDiscoveryImporter::class => 'default',
            default => 'default',
        });
    }

    public function uniqueId(): string
    {
        return implode(':', [
            'import',
            $this->projectId,
            class_basename($this->importerClass),
            md5(json_encode($this->config)),
        ]);
    }

    /**
     * @return list<object>
     */
    public function middleware(): array
    {
        return match ($this->importerClass) {
            MuseumApiImporter::class => [new RateLimited('museum-api')],
            IiifManifestImporter::class, IiifChangeDiscoveryImporter::class => [new RateLimited('iiif-fetch')],
            default => [],
        };
    }

    public function handle(TaskPreEnricher $preEnricher): void
    {
        $project = Project::findOrFail($this->projectId);
        /** @var TaskImporter $importer */
        $importer = app($this->importerClass);

        $nAnswers = $this->nAnswers ?? $project->n_answers_default;
        $stageId = $this->stageId ?? $project->stages()->orderBy('position')->value('id');
        $now = now();
        $batch = [];

        // Idempotency: skip tasks whose source_uri already exists in this project
        $existingUris = Task::where('project_id', $project->id)
            ->whereNotNull('source_uri')
            ->pluck('source_uri')
            ->flip()
            ->all();

        $preEnrich = $project->info['pre_enrichment'] ?? [];
        $shouldEnrich = ! empty($preEnrich['gemini_htr'])
            || ! empty($preEnrich['gemini_vision_tags'])
            || ! empty($preEnrich['webhook_url']);

        $unannouncedTasks = 0;
        $imported = 0;
        $maxRecords = max(1, min(
            (int) config('imports.hard_max_records'),
            (int) ($this->config['max_records'] ?? config('imports.default_max_records'))
        ));
        try {
            foreach ($importer->extract($this->config) as $rawInfo) {
                if ($imported >= $maxRecords) {
                    break;
                }
                $sourceUri = isset($rawInfo['source_uri']) ? (string) $rawInfo['source_uri'] : (
                    isset($rawInfo['canvas_id']) ? (string) $rawInfo['canvas_id'] : null
                );

                if ($sourceUri && isset($existingUris[$sourceUri])) {
                    continue;
                }

                $task = Task::create([
                    'project_id' => $project->id,
                    'stage_id' => $stageId,
                    'state' => 'ongoing',
                    'n_answers' => $nAnswers,
                    'priority_0' => 0.0,
                    'source_uri' => $sourceUri,
                    'license' => $rawInfo['license'] ?? $project->license ?? 'CC-BY-4.0',
                    'info' => $rawInfo,
                ]);
                $unannouncedTasks++;
                $imported++;

                if ($unannouncedTasks >= 500) {
                    $project->broadcastTaskCountsChanged();
                    $unannouncedTasks = 0;
                }

                if ($shouldEnrich) {
                    RunPreEnrichmentJob::dispatch($task->id);
                }

                if ($sourceUri) {
                    $existingUris[$sourceUri] = true;
                }
            }
        } finally {
            if ($unannouncedTasks > 0) {
                $project->broadcastTaskCountsChanged();
            }
        }
    }
}
