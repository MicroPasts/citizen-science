<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\GeminiTextService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiAssistantController extends Controller
{
    public function draftProjectCopy(Request $request, GeminiTextService $gemini): JsonResponse
    {
        if (! $gemini->isConfigured()) {
            return response()->json([
                'message' => 'GEMINI_API_KEY is not configured.',
            ], 503);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:2000'],
            'template' => ['nullable', 'string', 'max:100'],
            'fields' => ['nullable', 'array', 'max:50'],
        ]);

        $draft = $gemini->draftProjectCopy(
            $validated['name'],
            $validated['description'],
            $validated['template'] ?? 'generic',
            is_array($validated['fields'] ?? null) ? $validated['fields'] : []
        );

        if ($draft === null) {
            return response()->json([
                'message' => 'Unable to generate draft right now.',
            ], 502);
        }

        return response()->json($draft);
    }

    public function summarizeQaConflict(Request $request, GeminiTextService $gemini): JsonResponse
    {
        if (! $gemini->isConfigured()) {
            return response()->json([
                'message' => 'GEMINI_API_KEY is not configured.',
            ], 503);
        }

        $validated = $request->validate([
            'task_id' => ['required', 'integer', 'min:1'],
            'runs' => ['required', 'array', 'min:1', 'max:50'],
        ]);

        $summary = $gemini->summarizeQaConflict((int) $validated['task_id'], $validated['runs']);

        if ($summary === null) {
            return response()->json([
                'message' => 'Unable to summarize conflict right now.',
            ], 502);
        }

        return response()->json(['summary' => $summary]);
    }
}
