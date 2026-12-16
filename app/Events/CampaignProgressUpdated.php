<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class CampaignProgressUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public int $projectId,
        public array $delta,
    ) {}

    public function broadcastOn(): array
    {
        return [
            new Channel("campaign.{$this->projectId}"),
        ];
    }

    public function broadcastAs(): string
    {
        return 'campaign.progress';
    }

    public function broadcastWith(): array
    {
        return [
            'project_id' => $this->projectId,
            'delta' => $this->delta,
            'timestamp' => now()->toIso8601String(),
        ];
    }
}
