<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Task;
use App\Services\TaskScheduler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskRunController extends Controller
{
    public function store(Request $request, TaskScheduler $scheduler): JsonResponse
    {
        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'task_id' => ['required', 'integer', 'exists:tasks,id'],
            'info' => ['required', 'array'],
        ]);

        $project = Project::findOrFail($validated['project_id']);
        $user = $request->user('sanctum') ?? $request->user();

        if (! $project->allow_anonymous_contributors && ! $user) {
            return response()->json(['message' => 'Authentication required for this project.'], 401);
        }

        $task = Task::where('project_id', $project->id)
            ->findOrFail($validated['task_id']);

        $taskRun = $scheduler->submitRun(
            $project,
            $task,
            $validated['info'],
            $user,
            $request->ip()
        );

        return response()->json($taskRun, 201);
    }
}
