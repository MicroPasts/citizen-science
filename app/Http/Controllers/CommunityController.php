<?php

namespace App\Http\Controllers;

use App\Models\Badge;
use App\Models\BadgeAssertion;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CommunityController extends Controller
{
    public function leaderboard(Request $request): Response
    {
        $leaders = DB::table('users')
            ->leftJoin('task_runs', fn ($join) => $join
                ->on('task_runs.user_id', '=', 'users.id')
                ->where('task_runs.is_calibration', false))
            ->where('users.leaderboard_opt_in', true)
            ->select(
                'users.id',
                'users.name',
                DB::raw('COUNT(task_runs.id) as runs_count'),
                DB::raw('COUNT(DISTINCT task_runs.project_id) as projects_count')
            )
            ->groupBy('users.id', 'users.name')
            ->orderByDesc('runs_count')
            ->paginate(20)
            ->withQueryString();

        $leaderIds = collect($leaders->items())->pluck('id')->all();
        $breakdownRows = $leaderIds !== []
            ? DB::table('task_runs')
                ->join('projects', 'projects.id', '=', 'task_runs.project_id')
                ->whereIn('task_runs.user_id', $leaderIds)
                ->where('task_runs.is_calibration', false)
                ->select(
                    'task_runs.user_id',
                    'projects.name as project_name',
                    'projects.short_name',
                    'projects.presenter_type',
                    'projects.presenter_config',
                    DB::raw('COUNT(task_runs.id) as runs')
                )
                ->groupBy('task_runs.user_id', 'projects.id', 'projects.name', 'projects.short_name', 'projects.presenter_type', 'projects.presenter_config')
                ->orderByDesc('runs')
                ->get()
                ->groupBy('user_id')
            : collect();

        $templateLabels = [
            'iiif_annotator' => '2D IIIF Annotation',
            'heritage_3d' => '3D / Gaussian Splat',
            'bronze_age_index' => 'Bronze Age Index',
            'middle_east_postcards' => 'Postcard Transcription',
            'horsfield' => 'Geo-Tagging & Archive',
            'text_transcription' => 'Text Transcription',
            'image_classification' => 'Image Classification',
        ];

        $leaders->setCollection(
            $leaders->getCollection()->map(function ($leader) use ($breakdownRows, $templateLabels) {
                $projects = ($breakdownRows[$leader->id] ?? collect())->map(function ($row) use ($templateLabels) {
                    $cfg = is_string($row->presenter_config) ? json_decode($row->presenter_config, true) : (array) $row->presenter_config;
                    $tpl = $row->presenter_type === 'custom_html'
                        ? 'Custom Presenter'
                        : ($templateLabels[$cfg['template'] ?? 'image_classification'] ?? 'Crowdsourcing');

                    return [
                        'name' => $row->project_name,
                        'short_name' => $row->short_name,
                        'type' => $tpl,
                        'runs' => (int) $row->runs,
                    ];
                })->values()->all();

                return [
                    'id' => $leader->id,
                    'name' => $leader->name,
                    'runs_count' => (int) $leader->runs_count,
                    'projects_count' => (int) $leader->projects_count,
                    'project_types' => array_values(array_unique(array_column($projects, 'type'))),
                    'projects' => $projects,
                ];
            })->values()
        );

        $user = $request->user();
        $myBadges = $user
            ? BadgeAssertion::with('badge')
                ->where('user_id', $user->id)
                ->latest('issued_at')
                ->get()
                ->map(fn (BadgeAssertion $a) => [
                    'uuid' => $a->uuid,
                    'name' => $a->badge->translated('name'),
                    'icon' => $a->badge->icon,
                    'description' => $a->badge->translated('description'),
                    'issued_at' => $a->issued_at->toDateString(),
                    'assertion_url' => url("/api/v1/openbadges/assertions/{$a->uuid}.json"),
                ])
            : [];

        return Inertia::render('Leaderboard', [
            'leaders' => $leaders,
            'optedIn' => (bool) ($user?->leaderboard_opt_in ?? false),
            'myBadges' => $myBadges,
            'allBadges' => Badge::orderBy('threshold_runs')->get()->map->forDisplay(),
        ]);
    }

    public function toggleOptIn(Request $request): RedirectResponse
    {
        $user = $request->user();
        $user->leaderboard_opt_in = ! $user->leaderboard_opt_in;
        $user->save();

        return back()->with(
            'success',
            $user->leaderboard_opt_in
                ? 'You have opted in to the public leaderboard.'
                : 'You have opted out of the public leaderboard.'
        );
    }

    public function analytics(): Response
    {
        $projects = Project::query()
            ->withCount([
                'tasks' => fn ($q) => $q->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
                'tasks as completed_tasks_count' => fn ($q) => $q
                    ->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true))
                    ->where('state', 'completed'),
                'taskRuns' => fn ($q) => $q->where('is_calibration', false),
                'results' => fn ($q) => $q->whereDoesntHave('task.taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
            ])
            ->latest()
            ->get()
            ->map(function (Project $p) {
                $volunteers = TaskRun::where('project_id', $p->id)
                    ->where('is_calibration', false)
                    ->whereNotNull('user_id')
                    ->distinct('user_id')
                    ->count('user_id');

                $pct = $p->tasks_count > 0
                    ? round(($p->completed_tasks_count / $p->tasks_count) * 100)
                    : 0;

                $health = match (true) {
                    $p->tasks_count === 0 => 'No Tasks',
                    $pct >= 100 => 'Completed',
                    $p->task_runs_count > 0 => 'Healthy',
                    default => 'Needs Volunteers',
                };

                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'short_name' => $p->short_name,
                    'published' => $p->published,
                    'tasks_count' => $p->tasks_count,
                    'completed_tasks_count' => $p->completed_tasks_count,
                    'task_runs_count' => $p->task_runs_count,
                    'results_count' => $p->results_count,
                    'volunteers' => $volunteers,
                    'completion_pct' => $pct,
                    'health' => $health,
                ];
            });

        // 14-day participation velocity
        $since = now()->subDays(13)->startOfDay();
        $dailyRaw = TaskRun::where('created_at', '>=', $since)
            ->where('is_calibration', false)
            ->select(DB::raw('DATE(created_at) as day'), DB::raw('COUNT(*) as runs'))
            ->groupBy('day')
            ->pluck('runs', 'day')
            ->all();

        $dailyVelocity = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = now()->subDays($i)->toDateString();
            $dailyVelocity[] = [
                'day' => $day,
                'label' => now()->subDays($i)->format('M j'),
                'runs' => (int) ($dailyRaw[$day] ?? 0),
            ];
        }

        return Inertia::render('Analytics', [
            'summary' => [
                'projects' => Project::count(),
                'tasks' => Task::whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))->count(),
                'completed_tasks' => Task::whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))->where('state', 'completed')->count(),
                'task_runs' => TaskRun::where('is_calibration', false)->count(),
                'unique_contributors' => TaskRun::where('is_calibration', false)->whereNotNull('user_id')->distinct('user_id')->count('user_id'),
                'badges_issued' => BadgeAssertion::count(),
            ],
            'dailyVelocity' => $dailyVelocity,
            'projects' => $projects,
        ]);
    }

    public function projectDashboard(Request $request, Project $project): Response
    {
        $user = $request->user();
        abort_unless($user && ($user->is_admin || $project->owner_id === $user->id), 403);

        $tasksQuery = $project->tasks()->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true));
        $tasksCount = (clone $tasksQuery)->count();
        $completedCount = (clone $tasksQuery)->where('state', 'completed')->count();
        $runsQuery = $project->taskRuns()->where('is_calibration', false);
        $runsCount = (clone $runsQuery)->count();
        $resultsCount = $project->results()->where('last_version', true)
            ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))->count();
        $annotationsCount = $project->annotations()
            ->whereDoesntHave('task.taskCalibration', fn ($q) => $q->where('is_honeypot', true))->count();
        $volunteersCount = (clone $runsQuery)->whereNotNull('user_id')->distinct('user_id')->count('user_id');
        $badgesCount = BadgeAssertion::where('project_id', $project->id)->count();

        $since = now()->subDays(13)->startOfDay();
        $dailyRaw = $project->taskRuns()
            ->where('is_calibration', false)
            ->where('created_at', '>=', $since)
            ->select(DB::raw('DATE(created_at) as day'), DB::raw('COUNT(*) as runs'))
            ->groupBy('day')
            ->pluck('runs', 'day')
            ->all();

        $dailyVelocity = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = now()->subDays($i)->toDateString();
            $dailyVelocity[] = [
                'day' => $day,
                'label' => now()->subDays($i)->format('M j'),
                'runs' => (int) ($dailyRaw[$day] ?? 0),
            ];
        }

        $topContributors = DB::table('task_runs')
            ->join('users', 'users.id', '=', 'task_runs.user_id')
            ->where('task_runs.project_id', $project->id)
            ->where('task_runs.is_calibration', false)
            ->select('users.id', 'users.name', DB::raw('COUNT(task_runs.id) as runs'))
            ->groupBy('users.id', 'users.name')
            ->orderByDesc('runs')
            ->limit(15)
            ->get();

        return Inertia::render('Projects/ProjectDashboard', [
            'project' => $project->only(['id', 'name', 'short_name', 'published', 'license', 'n_answers_default']),
            'stats' => [
                'tasks' => $tasksCount,
                'completed_tasks' => $completedCount,
                'completion_pct' => $tasksCount > 0 ? round(($completedCount / $tasksCount) * 100) : 0,
                'task_runs' => $runsCount,
                'avg_runs_per_task' => $tasksCount > 0 ? round($runsCount / $tasksCount, 2) : 0,
                'results' => $resultsCount,
                'annotations' => $annotationsCount,
                'volunteers' => $volunteersCount,
                'badges_issued' => $badgesCount,
            ],
            'dailyVelocity' => $dailyVelocity,
            'topContributors' => $topContributors,
        ]);
    }
}
