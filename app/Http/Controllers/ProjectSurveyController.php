<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\ProjectSurvey;
use App\Models\ProjectSurveyResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProjectSurveyController extends Controller
{
    public function update(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'title' => ['required', 'string', 'max:255'],
            'intro_text' => ['nullable', 'string', 'max:2000'],
            'milestones' => ['required', 'array', 'min:1'],
            'milestones.*' => ['integer', 'in:1,25,50,100,500'],
            'questions' => ['nullable', 'array', 'max:30'],
            'questions.*.key' => ['required', 'string', 'max:64'],
            'questions.*.label' => ['required', 'string', 'max:255'],
            'questions.*.type' => ['required', 'in:text,textarea,select,radio,scale'],
            'questions.*.options' => ['nullable', 'array'],
            'questions.*.required' => ['nullable', 'boolean'],
        ]);

        $milestones = array_values(array_unique(array_map('intval', $validated['milestones'])));
        sort($milestones);

        ProjectSurvey::updateOrCreate(
            ['project_id' => $project->id],
            [
                'enabled' => $validated['enabled'],
                'title' => $validated['title'],
                'intro_text' => $validated['intro_text'] ?? null,
                'milestones' => $milestones,
                'questions' => $validated['questions'] ?? [],
            ]
        );

        return back()->with('success', 'Project milestone survey settings saved.');
    }

    public function check(Request $request, Project $project): JsonResponse
    {
        $survey = $project->survey;
        if (! $survey || ! $survey->enabled || empty($survey->questions)) {
            return response()->json(['should_prompt' => false]);
        }

        $user = $request->user('sanctum') ?? $request->user();
        $sessionId = $request->hasSession() ? $request->session()->getId() : '';
        $sessionHash = hash('sha256', (string) ($sessionId ?: $request->ip()));

        $completedCount = DB::table('task_runs')
            ->where('project_id', $project->id)
            ->where('is_calibration', false)
            ->when(
                $user,
                fn ($q) => $q->where('user_id', $user->id),
                fn ($q) => $q->whereNull('user_id')->where('user_ip', $request->ip())
            )
            ->count();

        $milestones = $survey->milestones ?: ProjectSurvey::DEFAULT_MILESTONES;
        sort($milestones);

        $seenMilestones = ProjectSurveyResponse::where('project_id', $project->id)
            ->when(
                $user,
                fn ($q) => $q->where('user_id', $user->id),
                fn ($q) => $q->whereNull('user_id')->where('session_hash', $sessionHash)
            )
            ->pluck('milestone')
            ->all();

        // Trigger the highest reached milestone not yet answered or opted out
        $dueMilestone = null;
        foreach ($milestones as $m) {
            if ($completedCount >= (int) $m && ! in_array((int) $m, $seenMilestones, true)) {
                $dueMilestone = (int) $m;
            }
        }

        if ($dueMilestone === null) {
            return response()->json(['should_prompt' => false, 'completed_count' => $completedCount]);
        }

        return response()->json([
            'should_prompt' => true,
            'milestone' => $dueMilestone,
            'completed_count' => $completedCount,
            'survey' => [
                'title' => $survey->title,
                'intro_text' => $survey->intro_text,
                'questions' => $survey->questions,
            ],
        ]);
    }

    public function storeResponse(Request $request, Project $project): JsonResponse
    {
        $survey = $project->survey;
        abort_unless($survey && $survey->enabled, 404);

        $validated = $request->validate([
            'milestone' => ['required', 'integer', 'in:1,25,50,100,500'],
            'opted_out' => ['boolean'],
            'answers' => ['nullable', 'array'],
        ]);

        $user = $request->user('sanctum') ?? $request->user();
        $sessionId = $request->hasSession() ? $request->session()->getId() : '';
        $sessionHash = hash('sha256', (string) ($sessionId ?: $request->ip()));
        $optedOut = (bool) ($validated['opted_out'] ?? false);

        $cleanAnswers = [];
        if (! $optedOut && is_array($validated['answers'] ?? null)) {
            foreach ($validated['answers'] as $k => $v) {
                $cleanKey = preg_replace('/[^a-zA-Z0-9_\-]/', '', (string) $k);
                $cleanAnswers[$cleanKey] = is_string($v) ? mb_substr(strip_tags(trim($v)), 0, 4000) : $v;
            }
        }

        $response = ProjectSurveyResponse::create([
            'project_id' => $project->id,
            'user_id' => $user?->id,
            'session_hash' => $user ? null : $sessionHash,
            'milestone' => $validated['milestone'],
            'opted_out' => $optedOut,
            'answers' => $optedOut ? null : $cleanAnswers,
            'created_at' => now(),
        ]);

        return response()->json(['saved' => true, 'id' => $response->id], 201);
    }

    public function export(Request $request, Project $project, string $format): StreamedResponse|JsonResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $format = strtolower($format);
        abort_unless(in_array($format, ['csv', 'json'], true), 400);

        $survey = $project->survey;
        $questions = $survey?->questions ?? [];
        $questionKeys = array_values(array_filter(array_map(fn ($q) => $q['key'] ?? null, $questions)));

        $responses = ProjectSurveyResponse::with('user:id,name')
            ->where('project_id', $project->id)
            ->where('opted_out', false)
            ->orderBy('id')
            ->get();

        $filename = "{$project->short_name}-survey-responses-".now()->format('Ymd-His').".{$format}";

        if ($format === 'json') {
            return response()->json([
                'project' => $project->short_name,
                'exported_at' => now()->toIso8601String(),
                'count' => $responses->count(),
                'responses' => $responses->map(fn (ProjectSurveyResponse $r) => [
                    'id' => $r->id,
                    'contributor' => $r->user?->name ?? 'Anonymous',
                    'milestone' => $r->milestone,
                    'answers' => $r->answers ?? [],
                    'submitted_at' => $r->created_at?->toIso8601String(),
                ])->values(),
            ], 200, ['Content-Disposition' => "attachment; filename=\"{$filename}\""]);
        }

        return response()->streamDownload(function () use ($responses, $questionKeys) {
            $out = fopen('php://output', 'w');
            fputcsv($out, array_merge(['response_id', 'contributor', 'milestone', 'submitted_at'], $questionKeys));
            foreach ($responses as $r) {
                $answers = $r->answers ?? [];
                $row = [
                    $r->id,
                    $r->user?->name ?? 'Anonymous',
                    $r->milestone,
                    $r->created_at?->toIso8601String() ?? '',
                ];
                foreach ($questionKeys as $key) {
                    $val = $answers[$key] ?? '';
                    $row[] = is_array($val) ? implode('; ', $val) : (string) $val;
                }
                fputcsv($out, $row);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
