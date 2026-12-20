<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Services\TaskScheduler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProjectController extends Controller
{
    public function index(): JsonResponse
    {
        $projects = Project::query()
            ->where('published', true)
            ->withCount([
                'tasks' => fn ($q) => $q->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
                'taskRuns' => fn ($q) => $q->where('is_calibration', false),
            ])
            ->latest()
            ->paginate(20);

        $projects->through(fn (Project $project) => $this->contributorSafeProject($project));

        return response()->json($projects);
    }

    public function show(Project $project): JsonResponse
    {
        $project->loadCount([
            'tasks' => fn ($q) => $q->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
            'taskRuns' => fn ($q) => $q->where('is_calibration', false),
        ]);

        return response()->json($this->contributorSafeProject($project));
    }

    public function newTask(Request $request, Project $project, TaskScheduler $scheduler): JsonResponse
    {
        $user = $request->user('sanctum') ?? $request->user();

        if (! $project->canBeContributedToBy($user)) {
            return response()->json(['message' => 'This project is restricted to invited contributors.'], 403);
        }

        if (! $project->allow_anonymous_contributors && ! $user) {
            return response()->json(['message' => 'Authentication required for this project.'], 401);
        }

        $offset = max(0, (int) $request->query('offset', 0));
        $task = $scheduler->nextTask($project, $user, $request->ip(), $offset);

        if (! $task) {
            return response()->json(null, 200);
        }

        return response()->json($task);
    }

    public function userProgress(Request $request, Project $project, TaskScheduler $scheduler): JsonResponse
    {
        $user = $request->user('sanctum') ?? $request->user();

        return response()->json(
            $scheduler->userProgress($project, $user, $request->ip())
        );
    }

    public function searchTasks(Request $request, Project $project, TaskScheduler $scheduler): JsonResponse
    {
        $user = $request->user('sanctum') ?? $request->user();
        abort_unless($project->canBeContributedToBy($user), 403);
        abort_if(! $project->allow_anonymous_contributors && ! $user, 401);
        abort_unless(data_get($project->info, 'task_search_enabled') === true, 404);

        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:100'],
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);
        $term = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], trim($validated['q'])).'%';

        $results = $scheduler->availableTasks($project, $user, $request->ip())
            ->where(function ($query) use ($term) {
                foreach (['title', 'description', 'place', 'text'] as $field) {
                    $query->orWhereLike("info->{$field}", $term);
                }
            })
            ->orderBy('id')
            ->paginate(12, ['id', 'info'])
            ->through(fn ($task) => [
                'id' => $task->id,
                'title' => data_get($task->info, 'title'),
                'place' => data_get($task->info, 'place'),
                'description' => data_get($task->info, 'description'),
                'text' => data_get($task->info, 'text'),
            ]);

        return response()->json($results);
    }

    public function selectTask(Request $request, Project $project, int $taskId, TaskScheduler $scheduler): JsonResponse
    {
        $user = $request->user('sanctum') ?? $request->user();
        abort_unless($project->canBeContributedToBy($user), 403);
        abort_if(! $project->allow_anonymous_contributors && ! $user, 401);
        abort_unless(data_get($project->info, 'task_search_enabled') === true, 404);

        $task = $scheduler->claimSelectedTask($project, $taskId, $user, $request->ip());

        return $task
            ? response()->json($task)
            : response()->json(['message' => 'This task is no longer available. Please choose another task.'], 409);
    }

    private function contributorSafeProject(Project $project): Project
    {
        $info = $project->info ?? [];
        unset($info['honeypots']);

        $project->setAttribute('info', $info);

        return $project;
    }
}
