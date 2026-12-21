<?php

namespace App\Jobs;

use App\Models\WebhookDelivery;
use App\Services\WebhookDispatcher;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;
use Throwable;

class DeliverWebhookJob implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly int $deliveryId) {}

    public function handle(): void
    {
        $delivery = WebhookDelivery::with('webhook')->find($this->deliveryId);

        if (! $delivery || ! $delivery->webhook || ! $delivery->webhook->active) {
            return;
        }

        $webhook = $delivery->webhook;
        $attempts = $delivery->attempts + 1;
        $payloadJson = json_encode($delivery->payload, JSON_THROW_ON_ERROR);

        $headers = [
            'Content-Type' => 'application/json',
            'X-Webhook-Event' => $delivery->event,
            'X-Webhook-Delivery' => (string) $delivery->id,
        ];

        if (is_string($webhook->secret) && $webhook->secret !== '') {
            $headers['X-Webhook-Signature-256'] = WebhookDispatcher::signPayload($payloadJson, $webhook->secret);
        }

        try {
            $response = Http::timeout(10)
                ->withHeaders($headers)
                ->withBody($payloadJson, 'application/json')
                ->post($webhook->url);

            if ($response->successful()) {
                $delivery->update([
                    'status' => WebhookDelivery::STATUS_DELIVERED,
                    'attempts' => $attempts,
                    'response_status' => $response->status(),
                    'response_body' => mb_substr($response->body(), 0, 2000),
                    'error_message' => null,
                    'next_retry_at' => null,
                    'delivered_at' => now(),
                ]);

                return;
            }

            $this->recordFailure(
                $delivery,
                $attempts,
                $response->status(),
                mb_substr($response->body(), 0, 2000),
                'HTTP '.$response->status()
            );
        } catch (Throwable $e) {
            $this->recordFailure($delivery, $attempts, null, null, $e->getMessage());
        }
    }

    private function recordFailure(
        WebhookDelivery $delivery,
        int $attempts,
        ?int $responseStatus,
        ?string $responseBody,
        string $errorMessage
    ): void {
        $isDeadLetter = $attempts >= $delivery->max_attempts;
        $delaySeconds = 60 * (2 ** max(0, $attempts - 1));
        $nextRetryAt = $isDeadLetter ? null : now()->addSeconds($delaySeconds);

        $delivery->update([
            'status' => $isDeadLetter ? WebhookDelivery::STATUS_DEAD_LETTER : WebhookDelivery::STATUS_FAILED,
            'attempts' => $attempts,
            'response_status' => $responseStatus,
            'response_body' => $responseBody,
            'error_message' => mb_substr($errorMessage, 0, 2000),
            'next_retry_at' => $nextRetryAt,
        ]);

        if (! $isDeadLetter) {
            self::dispatch($delivery->id)->delay($nextRetryAt);
        }
    }
}
