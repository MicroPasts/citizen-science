<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\Request;
use League\Csv\Writer;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProjectExportController extends Controller
{
    public function tasks(Request $request, Project $project, string $format): StreamedResponse
    {
        $this->authorizeExport($request, $project);
        abort_unless(in_array($format, ['csv', 'json'], true), 404);

        $filename = "{$project->short_name}-tasks.{$format}";

        if ($format === 'json') {
            return response()->streamDownload(function () use ($project) {
                echo '[';
                $first = true;
                $project->tasks()
                    ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                    ->orderBy('id')->chunk(500, function ($tasks) use (&$first) {
                        foreach ($tasks as $task) {
                            if (! $first) {
                                echo ',';
                            }
                            $first = false;
                            echo json_encode($task->only(['id', 'state', 'n_answers', 'priority_0', 'info', 'created_at']));
                        }
                    });
                echo ']';
            }, $filename, ['Content-Type' => 'application/json']);
        }

        return response()->streamDownload(function () use ($project) {
            $csv = Writer::createFromStream(fopen('php://output', 'w'));
            $csv->insertOne(['id', 'state', 'n_answers', 'priority_0', 'info', 'created_at']);

            $project->tasks()
                ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                ->orderBy('id')->chunk(500, function ($tasks) use ($csv) {
                    foreach ($tasks as $task) {
                        $csv->insertOne([
                            $task->id,
                            $task->state,
                            $task->n_answers,
                            $task->priority_0,
                            json_encode($task->info),
                            $task->created_at?->toIso8601String(),
                        ]);
                    }
                });
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function taskRuns(Request $request, Project $project, string $format): StreamedResponse
    {
        $this->authorizeExport($request, $project);
        abort_unless(in_array($format, ['csv', 'json'], true), 404);

        $filename = "{$project->short_name}-task-runs.{$format}";

        if ($format === 'json') {
            return response()->streamDownload(function () use ($project) {
                echo '[';
                $first = true;
                $project->taskRuns()->where('is_calibration', false)->orderBy('id')->chunk(500, function ($runs) use (&$first) {
                    foreach ($runs as $run) {
                        if (! $first) {
                            echo ',';
                        }
                        $first = false;
                        echo json_encode($run->only(['id', 'task_id', 'user_id', 'info', 'finish_time', 'created_at']));
                    }
                });
                echo ']';
            }, $filename, ['Content-Type' => 'application/json']);
        }

        return response()->streamDownload(function () use ($project) {
            $csv = Writer::createFromStream(fopen('php://output', 'w'));
            $csv->insertOne(['id', 'task_id', 'user_id', 'info', 'finish_time', 'created_at']);

            $project->taskRuns()->where('is_calibration', false)->orderBy('id')->chunk(500, function ($runs) use ($csv) {
                foreach ($runs as $run) {
                    $csv->insertOne([
                        $run->id,
                        $run->task_id,
                        $run->user_id,
                        json_encode($run->info),
                        $run->finish_time?->toIso8601String(),
                        $run->created_at?->toIso8601String(),
                    ]);
                }
            });
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    public function results(Request $request, Project $project, string $format): StreamedResponse
    {
        $this->authorizeExport($request, $project);
        abort_unless(in_array($format, ['csv', 'json'], true), 404);

        $filename = "{$project->short_name}-results.{$format}";

        if ($format === 'json') {
            return response()->streamDownload(function () use ($project) {
                echo '[';
                $first = true;
                $project->results()->where('last_version', true)
                    ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                    ->orderBy('id')->chunk(500, function ($results) use (&$first) {
                        foreach ($results as $result) {
                            if (! $first) {
                                echo ',';
                            }
                            $first = false;
                            echo json_encode($result->only(['id', 'task_id', 'info', 'created_at']));
                        }
                    });
                echo ']';
            }, $filename, ['Content-Type' => 'application/json']);
        }

        return response()->streamDownload(function () use ($project) {
            $csv = Writer::createFromStream(fopen('php://output', 'w'));
            $csv->insertOne(['id', 'task_id', 'info', 'created_at']);

            $project->results()->where('last_version', true)
                ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                ->orderBy('id')->chunk(500, function ($results) use ($csv) {
                    foreach ($results as $result) {
                        $csv->insertOne([
                            $result->id,
                            $result->task_id,
                            json_encode($result->info),
                            $result->created_at?->toIso8601String(),
                        ]);
                    }
                });
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    private function authorizeExport(Request $request, Project $project): void
    {
        $user = $request->user();
        abort_unless(
            $user !== null && ($project->published || $project->owner_id === $user->id || $user->isAdmin()),
            403
        );
    }
}
