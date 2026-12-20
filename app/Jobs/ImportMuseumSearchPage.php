<?php

namespace App\Jobs;

use App\Contracts\TaskPreEnricher;
use App\Importers\MuseumApiImporter;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\RateLimited;

class ImportMuseumSearchPage implements ShouldBeEncrypted, ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $timeout = 120;

    public int $tries = 3;

    public int $uniqueFor = 660;

    /**
     * @param  array<string, mixed>  $config
     * @param  array<string, bool>  $excluded
     */
    public function __construct(
        public int $projectId,
        public string $runId,
        public array $config,
        public int $remaining,
        public array $excluded,
        public int $page = 0,
    ) {
        $this->onQueue('low');
    }

    public function uniqueId(): string
    {
        return "museum-search:{$this->runId}:{$this->page}";
    }

    /** @return list<object> */
    public function middleware(): array
    {
        return [new RateLimited('museum-api')];
    }

    public function handle(MuseumApiImporter $importer, TaskPreEnricher $preEnricher): void
    {
        $result = $importer->previewPage($this->config, $this->page, 10);
        $records = [];
        $excluded = $this->excluded;
        foreach ($result['records'] as $record) {
            $key = MuseumApiImporter::recordKey($record);
            if (isset($excluded[$key])) {
                continue;
            }
            $records[] = $record;
            $excluded[$key] = true;
            if (count($records) >= $this->remaining) {
                break;
            }
        }

        if ($records !== []) {
            (new RunTaskImporter($this->projectId, MuseumApiImporter::class, [
                'provider' => $this->config['provider'],
                'approved_records' => $records,
            ]))->handle($preEnricher);
        }

        $remaining = $this->remaining - count($records);
        if ($remaining > 0 && $result['has_more']) {
            self::dispatch($this->projectId, $this->runId, $this->config, $remaining, $excluded, $this->page + 1);
        }
    }
}
