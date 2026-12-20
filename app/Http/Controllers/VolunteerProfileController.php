<?php

namespace App\Http\Controllers;

use App\Models\BadgeAssertion;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class VolunteerProfileController extends Controller
{
    public function show(Request $request, User $user): Response
    {
        $viewer = $request->user();
        $isSelfOrAdmin = $viewer && ($viewer->id === $user->id || $viewer->is_admin);

        abort_unless($user->leaderboard_opt_in || $isSelfOrAdmin, 403, 'This contributor profile is private.');

        $totalRuns = DB::table('task_runs')
            ->where('user_id', $user->id)
            ->where('is_calibration', false)
            ->count();

        $projects = DB::table('task_runs')
            ->join('projects', 'projects.id', '=', 'task_runs.project_id')
            ->where('task_runs.user_id', $user->id)
            ->where('task_runs.is_calibration', false)
            ->where('projects.visibility', 'public')
            ->select(
                'projects.id',
                'projects.name',
                'projects.short_name',
                'projects.logo_url',
                DB::raw('COUNT(task_runs.id) as runs_count')
            )
            ->groupBy('projects.id', 'projects.name', 'projects.short_name', 'projects.logo_url')
            ->orderByDesc('runs_count')
            ->get();

        $badges = BadgeAssertion::with('badge')
            ->where('user_id', $user->id)
            ->latest('issued_at')
            ->get()
            ->map(fn (BadgeAssertion $a) => [
                'uuid' => $a->uuid,
                'name' => $a->badge?->translated('name') ?? 'Badge',
                'description' => $a->badge?->translated('description') ?? '',
                'image_url' => $a->badge?->icon ?? $a->badge?->image_url,
                'issued_at' => $a->issued_at?->toDateString(),
                'assertion_url' => "/api/v1/openbadges/assertions/{$a->uuid}.json",
            ]);

        return Inertia::render('Profile/Show', [
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'role' => $user->role ?? ($user->is_admin ? 'admin' : 'volunteer'),
                'avatar_url' => $user->avatar_url,
                'member_since' => $user->created_at?->format('F Y'),
                'total_runs' => $totalRuns,
                'is_public' => (bool) $user->leaderboard_opt_in,
            ],
            'projects' => $projects,
            'badges' => $badges,
        ]);
    }
}
