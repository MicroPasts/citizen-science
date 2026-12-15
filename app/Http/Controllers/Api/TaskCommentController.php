<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskComment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskCommentController extends Controller
{
    public function index(Task $task): JsonResponse
    {
        $comments = TaskComment::where('task_id', $task->id)
            ->latest()
            ->limit(50)
            ->get(['id', 'author_name', 'body', 'created_at']);

        return response()->json($comments);
    }

    public function store(Request $request, Task $task): JsonResponse
    {
        $validated = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $user = $request->user('sanctum') ?? $request->user();

        $comment = TaskComment::create([
            'project_id' => $task->project_id,
            'task_id' => $task->id,
            'user_id' => $user?->id,
            'author_name' => $user?->name ?? 'Anonymous Volunteer',
            'body' => $validated['body'],
        ]);

        return response()->json($comment->only(['id', 'author_name', 'body', 'created_at']), 201);
    }
}
