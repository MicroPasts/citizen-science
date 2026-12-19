<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

class ProjectListChanged implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable;

    public string $queue = 'critical';

    /**
     * @param  list<int>  $ownerIds
     */
    public function __construct(
        private array $ownerIds,
        private bool $public,
        private ?int $projectId = null,
    ) {}

    public function broadcastOn(): array
    {
        $channels = array_map(fn (int $id) => new PrivateChannel("project-owner.{$id}"), $this->ownerIds);

        if ($this->public) {
            $channels[] = new Channel('projects');
        }

        if ($this->projectId !== null) {
            $channels[] = new PrivateChannel("project-tasks.{$this->projectId}");
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'projects.changed';
    }

    public function broadcastWith(): array
    {
        return [];
    }
}
