<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Badge;
use App\Models\BadgeAssertion;
use Illuminate\Http\JsonResponse;

class OpenBadgesController extends Controller
{
    public function issuer(): JsonResponse
    {
        return response()->json([
            '@context' => 'https://w3id.org/openbadges/v2',
            'type' => 'Issuer',
            'id' => url('/api/v1/openbadges/issuer.json'),
            'name' => config('app.name', 'MicroPasts'),
            'url' => url('/'),
            'email' => 'info@micropasts.org',
        ], 200, ['Content-Type' => 'application/ld+json']);
    }

    public function badgeClass(Badge $badge): JsonResponse
    {
        return response()->json(
            $badge->toOpenBadgeClass(),
            200,
            ['Content-Type' => 'application/ld+json']
        );
    }

    public function assertion(string $uuid): JsonResponse
    {
        $assertion = BadgeAssertion::with(['badge', 'user'])
            ->where('uuid', $uuid)
            ->firstOrFail();

        return response()->json(
            $assertion->toOpenBadgeAssertion(),
            200,
            ['Content-Type' => 'application/ld+json']
        );
    }
}
