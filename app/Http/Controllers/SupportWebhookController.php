<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\OpenBadgesService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SupportWebhookController extends Controller
{
    public function handle(Request $request, OpenBadgesService $badges): JsonResponse
    {
        $secret = config('services.support.webhook_secret', env('SUPPORT_WEBHOOK_SECRET'));
        if ($secret) {
            $provided = $request->header('X-Support-Secret')
                ?? $request->input('verification_token')
                ?? '';
            if (! hash_equals((string) $secret, (string) $provided)) {
                return response()->json(['error' => 'Invalid webhook secret'], 403);
            }
        }

        // Support Stripe Checkout / Payment Link payloads or generic/Ko-fi JSON
        $object = $request->input('data.object', []);
        $userId = $object['client_reference_id'] ?? $request->input('user_id');
        $email = $object['customer_details']['email']
            ?? $object['customer_email']
            ?? $request->input('email');

        $user = $userId ? User::find($userId) : ($email ? User::where('email', $email)->first() : null);
        if (! $user) {
            return response()->json(['status' => 'ignored', 'reason' => 'user_not_found'], 200);
        }

        $tier = $request->input('tier');
        if (! $tier) {
            $cents = $object['amount_total'] ?? null;
            $dollars = $cents !== null ? ((float) $cents / 100.0) : (float) $request->input('amount', 0);
            $tier = match (true) {
                $dollars >= 100 => 'patron',
                $dollars >= 30 => 'hosting',
                $dollars >= 15 => 'gemini',
                $dollars >= 5 => 'friend',
                default => 'friend',
            };
        }

        $assertion = $badges->awardSupporterBadge($user, (string) $tier);

        return response()->json([
            'status' => $assertion ? 'awarded' : 'ignored',
            'tier' => $tier,
            'user_id' => $user->id,
        ]);
    }
}
