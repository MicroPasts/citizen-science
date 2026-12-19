<?php

namespace App\Console\Commands;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ImportPybossaTasksCommand extends Command
{
    protected $signature = 'citsci:import-tasks
                            {project : Target project short_name or ID}
                            {file : Path to PyBossa JSON task export}
                            {--state=ongoing : Task state to assign (ongoing or completed)}
                            {--limit=0 : Maximum number of tasks to import (0 = all)}
                            {--truncate : Delete existing tasks on the target project before importing}';

    protected $description = 'Import tasks from a legacy PyBossa JSON export into a project';

    public function handle(): int
    {
        $projectArg = (string) $this->argument('project');
        $project = is_numeric($projectArg)
            ? Project::find((int) $projectArg)
            : Project::where('short_name', $projectArg)->first();

        if (! $project) {
            $this->error("Project '{$projectArg}' not found.");

            return self::FAILURE;
        }

        $file = (string) $this->argument('file');
        if (! is_file($file)) {
            $defaultPath = storage_path('app/imports/'.ltrim($file, '/'));
            if (is_file($defaultPath)) {
                $file = $defaultPath;
            }
        }

        if (! is_file($file)) {
            $this->error("File '{$file}' does not exist (also checked storage/app/imports/).");

            return self::FAILURE;
        }

        $raw = file_get_contents($file);
        $items = json_decode((string) $raw, true);
        if (! is_array($items) || ! array_is_list($items)) {
            $this->error('Invalid JSON file: expected an array of PyBossa task objects.');

            return self::FAILURE;
        }

        $state = (string) $this->option('state');
        if (! in_array($state, ['ongoing', 'completed'], true)) {
            $this->error("Invalid --state '{$state}'. Use 'ongoing' or 'completed'.");

            return self::FAILURE;
        }

        foreach ($items as $item) {
            if (is_array($item) && array_key_exists('task_id', $item)) {
                $this->error('This file contains task runs, not tasks. Use citsci:import-task-runs instead.');

                return self::FAILURE;
            }
        }

        $limit = (int) $this->option('limit');
        if ($limit > 0) {
            $items = array_slice($items, 0, $limit);
        }

        $sourceIds = [];
        foreach ($items as $item) {
            if ($this->option('truncate') && (! is_array($item) || ! isset($item['info']) || ! is_array($item['info']))) {
                $this->error('Cannot truncate: every task must have an info object or array.');

                return self::FAILURE;
            }
            if (is_array($item) && isset($item['info']) && is_array($item['info']) && isset($item['id'])
                && ((! is_int($item['id']) && ! is_string($item['id']))
                    || ! preg_match('/^[1-9][0-9]{0,18}$/D', (string) $item['id'])
                    || (strlen((string) $item['id']) === 19 && strcmp((string) $item['id'], '9223372036854775807') > 0))) {
                $this->error('Invalid source task ID; expected a positive integer.');

                return self::FAILURE;
            }
            if (is_array($item) && isset($item['info']) && is_array($item['info']) && isset($item['id'])) {
                $sourceId = (string) $item['id'];
                if (isset($sourceIds[$sourceId])) {
                    $this->error("Duplicate source task ID {$sourceId} in the file.");

                    return self::FAILURE;
                }
                $sourceIds[$sourceId] = true;
            }
        }

        if (! $this->option('truncate')) {
            foreach (array_chunk(array_keys($sourceIds), 500) as $ids) {
                $existingId = $project->tasks()->whereIn('legacy_source_id', $ids)->value('legacy_source_id');
                if ($existingId !== null) {
                    $this->error("Source task ID {$existingId} has already been imported into this project.");

                    return self::FAILURE;
                }
            }
        }

        $imported = 0;
        $deleted = 0;
        DB::transaction(function () use ($items, $project, $state, &$imported, &$deleted) {
            if ($this->option('truncate')) {
                $deleted = Task::where('project_id', $project->id)->delete();
            }

            foreach ($items as $item) {
                if (! is_array($item) || ! isset($item['info']) || ! is_array($item['info'])) {
                    continue;
                }

                Task::create([
                    'project_id' => $project->id,
                    'legacy_source_id' => isset($item['id']) ? (string) $item['id'] : null,
                    'info' => $item['info'],
                    'n_answers' => (int) ($item['n_answers'] ?? $project->n_answers_default ?? 3),
                    'quorum' => (int) ($item['quorum'] ?? 0),
                    'calibration' => (int) ($item['calibration'] ?? 0),
                    'priority_0' => (float) ($item['priority_0'] ?? 0.0),
                    'state' => $state,
                ]);

                $imported++;
            }
        });

        if ($imported > 0 || $deleted > 0) {
            $project->broadcastTaskCountsChanged();
        }

        if ($this->option('truncate')) {
            $this->info("Deleted {$deleted} existing tasks from {$project->short_name}.");
        }
        $this->info("Imported {$imported} tasks into '{$project->name}' ({$project->short_name}) with state '{$state}'.");

        return self::SUCCESS;
    }
}
