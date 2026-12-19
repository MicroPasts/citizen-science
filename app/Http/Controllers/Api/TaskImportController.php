<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ImportTasksFromCsv;
use App\Jobs\ImportTasksFromGoogle;
use App\Jobs\ImportTasksFromJson;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskImportController extends Controller
{
    public function importCsv(Request $request, Project $project): JsonResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:51200'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
        ]);

        $path = $validated['file']->store('imports');

        ImportTasksFromCsv::dispatch(
            $project->id,
            $path,
            $validated['n_answers'] ?? null,
        );

        return response()->json(['status' => 'queued', 'source' => 'csv'], 202);
    }

    public function importJson(Request $request, Project $project): JsonResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:json,txt', 'max:51200'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
        ]);

        $path = $validated['file']->store('imports');

        ImportTasksFromJson::dispatch(
            $project->id,
            $path,
            $validated['n_answers'] ?? null,
        );

        return response()->json(['status' => 'queued', 'source' => 'json'], 202);
    }

    public function importGoogle(Request $request, Project $project): JsonResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'source_type' => ['required', 'in:sheet,doc'],
            'document_id' => ['required', 'string', 'max:255'],
            'access_token' => ['nullable', 'string'],
            'gid' => ['nullable', 'string', 'max:64'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
        ]);

        ImportTasksFromGoogle::dispatch(
            $project->id,
            $validated['source_type'],
            $validated['document_id'],
            $validated['access_token'] ?? null,
            $validated['gid'] ?? null,
            $validated['n_answers'] ?? null,
        );

        return response()->json([
            'status' => 'queued',
            'source' => 'google_'.$validated['source_type'],
        ], 202);
    }
}
