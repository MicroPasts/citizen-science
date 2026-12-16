<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * GDPR-compliant Mailchimp Marketing API v3 synchronization.
 *
 * Uses double opt-in ("pending") by default on subscribe and immediately
 * sets member status to "unsubscribed" when consent is withdrawn.
 */
class MailchimpSyncService
{
    public const CONSENT_TEXT = 'I would like to receive occasional email updates about new citizen science projects, research findings, and community news. I understand I can withdraw my consent and unsubscribe at any time in my account settings.';

    public function isConfigured(): bool
    {
        return ! empty(config('services.mailchimp.api_key'))
            && ! empty(config('services.mailchimp.list_id'));
    }

    /**
     * Record explicit GDPR consent (or withdrawal) on the User model and sync to Mailchimp.
     */
    public function updateUserConsent(User $user, bool $optIn, string $source, ?string $ipAddress = null): void
    {
        if ($optIn) {
            $user->forceFill([
                'marketing_opt_in' => true,
                'marketing_opt_in_at' => now(),
                'marketing_opt_in_ip' => $ipAddress,
                'marketing_opt_in_source' => $source,
                'marketing_consent_text' => self::CONSENT_TEXT,
                'marketing_unsubscribed_at' => null,
            ])->save();
        } else {
            $user->forceFill([
                'marketing_opt_in' => false,
                'marketing_unsubscribed_at' => now(),
            ])->save();
        }

        $this->syncMember($user, $optIn);
    }

    public function syncMember(User $user, bool $optIn): bool
    {
        if (! $this->isConfigured()) {
            return false;
        }

        $apiKey = (string) config('services.mailchimp.api_key');
        $listId = (string) config('services.mailchimp.list_id');
        $prefix = (string) (config('services.mailchimp.server_prefix') ?: $this->extractPrefixFromKey($apiKey));

        if ($prefix === '') {
            Log::warning('Mailchimp sync skipped: could not determine server prefix.');

            return false;
        }

        $subscriberHash = md5(strtolower(trim($user->email)));
        $doubleOptIn = (bool) config('services.mailchimp.double_opt_in', true);

        $status = $optIn
            ? ($doubleOptIn ? 'pending' : 'subscribed')
            : 'unsubscribed';

        $nameParts = preg_split('/\s+/', trim((string) $user->name), 2) ?: [];
        $payload = [
            'email_address' => strtolower(trim($user->email)),
            'status_if_new' => $status,
            'status' => $status,
            'merge_fields' => [
                'FNAME' => $nameParts[0] ?? '',
                'LNAME' => $nameParts[1] ?? '',
            ],
        ];

        if ($optIn && $user->marketing_opt_in_ip) {
            $payload['ip_opt'] = $user->marketing_opt_in_ip;
            $payload['timestamp_opt'] = ($user->marketing_opt_in_at ?? now())->toIso8601String();
        }

        try {
            $response = Http::timeout(8)
                ->withBasicAuth('anystring', $apiKey)
                ->acceptJson()
                ->put("https://{$prefix}.api.mailchimp.com/3.0/lists/{$listId}/members/{$subscriberHash}", $payload);

            if (! $response->successful()) {
                Log::warning('Mailchimp member sync failed', [
                    'user_id' => $user->id,
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::warning('Mailchimp member sync exception', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);

            return false;
        }
    }

    private function extractPrefixFromKey(string $apiKey): string
    {
        if (str_contains($apiKey, '-')) {
            return substr($apiKey, strrpos($apiKey, '-') + 1);
        }

        return '';
    }
}
