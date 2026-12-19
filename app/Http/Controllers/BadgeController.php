<?php

namespace App\Http\Controllers;

use App\Models\Badge;
use App\Models\BadgeAssertion;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BadgeController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $earned = $user
            ? BadgeAssertion::with('badge')
                ->where('user_id', $user->id)
                ->latest('issued_at')
                ->get()
                ->map(fn (BadgeAssertion $assertion) => [
                    'uuid' => $assertion->uuid,
                    'badge_id' => $assertion->badge_id,
                    'name' => $assertion->badge->translated('name'),
                    'description' => $assertion->badge->translated('description'),
                    'icon' => $assertion->badge->icon,
                    'issued_at' => $assertion->issued_at->toDateString(),
                    'assertion_url' => url("/api/v1/openbadges/assertions/{$assertion->uuid}.json"),
                ])
            : [];

        return Inertia::render('Badges', [
            'badges' => Badge::orderBy('threshold_runs')->orderBy('name')->get()->map->forDisplay(),
            'earned' => $earned,
        ]);
    }
}
