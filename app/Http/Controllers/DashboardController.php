<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Services\SiteContentService;
use App\Services\SiteSettingsService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function home(Request $request, SiteSettingsService $settings, SiteContentService $content): Response
    {
        $siteSettings = $settings->all();
        if (($siteSettings['invite_only_enabled'] ?? false) && ! $request->user()) {
            $request->attributes->set('metadata_route', 'closed-beta');

            return Inertia::render('ClosedBetaHome', [
                'inviteOnlyMessage' => (string) ($siteSettings['invite_only_message'] ?? ''),
            ]);
        }

        $search = trim((string) $request->query('search', ''));
        $type = trim((string) $request->query('type', ''));
        $license = trim((string) $request->query('license', ''));
        $sort = trim((string) $request->query('sort', 'latest'));

        $query = Project::query()
            ->where('visibility', 'public')
            ->where('featured', true)
            ->with('owner:id,name')
            ->withCount([
                'tasks' => fn ($q) => $q->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
                'taskRuns' => fn ($q) => $q->where('is_calibration', false),
            ]);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'ilike', "%{$search}%")
                    ->orWhere('description', 'ilike', "%{$search}%");
            });
        }

        if ($type !== '') {
            if ($type === 'custom_html') {
                $query->where('presenter_type', 'custom_html');
            } else {
                $query->where('presenter_type', 'react')
                    ->whereRaw("presenter_config->>'template' = ?", [$type]);
            }
        }

        if ($license !== '') {
            $query->where('license', $license);
        }

        match ($sort) {
            'most_active' => $query->orderByDesc('task_runs_count')->orderByDesc('id'),
            'most_tasks' => $query->orderByDesc('tasks_count')->orderByDesc('id'),
            default => $query->latest(),
        };

        $projects = $query->paginate(6)->withQueryString();

        return Inertia::render('Home', [
            'projects' => $projects,
            'filters' => [
                'search' => $search,
                'type' => $type,
                'license' => $license,
                'sort' => $sort,
            ],
            'homeContent' => $content->for(app()->getLocale()),
        ]);
    }

    public function index(Request $request): Response
    {
        $userId = $request->user()->id;

        $projects = Project::query()
            ->where(function ($q) use ($userId) {
                $q->where('owner_id', $userId)
                    ->orWhereHas('collaborators', fn ($c) => $c->where('users.id', $userId));
            })
            ->withCount([
                'tasks' => fn ($q) => $q->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
                'tasks as completed_tasks_count' => fn ($q) => $q
                    ->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true))
                    ->where('state', 'completed'),
                'taskRuns' => fn ($q) => $q->where('is_calibration', false),
            ])
            ->latest()
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Dashboard', [
            'projects' => $projects,
        ]);
    }
}
