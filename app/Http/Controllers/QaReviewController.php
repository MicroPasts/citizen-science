<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskCalibration;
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

        $reliability = $request->string('reliability')->toString();
        $tasks = $project->tasks()
            ->whereHas('taskRuns', fn ($q) => $q->where('is_calibration', false))
            ->when($reliability === 'low', function ($q) use ($project) {
                $q->whereHas('taskRuns', function ($runs) use ($project) {
                    $runs->where('is_calibration', false)
                        ->whereHas('user', function ($users) use ($project) {
                            $users->whereHas('reliabilities', fn ($scores) => $scores
                                ->where('project_id', $project->id)
                                ->where('score', '<', 0.75));
                        });
                });
            })
            ->with([
                'taskRuns' => fn ($q) => $q->where('is_calibration', false)
                    ->with([
                        'user:id,name,avatar_url',
                        'user.reliabilities' => fn ($scores) => $scores
                            ->where('project_id', $project->id)
                            ->select(['id', 'project_id', 'user_id', 'template_category', 'score', 'sample_count']),
                    ])->latest('id'),
                'results' => fn ($q) => $q->latest('id'),
                'taskCalibration:id,task_id,is_honeypot,schema_hash',
            ])
            ->when($reliability === 'lowest', fn ($q) => $q->orderByRaw(
                '(SELECT MIN(cr.score) FROM contributor_reliabilities cr JOIN task_runs tr ON tr.user_id = cr.user_id WHERE tr.task_id = tasks.id AND tr.is_calibration = false AND cr.project_id = ?) ASC NULLS LAST',
                [$project->id]
            ))
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString();

        $tasks->through(function (Task $task) use ($project) {
            $task->setAttribute('is_honeypot', (bool) $task->taskCalibration?->is_honeypot);
            $schema = $project->presenter_config['schema'] ?? null;
            $currentSchemaHash = is_array($schema) ? hash('sha256', json_encode($schema)) : null;
            $task->setAttribute(
                'calibration_is_stale',
                (bool) $task->taskCalibration?->is_honeypot
                    && $task->taskCalibration->schema_hash !== $currentSchemaHash
            );
            $task->taskRuns->each(function ($run) {
                $scores = $run->user?->reliabilities ?? collect();
                $matching = $scores->firstWhere('template_category', $run->template_category)
                    ?? $scores->firstWhere('template_category', '__all__');
                $run->setAttribute('reliability_score', $matching?->score);
                $run->user?->unsetRelation('reliabilities');
            });

            return $task;
        });

        return Inertia::render('Projects/QaReview', [
            'project' => $project->only(['id', 'name', 'short_name', 'logo_url', 'n_answers_default']),
            'tasks' => $tasks,
            'reliability' => $reliability,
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

    public function promote(Request $request, Project $project, Task $task): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()) && $task->project_id === $project->id, 403);

        $validated = $request->validate([
            'scorer_type' => ['required', 'in:exact_fields,text_similarity,w3c_region_iou,spatial_distance'],
            'mode' => ['required', 'in:ongoing,training'],
            'tolerance' => ['nullable', 'numeric', 'min:0', 'max:1'],
        ]);

        $result = $task->results()
            ->where('info->qa_approved', true)
            ->latest('id')
            ->first();
        abort_unless($result && is_array(data_get($result->info, 'consensus')), 422, 'The task needs a QA-approved consensus before promotion.');

        $schema = $project->presenter_config['schema'] ?? null;
        TaskCalibration::updateOrCreate(
            ['task_id' => $task->id],
            [
                'project_id' => $project->id,
                'is_honeypot' => true,
                'gold_payload' => data_get($result->info, 'consensus'),
                'scorer_type' => $validated['scorer_type'],
                'scorer_config' => array_filter([
                    'tolerance' => isset($validated['tolerance']) ? (float) $validated['tolerance'] : null,
                    'ignored_fields' => [],
                ], fn ($value) => $value !== null),
                'presenter_version' => $project->presenter_config['version'] ?? null,
                'schema_hash' => is_array($schema) ? hash('sha256', json_encode($schema)) : null,
                'mode' => $validated['mode'],
            ]
        );
        $task->update(['state' => 'ongoing']);

        return back()->with('success', "Task #{$task->id} promoted to a hidden honeypot.");
    }

    public function unpromote(Request $request, Project $project, Task $task): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()) && $task->project_id === $project->id, 403);

        $calibration = $task->taskCalibration()->where('is_honeypot', true)->first();
        abort_unless($calibration, 404);

        $calibration->delete();
        $task->update(['state' => 'ongoing', 'claimed_until' => null]);

        return back()->with('success', "Task #{$task->id} restored as a normal task. Historical calibration runs remain isolated.");
    }
}
