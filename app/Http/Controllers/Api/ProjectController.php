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
            ->withCount(['tasks', 'taskRuns'])
            ->latest()
            ->paginate(20);

        return response()->json($projects);
    }

    public function show(Project $project): JsonResponse
    {
        $project->loadCount(['tasks', 'taskRuns']);

        return response()->json($project);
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
}
