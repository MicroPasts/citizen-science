<?php

namespace App\Http\Controllers;

use App\Jobs\DeliverWebhookJob;
use App\Models\Project;
use App\Models\WebhookDelivery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookDeliveryController extends Controller
{
    public function index(Request $request, Project $project): JsonResponse
    {
        abort_unless(
            $request->user()?->isAdmin() || $project->owner_id === $request->user()?->id,
            403
        );

        $status = $request->string('status')->toString();

        $deliveries = WebhookDelivery::query()
            ->whereHas('webhook', fn ($q) => $q->where('project_id', $project->id))
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->latest('id')
            ->paginate(25);

        return response()->json($deliveries);
    }

    public function replay(Request $request, Project $project, WebhookDelivery $delivery): JsonResponse
    {
        abort_unless(
            $request->user()?->isAdmin() || $project->owner_id === $request->user()?->id,
            403
        );

        abort_unless($delivery->webhook?->project_id === $project->id, 404);

        $delivery->update([
            'status' => WebhookDelivery::STATUS_PENDING,
            'attempts' => 0,
            'next_retry_at' => null,
            'error_message' => null,
        ]);

        DeliverWebhookJob::dispatch($delivery->id);

        return response()->json([
            'message' => 'Webhook delivery queued for replay.',
            'delivery_id' => $delivery->id,
            'status' => $delivery->status,
        ]);
    }
}
