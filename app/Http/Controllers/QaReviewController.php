<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class QaReviewController extends Controller
{
    public function index(Request $request, Project $project): Response
    {
        $user = $request->user();
        $canReview = $project->canBeManagedBy($user) || ($user && ($user->role ?? null) === 'moderator');
        abort_unless($canReview, 403);

        $tasks = $project->tasks()
            ->has('taskRuns')
            ->with([
                'taskRuns' => fn ($q) => $q->with('user:id,name,avatar_url')->latest('id'),
                'results' => fn ($q) => $q->latest('id'),
            ])
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Projects/QaReview', [
            'project' => $project->only(['id', 'name', 'short_name', 'logo_url', 'n_answers_default']),
            'tasks' => $tasks,
        ]);
    }

    public function approve(Request $request, Project $project, Task $task): RedirectResponse
    {
        $user = $request->user();
        $canReview = $project->canBeManagedBy($user) || ($user && ($user->role ?? null) === 'moderator');
        abort_unless($canReview && $task->project_id === $project->id, 403);

        $validated = $request->validate([
            'consensus_json' => ['required', 'string'],
            'mark_completed' => ['boolean'],
        ]);

        $decoded = json_decode($validated['consensus_json'], true);
        if (! is_array($decoded)) {
            return back()->withErrors(['consensus_json' => 'Consensus payload must be a valid JSON object.']);
        }

        Result::updateOrCreate(
            ['project_id' => $project->id, 'task_id' => $task->id],
            [
                'info' => [
                    'consensus' => $decoded,
                    'qa_approved' => true,
                    'qa_approved_by' => $user->id,
                    'qa_approved_at' => now()->toIso8601String(),
                ],
                'last_run_id' => $task->taskRuns()->latest('id')->value('id'),
            ]
        );

        if ($request->boolean('mark_completed', true)) {
            $task->update(['state' => 'completed']);
        }

        return back()->with('success', "Approved consensus for Task #{$task->id}.");
    }
}
