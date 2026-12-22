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
        ]);

        $draft = $gemini->draftProjectCopy(
            $validated['name'],
            $validated['description'],
            $validated['template'] ?? 'generic'
        );

        if ($draft === null) {
            return response()->json([
                'message' => 'Unable to generate draft right now.',
            ], 502);
        }

        return response()->json($draft);
    }
}
