<?php

namespace Tests\Feature;

use App\Jobs\DeliverWebhookJob;
use App\Models\Project;
use App\Models\User;
use App\Models\Webhook;
use App\Models\WebhookDelivery;
use App\Services\WebhookDispatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class WebhookDeliveryTest extends TestCase
{
    use RefreshDatabase;

    public function test_dispatcher_creates_delivery_and_job_delivers_with_hmac_signature(): void
    {
        Http::fake([
            'https://example.org/hook' => Http::response(['ok' => true], 200),
        ]);

        $owner = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $owner->id]);
        $webhook = Webhook::create([
            'project_id' => $project->id,
            'url' => 'https://example.org/hook',
            'secret' => 'top-secret',
            'events' => ['task_run.created'],
            'active' => true,
        ]);

        (new WebhookDispatcher)->dispatch($project, 'task_run.created', ['task_id' => 42]);

        $delivery = WebhookDelivery::where('webhook_id', $webhook->id)->firstOrFail();
        $this->assertSame(WebhookDelivery::STATUS_DELIVERED, $delivery->status);
        $this->assertSame(200, $delivery->response_status);
        $this->assertSame(1, $delivery->attempts);
        $this->assertNotNull($delivery->delivered_at);

        Http::assertSent(function ($request) {
            $expected = WebhookDispatcher::signPayload($request->body(), 'top-secret');

            return $request->hasHeader('X-Webhook-Signature-256', $expected)
                && $request->hasHeader('X-Webhook-Event', 'task_run.created');
        });
    }

    public function test_failed_delivery_transitions_to_dead_letter_after_max_attempts_and_can_be_replayed(): void
    {
        Queue::fake();
        Http::fake([
            'https://example.org/fail' => Http::response('Server Error', 500),
        ]);

        $owner = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $owner->id]);
        $webhook = Webhook::create([
            'project_id' => $project->id,
            'url' => 'https://example.org/fail',
            'secret' => null,
            'events' => ['*'],
            'active' => true,
        ]);

        $delivery = WebhookDelivery::create([
            'webhook_id' => $webhook->id,
            'event' => 'task.completed',
            'payload' => ['task_id' => 7],
            'status' => WebhookDelivery::STATUS_FAILED,
            'attempts' => 4,
            'max_attempts' => 5,
        ]);

        (new DeliverWebhookJob($delivery->id))->handle();

        $delivery->refresh();
        $this->assertSame(WebhookDelivery::STATUS_DEAD_LETTER, $delivery->status);
        $this->assertSame(5, $delivery->attempts);
        $this->assertNull($delivery->next_retry_at);

        $this->actingAs($owner, 'sanctum')
            ->postJson("/api/v1/projects/{$project->short_name}/webhook-deliveries/{$delivery->id}/replay")
            ->assertOk()
            ->assertJsonPath('status', WebhookDelivery::STATUS_PENDING);

        Queue::assertPushed(DeliverWebhookJob::class);
    }
}
