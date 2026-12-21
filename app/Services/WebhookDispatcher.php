<?php

namespace App\Services;

use App\Jobs\DeliverWebhookJob;
use App\Models\Project;
use App\Models\Webhook;
use App\Models\WebhookDelivery;

class WebhookDispatcher
{
    /**
     * Dispatch a webhook event to all active project webhooks subscribed to it.
     *
     * @param  array<string, mixed>  $payload
     */
    public function dispatch(Project $project, string $event, array $payload): void
    {
        $webhooks = Webhook::query()
            ->where('project_id', $project->id)
            ->where('active', true)
            ->get();

        foreach ($webhooks as $webhook) {
            if (! $this->subscribesTo($webhook, $event)) {
                continue;
            }

            $delivery = WebhookDelivery::create([
                'webhook_id' => $webhook->id,
                'event' => $event,
                'payload' => $payload,
                'status' => WebhookDelivery::STATUS_PENDING,
                'attempts' => 0,
                'max_attempts' => 5,
            ]);

            DeliverWebhookJob::dispatch($delivery->id);
        }
    }

    /**
     * Generate an HMAC-SHA256 signature header value for a JSON payload.
     */
    public static function signPayload(string $payloadJson, string $secret): string
    {
        return 'sha256='.hash_hmac('sha256', $payloadJson, $secret);
    }

    private function subscribesTo(Webhook $webhook, string $event): bool
    {
        $events = $webhook->getAttribute('events');
        if (! is_array($events)) {
            return false;
        }

        return in_array('*', $events, true) || in_array($event, $events, true);
    }
}
