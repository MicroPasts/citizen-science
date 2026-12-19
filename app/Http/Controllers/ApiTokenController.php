<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ApiTokenController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()->is_active, 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        $token = $request->user()->createToken($validated['name'], ['*'], now()->addDays(90));

        return response()->json([
            'token' => $token->plainTextToken,
            'id' => $token->accessToken->id,
            'name' => $token->accessToken->name,
            'created_at' => $token->accessToken->created_at,
            'expires_at' => $token->accessToken->expires_at,
            'last_used_at' => null,
        ], 201)->header('Cache-Control', 'private, no-store');
    }

    public function destroy(Request $request, int $token): Response
    {
        $request->user()->tokens()->whereKey($token)->firstOrFail()->delete();

        return response()->noContent();
    }
}
