<?php

namespace App\Jobs;

use App\Importers\NhleImporter;
use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class ImportNhlePage implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 120;

    public int $tries = 3;

    public int $uniqueFor = 660;

    /** @param array<string, mixed> $config */
    public function __construct(
        public int $projectId,
        public array $config,
        public int $layer,
        public int $offset = 0,
    ) {
        $this->onQueue('default');
    }

    public function uniqueId(): string
    {
        return implode(':', ['nhle', $this->projectId, $this->layer, $this->offset, md5(json_encode($this->config, JSON_THROW_ON_ERROR))]);
    }

    public function handle(NhleImporter $importer): void
    {
        $maxRecords = min(
            (int) config('imports.hard_max_records'),
            (int) ($this->config['max_records'] ?? config('imports.default_max_records'))
        );
        $previouslyCreated = (int) ($this->config['imported_records'] ?? 0);
        $remaining = $maxRecords - $previouslyCreated;
        if ($remaining <= 0) {
            return;
        }
        $page = $importer->page($this->config, $this->layer, $this->offset, min(100, $remaining));
        $page['records'] = array_slice($page['records'], 0, $remaining);

        $created = DB::transaction(function () use ($page): int {
            $project = Project::whereKey($this->projectId)->lockForUpdate()->firstOrFail();
            $sourceUris = array_column($page['records'], 'source_uri');
            $existingUris = Task::where('project_id', $project->id)
                ->whereIn('source_uri', $sourceUris)
                ->pluck('source_uri')->flip()->all();
            $stageId = $project->stages()->orderBy('position')->value('id');
            $preEnrich = $project->info['pre_enrichment'] ?? [];
            $shouldEnrich = ! empty($preEnrich['gemini_htr'])
                || ! empty($preEnrich['gemini_vision_tags'])
                || ! empty($preEnrich['webhook_url']);
            $created = 0;

            foreach ($page['records'] as $record) {
                $sourceUri = $record['source_uri'];
                if (isset($existingUris[$sourceUri])) {
                    continue;
                }

                $task = Task::create([
                    'project_id' => $project->id,
                    'stage_id' => $stageId,
                    'state' => 'ongoing',
                    'n_answers' => $project->n_answers_default,
                    'priority_0' => 0.0,
                    'source_uri' => $sourceUri,
                    'license' => $record['license'] ?? $project->license ?? 'CC-BY-4.0',
                    'info' => $record,
                ]);
                if ($shouldEnrich) {
                    RunPreEnrichmentJob::dispatch($task->id)->afterCommit();
                }
                $existingUris[$sourceUri] = true;
                $created++;
            }

            return $created;
        });

        if ($created > 0) {
            Project::findOrFail($this->projectId)->broadcastTaskCountsChanged();
        }

        $importedRecords = $previouslyCreated + $created;
        $nextConfig = [...$this->config, 'imported_records' => $importedRecords];
        if ($page['more'] && $importedRecords < $maxRecords) {
            self::dispatch($this->projectId, $nextConfig, $this->layer, $this->offset + $page['count']);
        } elseif (($this->config['layer'] ?? 'all') === 'all') {
            $layers = array_keys(NhleImporter::LAYERS);
            $index = array_search($this->layer, $layers, true);
            if ($importedRecords < $maxRecords && $index !== false && isset($layers[$index + 1])) {
                self::dispatch($this->projectId, $nextConfig, $layers[$index + 1]);
            }
        }
    }
}
