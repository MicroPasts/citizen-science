<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use App\Models\Project;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClassroomController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $owned = Classroom::where('owner_id', $user->id)
            ->with('project:id,name,short_name')
            ->withCount('members')
            ->latest()
            ->paginate(20, ['*'], 'owned_page')
            ->withQueryString();

        $joined = Classroom::whereHas('members', fn ($q) => $q->where('users.id', $user->id))
            ->with(['project:id,name,short_name', 'owner:id,name'])
            ->withCount('members')
            ->latest()
            ->paginate(20, ['*'], 'joined_page')
            ->withQueryString();

        $availableProjects = Project::where('visibility', 'public')
            ->orWhere('owner_id', $user->id)
            ->orderBy('name')
            ->get(['id', 'name', 'short_name']);

        return Inertia::render('Classrooms/Index', [
            'ownedClassrooms' => $owned,
            'joinedClassrooms' => $joined,
            'projects' => $availableProjects,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'name' => ['required', 'string', 'max:255'],
            'institution' => ['nullable', 'string', 'max:255'],
            'target_tasks' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        $classroom = Classroom::create([
            ...$validated,
            'owner_id' => $request->user()->id,
            'join_code' => Str::upper(Str::random(8)),
        ]);

        return redirect()
            ->route('classrooms.show', $classroom)
            ->with('success', "Classroom created! Share join code {$classroom->join_code} with your students.");
    }

    public function join(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'join_code' => ['required', 'string', 'max:16'],
        ]);

        $classroom = Classroom::where('join_code', strtoupper(trim($validated['join_code'])))->first();
        if (! $classroom) {
            return back()->withErrors(['join_code' => 'No classroom found with that join code.']);
        }

        $classroom->members()->syncWithoutDetaching([$request->user()->id]);

        return redirect()
            ->route('classrooms.show', $classroom)
            ->with('success', "Joined {$classroom->name}!");
    }

    public function show(Request $request, Classroom $classroom): Response
    {
        $user = $request->user();
        $isOwner = $classroom->owner_id === $user->id || $user->is_admin;
        $isMember = $classroom->members()->where('users.id', $user->id)->exists();
        abort_unless($isOwner || $isMember, 403);

        $classroom->load(['project:id,name,short_name', 'owner:id,name']);

        $members = $classroom->members()
            ->select(['users.id', 'users.name', 'users.email', 'users.avatar_url'])
            ->get();

        $memberIds = $members->pluck('id')->all();
        $runCounts = DB::table('task_runs')
            ->where('is_calibration', false)
            ->where('project_id', $classroom->project_id)
            ->whereIn('user_id', $memberIds)
            ->select('user_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('user_id')
            ->pluck('cnt', 'user_id');

        $roster = $members->map(function ($m) use ($runCounts, $classroom) {
            $done = (int) ($runCounts[$m->id] ?? 0);
            $pct = $classroom->target_tasks > 0
                ? min(100, (int) round(($done / $classroom->target_tasks) * 100))
                : 0;

            return [
                'id' => $m->id,
                'name' => $m->name,
                'email' => $m->email,
                'avatar_url' => $m->avatar_url,
                'completed_tasks' => $done,
                'target_tasks' => $classroom->target_tasks,
                'pct' => $pct,
                'goal_met' => $done >= $classroom->target_tasks,
            ];
        })->sortByDesc('completed_tasks')->values();

        return Inertia::render('Classrooms/Show', [
            'classroom' => $classroom,
            'isOwner' => $isOwner,
            'roster' => $roster,
        ]);
    }

    public function exportCsv(Request $request, Classroom $classroom): StreamedResponse
    {
        $user = $request->user();
        abort_unless($classroom->owner_id === $user->id || $user->is_admin, 403);

        $members = $classroom->members()->select(['users.id', 'users.name', 'users.email'])->get();
        $runCounts = DB::table('task_runs')
            ->where('is_calibration', false)
            ->where('project_id', $classroom->project_id)
            ->whereIn('user_id', $members->pluck('id'))
            ->select('user_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('user_id')
            ->pluck('cnt', 'user_id');

        $filename = Str::slug($classroom->name).'-participation-'.now()->format('Ymd').'.csv';

        return response()->streamDownload(function () use ($members, $runCounts, $classroom) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['student_name', 'email', 'completed_tasks', 'target_tasks', 'goal_met']);
            foreach ($members as $m) {
                $done = (int) ($runCounts[$m->id] ?? 0);
                fputcsv($out, [
                    $m->name,
                    $m->email,
                    $done,
                    $classroom->target_tasks,
                    $done >= $classroom->target_tasks ? 'YES' : 'NO',
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
