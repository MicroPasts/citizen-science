<?php

namespace App\Services;

use App\Jobs\EvaluateTaskConsensusJob;
use App\Jobs\RefreshProjectStatistics;
use App\Jobs\ScoreCalibrationRun;
use App\Models\Annotation;
use App\Models\Project;
use App\Models\Result;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use Clickbar\Magellan\Data\Geometries\Point;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class TaskScheduler
{
    public function __construct(
        private TaskClaimService $claims,
        private OpenBadgesService $badges,
        private PresenterTemplateRegistry $templates,
    ) {}

    /**
     * Fetch the next available ongoing task for a contributor,
     * excluding tasks they have already completed and preferring unclaimed tasks.
     */
    public function nextTask(Project $project, ?User $user, ?string $userIp, int $offset = 0): ?Task
    {
        $task = $this->shouldInjectHoneypot($project, $user)
            ? $this->availableHoneypots($project, $user, $userIp)
                ->orderByRaw('CASE WHEN claimed_until IS NULL OR claimed_until < ? THEN 0 ELSE 1 END', [now()])
                ->orderBy('id')
                ->first()
            : null;

        if (! $task) {
            $baseQuery = $this->availableTasks($project, $user, $userIp)
                ->orderByDesc('priority_0')
                ->orderBy('id');

            $task = (clone $baseQuery)
                ->where(function ($q) {
                    $q->whereNull('claimed_until')->orWhere('claimed_until', '<', now());
                })
                ->offset($offset)
                ->first()
                ?? $baseQuery->offset($offset)->first();
        }

        if ($task) {
            $claimer = $user ? "user:{$user->id}" : 'ip:'.($userIp ?? 'anon');
            if (! $this->claims->acquire($task, $claimer)) {
                return null;
            }
        }

        return $task;
    }

    public function availableTasks(Project $project, ?User $user, ?string $userIp): Builder
    {
        return Task::query()
            ->where('project_id', $project->id)
            ->where('state', 'ongoing')
            ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
            ->whereDoesntHave('taskRuns', function ($query) use ($user, $userIp) {
                if ($user) {
                    $query->where('user_id', $user->id);
                } elseif ($userIp) {
                    $query->whereNull('user_id')->where('user_ip', $userIp);
                }
            });
    }

    public function availableHoneypots(Project $project, ?User $user, ?string $userIp): Builder
    {
        return Task::query()
            ->where('project_id', $project->id)
            ->where('state', 'ongoing')
            ->whereHas('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
            ->whereDoesntHave('taskRuns', function ($query) use ($user, $userIp) {
                if ($user) {
                    $query->where('user_id', $user->id);
                } elseif ($userIp) {
                    $query->whereNull('user_id')->where('user_ip', $userIp);
                }
            });
    }

    public function claimSelectedTask(Project $project, int $taskId, ?User $user, ?string $userIp): ?Task
    {
        return DB::transaction(function () use ($project, $taskId, $user, $userIp) {
            $task = $this->availableTasks($project, $user, $userIp)
                ->whereKey($taskId)
                ->lockForUpdate()
                ->first();

            if (! $task) {
                return null;
            }

            if (! $this->availableTasks($project, $user, $userIp)->whereKey($taskId)->exists()) {
                return null;
            }

            $claimer = $user ? "user:{$user->id}" : 'ip:'.($userIp ?? 'anon');

            return $this->claims->acquire($task, $claimer, allowExistingOwner: true) ? $task : null;
        });
    }

    /**
     * Record a TaskRun and complete the Task (creating a Result)
     * once the required redundancy (n_answers) is reached.
     */
    public function submitRun(
        Project $project,
        Task $task,
        array $info,
        ?User $user,
        ?string $userIp
    ): TaskRun {
        return DB::transaction(function () use ($project, $task, $info, $user, $userIp) {
            $lockedTask = Task::whereKey($task->id)->lockForUpdate()->firstOrFail();
            $isCalibration = $lockedTask->taskCalibration()
                ->where('is_honeypot', true)
                ->exists();
            if ($lockedTask->state !== 'ongoing' && ! $isCalibration) {
                throw ValidationException::withMessages(['task_id' => 'This task is no longer accepting contributions.']);
            }

            if ($isCalibration) {
                $duplicate = $lockedTask->taskRuns()
                    ->when(
                        $user,
                        fn ($q) => $q->where('user_id', $user->id),
                        fn ($q) => $q->whereNull('user_id')->where('user_ip', $userIp)
                    )
                    ->exists();

                if ($duplicate) {
                    throw ValidationException::withMessages(['task_id' => 'This calibration task has already been submitted.']);
                }
            }

            $geom = $this->extractPoint($info);
            $templateSlug = null;
            $templateCategory = null;
            if ($project->presenter_type !== 'custom_html') {
                $slug = $project->presenter_config['template'] ?? 'image_classification';
                $template = is_string($slug) ? $this->templates->badgeSnapshot($slug) : null;
                if ($template) {
                    $templateSlug = $template['slug'];
                    $templateCategory = $template['category'];
                } else {
                    Log::warning('Contribution has no recognized presenter template for badge tracking.', ['project_id' => $project->id]);
                }
            }

            $taskRun = TaskRun::create([
                'project_id' => $project->id,
                'stage_id' => $lockedTask->stage_id,
                'task_id' => $lockedTask->id,
                'user_id' => $user?->id,
                'user_ip' => $user ? null : $userIp,
                'info' => $info,
                'geom' => $geom,
                'finish_time' => now(),
                'template_slug' => $templateSlug,
                'template_category' => $templateCategory,
                'is_calibration' => $isCalibration,
            ]);

            if (! $isCalibration) {
                Annotation::create([
                    'project_id' => $project->id,
                    'stage_id' => $lockedTask->stage_id,
                    'task_id' => $lockedTask->id,
                    'task_run_id' => $taskRun->id,
                    'user_id' => $user?->id,
                    'annotation_type' => $geom ? 'georeference_gcp' : 'w3c_2d',
                    'target_uri' => $lockedTask->source_uri ?? ($lockedTask->info['canvas_id'] ?? $lockedTask->info['image_url'] ?? null),
                    'body' => $info,
                    'target' => [
                        'source' => $lockedTask->source_uri ?? ($lockedTask->info['image_url'] ?? null),
                    ],
                    'geom' => $geom,
                    'is_consensus' => false,
                ]);

                $runCount = $lockedTask->taskRuns()->where('is_calibration', false)->count();
                if ($lockedTask->state !== 'completed' && $runCount >= $lockedTask->n_answers) {
                    $lockedTask->update(['state' => 'completed']);
                    EvaluateTaskConsensusJob::dispatch($lockedTask->id);
                }

                if ($user) {
                    $this->badges->evaluateForUser($user, $project);
                }
                DB::afterCommit(fn () => RefreshProjectStatistics::dispatch($project->id)->delay(now()->addSeconds(5)));
            } else {
                DB::afterCommit(fn () => ScoreCalibrationRun::dispatch($taskRun->id));
            }

            $this->claims->release($lockedTask);

            return $taskRun;
        });
    }

    private function extractPoint(array $info): ?Point
    {
        $lat = $info['location']['lat'] ?? $info['lat'] ?? null;
        $lon = $info['location']['lon'] ?? $info['lon'] ?? null;

        if (is_numeric($lat) && is_numeric($lon)) {
            $latF = (float) $lat;
            $lonF = (float) $lon;
            if ($latF >= -90 && $latF <= 90 && $lonF >= -180 && $lonF <= 180) {
                return Point::makeGeodetic($latF, $lonF);
            }
        }

        return null;
    }

    /**
     * Return contributor progress for a project.
     */
    public function userProgress(Project $project, ?User $user, ?string $userIp): array
    {
        $total = $project->tasks()
            ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
            ->count();

        $done = TaskRun::query()
            ->where('project_id', $project->id)
            ->where('is_calibration', false)
            ->when(
                $user,
                fn ($q) => $q->where('user_id', $user->id),
                fn ($q) => $q->whereNull('user_id')->where('user_ip', $userIp)
            )
            ->distinct('task_id')
            ->count('task_id');

        return [
            'done' => $done,
            'total' => $total,
        ];
    }

    private function shouldInjectHoneypot(Project $project, ?User $user): bool
    {
        $settings = data_get($project->info, 'honeypots', []);
        if (! $user || data_get($settings, 'enabled') !== true) {
            return false;
        }

        $submitted = TaskRun::where('project_id', $project->id)
            ->where('user_id', $user->id);
        $honeypotCount = (clone $submitted)->where('is_calibration', true)->count();
        $max = max(0, (int) data_get($settings, 'max_per_user', 20));
        if ($honeypotCount >= $max) {
            return false;
        }

        $realCount = (clone $submitted)->where('is_calibration', false)->count();
        $initialWindow = max(1, (int) data_get($settings, 'initial_window', 5));
        if ($realCount < $initialWindow && $honeypotCount === 0) {
            return $realCount === (($user->id + $project->id) % $initialWindow);
        }

        $verified = DB::table('contributor_reliabilities')
            ->where('project_id', $project->id)
            ->where('user_id', $user->id)
            ->where('score', '>=', 0.8)
            ->exists();
        if ($verified) {
            return false;
        }

        $rate = max(0.0, min(1.0, (float) data_get($settings, 'ongoing_rate', 0.05)));
        $bucket = crc32("honeypot:{$project->id}:{$user->id}:{$realCount}:{$honeypotCount}") / 4294967295;

        return $bucket < $rate;
    }
}
