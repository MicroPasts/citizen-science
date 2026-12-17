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
            $defaultPath = storage_path('app/imports/' . ltrim($file, '/'));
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
        if (! is_array($items)) {
            $this->error('Invalid JSON file: expected an array of PyBossa task objects.');

            return self::FAILURE;
        }

        $state = (string) $this->option('state');
        if (! in_array($state, ['ongoing', 'completed'], true)) {
            $this->error("Invalid --state '{$state}'. Use 'ongoing' or 'completed'.");

            return self::FAILURE;
        }

        $limit = (int) $this->option('limit');
        if ($limit > 0) {
            $items = array_slice($items, 0, $limit);
        }

        if ($this->option('truncate')) {
            $deleted = Task::where('project_id', $project->id)->delete();
            $this->info("Deleted {$deleted} existing tasks from {$project->short_name}.");
        }

        $imported = 0;
        DB::transaction(function () use ($items, $project, $state, &$imported) {
            foreach ($items as $item) {
                if (! is_array($item) || ! isset($item['info']) || ! is_array($item['info'])) {
                    continue;
                }

                Task::create([
                    'project_id' => $project->id,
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

        $this->info("Imported {$imported} tasks into '{$project->name}' ({$project->short_name}) with state '{$state}'.");

        return self::SUCCESS;
    }
}
