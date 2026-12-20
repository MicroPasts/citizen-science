<?php

namespace App\Console\Commands;

use App\Jobs\EvaluateTaskConsensusJob;
use App\Jobs\RefreshProjectStatistics;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\OpenBadgesService;
use App\Services\PresenterTemplateRegistry;
use Carbon\Carbon;
use Carbon\Exceptions\InvalidFormatException;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use JsonException;
use stdClass;

class ImportPybossaTaskRunsCommand extends Command
{
    protected $signature = 'citsci:import-task-runs
                            {project : Target project short_name or ID}
                            {file : Path to a JSON task run export}
                            {--task-map= : JSON object mapping source task IDs to target task IDs}
                            {--user-map= : JSON object mapping source user IDs to target user IDs}';

    protected $description = 'Import legacy task runs into an existing project';

    public function handle(OpenBadgesService $badges, PresenterTemplateRegistry $templates): int
    {
        $projectArg = (string) $this->argument('project');
        $project = is_numeric($projectArg)
            ? Project::find($projectArg)
            : Project::where('short_name', $projectArg)->first();

        if (! $project) {
            $this->error("Project '{$projectArg}' not found.");

            return self::FAILURE;
        }

        try {
            $runs = $this->readJson((string) $this->argument('file'));
            if (! is_array($runs)) {
                throw new InvalidArgumentException('Task runs must be a JSON array.');
            }

            $taskMap = $this->readMap($this->option('task-map'), 'task');
            $userMap = $this->readMap($this->option('user-map'), 'user');
            $tasks = $project->tasks()->get(['id', 'stage_id', 'legacy_source_id']);
            $tasksById = $tasks->keyBy('id');
            $tasksBySource = $tasks->filter(fn ($task) => $task->legacy_source_id !== null)->keyBy('legacy_source_id');

            foreach ($taskMap as $targetId) {
                if (! $tasksById->has($targetId)) {
                    throw new InvalidArgumentException("Mapped task {$targetId} does not belong to the target project.");
                }
            }

            $existingUsers = User::whereIn('id', array_values($userMap))->pluck('id')->mapWithKeys(fn ($id) => [(string) $id => true])->all();
            $seen = [];
            $rows = [];
            $anonymous = 0;
            $now = now()->utc();
            $templateSnapshot = null;
            if ($project->presenter_type !== 'custom_html') {
                $slug = $project->presenter_config['template'] ?? 'image_classification';
                $templateSnapshot = is_string($slug) ? $templates->badgeSnapshot($slug) : null;
            }

            foreach ($runs as $index => $run) {
                if (! $run instanceof stdClass || ! property_exists($run, 'info')) {
                    throw new InvalidArgumentException('Task run at index '.$index.' must be an object with an info field.');
                }
                $run = (array) $run;
                $sourceId = $this->identifier($run['id'] ?? null, 'task run ID');
                $sourceTaskId = $this->identifier($run['task_id'] ?? null, 'task ID');
                if (isset($seen[$sourceId])) {
                    throw new InvalidArgumentException("Duplicate source task run ID {$sourceId} in the file.");
                }
                $seen[$sourceId] = true;
                $task = isset($taskMap[$sourceTaskId])
                    ? $tasksById->get($taskMap[$sourceTaskId])
                    : $tasksBySource->get($sourceTaskId);
                if (! $task) {
                    throw new InvalidArgumentException("No target task mapping for source task {$sourceTaskId}.");
                }

                $userId = null;
                if (($run['user_id'] ?? null) !== null) {
                    $sourceUserId = $this->identifier($run['user_id'], 'user ID');
                    $mappedUserId = $userMap[$sourceUserId] ?? null;
                    if ($mappedUserId !== null && isset($existingUsers[$mappedUserId])) {
                        $userId = $mappedUserId;
                    }
                }
                if ($userId === null) {
                    $anonymous++;
                }

                $rows[] = [
                    'project_id' => $project->id,
                    'task_id' => $task->id,
                    'stage_id' => $task->stage_id,
                    'user_id' => $userId,
                    'legacy_source_id' => $sourceId,
                    'template_slug' => $templateSnapshot['slug'] ?? null,
                    'template_category' => $templateSnapshot['category'] ?? null,
                    'info' => json_encode($run['info'], JSON_THROW_ON_ERROR),
                    'finish_time' => $this->date($run['finish_time'] ?? null, 'finish_time'),
                    'created_at' => $this->date($run['created_at'] ?? $run['created'] ?? null, 'created_at') ?? $now,
                    'updated_at' => $now,
                ];
            }

            $result = DB::transaction(function () use ($project, $rows, $templateSnapshot): array {
                $taskIds = array_values(array_unique(array_column($rows, 'task_id')));
                sort($taskIds, SORT_NUMERIC);
                foreach (array_chunk($taskIds, 500) as $ids) {
                    $locked = Task::where('project_id', $project->id)->whereIn('id', $ids)
                        ->orderBy('id')->lockForUpdate()->get(['id']);
                    if ($locked->count() !== count($ids)) {
                        throw new InvalidArgumentException('A target task was removed during the import.');
                    }
                }

                $existing = [];
                foreach (array_chunk(array_column($rows, 'legacy_source_id'), 500) as $ids) {
                    foreach ($project->taskRuns()->whereIn('legacy_source_id', $ids)->pluck('legacy_source_id') as $id) {
                        $existing[$id] = true;
                    }
                }
                $existingTaskRunIds = [];
                if ($templateSnapshot !== null) {
                    foreach (array_chunk(array_column($rows, 'legacy_source_id'), 500) as $ids) {
                        $runsToBackfill = $project->taskRuns()
                            ->whereIn('legacy_source_id', $ids)
                            ->whereNull('template_slug')
                            ->get(['id', 'task_id']);
                        foreach ($runsToBackfill as $run) {
                            $run->update([
                                'template_slug' => $templateSnapshot['slug'],
                                'template_category' => $templateSnapshot['category'],
                            ]);
                            $existingTaskRunIds[] = $run->id;
                        }
                    }
                }
                $newRows = array_values(array_filter($rows, fn ($row) => ! isset($existing[$row['legacy_source_id']])));
                foreach (array_chunk($newRows, 500) as $chunk) {
                    TaskRun::insert($chunk);
                }

                $completed = 0;
                foreach (array_chunk($taskIds, 500) as $ids) {
                    $completed += Task::where('project_id', $project->id)
                        ->whereIn('id', $ids)
                        ->where('state', 'ongoing')
                        ->whereRaw('(select count(*) from task_runs where task_runs.task_id = tasks.id) >= tasks.n_answers')
                        ->update(['state' => 'completed', 'claimed_until' => null]);
                }

                return [
                    'imported' => count($newRows),
                    'skipped' => count($rows) - count($newRows),
                    'completed' => $completed,
                    'backfilled' => count($existingTaskRunIds),
                ];
            });
        } catch (InvalidArgumentException|JsonException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        if ($result['imported'] > 0 || $result['completed'] > 0) {
            $project->broadcastTaskCountsChanged();
        }
        $touchedTaskIds = array_values(array_unique(array_column($rows, 'task_id')));
        foreach ($touchedTaskIds as $taskId) {
            EvaluateTaskConsensusJob::dispatch($taskId);
        }
        if ($result['imported'] > 0 || $result['backfilled'] > 0) {
            foreach (array_values(array_unique(array_filter(array_column($rows, 'user_id')))) as $userId) {
                if ($user = User::find($userId)) {
                    $badges->evaluateForUser($user, $project);
                }
            }
            RefreshProjectStatistics::dispatch($project->id);
        }
        $this->info("Imported {$result['imported']} task runs; skipped {$result['skipped']} already imported; backfilled {$result['backfilled']} template snapshots. {$anonymous} source runs have no mapped existing user.");
        $this->info("Completed {$result['completed']} tasks that reached their redundancy targets.");

        return self::SUCCESS;
    }

    private function readJson(string $file): mixed
    {
        $path = is_file($file) ? $file : storage_path('app/imports/'.ltrim($file, '/'));
        if (! is_file($path) || ! is_readable($path)) {
            throw new InvalidArgumentException("Import file '{$file}' is not readable.");
        }

        $contents = file_get_contents($path);
        if ($contents === false) {
            throw new InvalidArgumentException("Could not read import file '{$file}'.");
        }

        return json_decode($contents, flags: JSON_THROW_ON_ERROR);
    }

    /** @return array<string, string> */
    private function readMap(mixed $path, string $kind): array
    {
        if ($path === null || $path === '') {
            return [];
        }

        $map = $this->readJson((string) $path);
        if (! $map instanceof stdClass) {
            throw new InvalidArgumentException("The {$kind} mapping must be a JSON object.");
        }
        $result = [];
        foreach ((array) $map as $source => $target) {
            $result[$this->identifier($source, "source {$kind} ID")] = $this->identifier($target, "target {$kind} ID");
        }

        return $result;
    }

    private function identifier(mixed $value, string $label): string
    {
        if ((! is_int($value) && ! is_string($value))
            || ! preg_match('/^[1-9][0-9]{0,18}$/D', (string) $value)
            || (strlen((string) $value) === 19 && strcmp((string) $value, '9223372036854775807') > 0)) {
            throw new InvalidArgumentException("Invalid {$label}; expected a positive integer.");
        }

        return (string) $value;
    }

    private function date(mixed $value, string $field): ?Carbon
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (! is_string($value)) {
            throw new InvalidArgumentException("Invalid {$field} timestamp.");
        }
        try {
            return Carbon::parse($value)->utc();
        } catch (InvalidFormatException) {
            throw new InvalidArgumentException("Invalid {$field} timestamp.");
        }
    }
}
