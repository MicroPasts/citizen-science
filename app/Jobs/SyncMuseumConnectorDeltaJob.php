<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\RateLimited;

class SyncMuseumConnectorDeltaJob implements ShouldBeEncrypted, ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 600;

    public int $tries = 3;

    public int $uniqueFor = 600;

    /**
     * @param  array<string, mixed>  $config
     */
    public function __construct(
        public int $projectId,
        public array $config,
    ) {
        $this->onQueue('low');
    }

    public function uniqueId(): string
    {
        $provider = (string) ($this->config['provider'] ?? 'generic');

        return "museum-delta:{$this->projectId}:{$provider}";
    }

    public function middleware(): array
    {
        return [new RateLimited('museum-api')];
    }

    public function handle(): void
    {
        RunTaskImporter::dispatchSync($this->projectId, 'museum_api', $this->config);
    }
}
