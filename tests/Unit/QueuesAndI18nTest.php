<?php

namespace Tests\Unit;

use App\Jobs\BuildCitableSnapshotJob;
use App\Jobs\CompositePhotogrammetryMasksJob;
use App\Jobs\EvaluateTaskConsensusJob;
use App\Jobs\IngestIiifResourceJob;
use App\Jobs\IngestProjectSourceJob;
use App\Jobs\RunPreEnrichmentJob;
use App\Jobs\SyncMuseumConnectorDeltaJob;
use App\Jobs\SyncSearchIndexJob;
use App\Models\Project;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Tests\TestCase;

class QueuesAndI18nTest extends TestCase
{
    public function test_redis_retry_after_exceeds_longest_horizon_job_timeout(): void
    {
        $retryAfter = (int) config('queue.connections.redis.retry_after');
        $lowTimeout = (int) config('horizon.defaults.supervisor-low.timeout');

        $this->assertGreaterThan($lowTimeout, $retryAfter);
        $this->assertSame('queue', config('horizon.use'));
        $this->assertSame(['critical'], config('horizon.defaults.supervisor-critical.queue'));
        $this->assertSame(['default'], config('horizon.defaults.supervisor-default.queue'));
        $this->assertSame(['low'], config('horizon.defaults.supervisor-low.queue'));
    }

    public function test_ingestion_and_consensus_jobs_implement_should_be_unique_and_route_to_expected_queues(): void
    {
        $evaluate = new EvaluateTaskConsensusJob(1);
        $ingest = new IngestProjectSourceJob(1, 'iiif', []);
        $enrich = new RunPreEnrichmentJob(1);
        $search = new SyncSearchIndexJob(1);
        $masks = new CompositePhotogrammetryMasksJob(1);
        $iiif = new IngestIiifResourceJob(1, ['type' => 'Create', 'object' => ['id' => 'https://example.org/manifest']]);
        $museum = new SyncMuseumConnectorDeltaJob(1, ['provider' => 'smithsonian']);
        $snapshot = new BuildCitableSnapshotJob(1);

        foreach ([$evaluate, $ingest, $enrich, $search, $masks, $iiif, $museum, $snapshot] as $job) {
            $this->assertInstanceOf(ShouldBeUnique::class, $job);
        }

        $this->assertSame('critical', $evaluate->queue);
        $this->assertSame('default', $ingest->queue);
        $this->assertSame('default', $enrich->queue);
        $this->assertSame('default', $search->queue);
        $this->assertSame('default', $snapshot->queue);
        $this->assertSame('low', $masks->queue);
        $this->assertSame('low', $iiif->queue);
        $this->assertSame('low', $museum->queue);
    }

    public function test_project_translated_resolves_locale_with_fallback(): void
    {
        $project = new Project([
            'name' => 'Bronze Age Axes',
            'description' => 'English description',
            'default_locale' => 'en',
            'translations' => [
                'es' => [
                    'name' => 'Hachas de la Edad del Bronce',
                ],
            ],
        ]);

        $this->assertSame('Hachas de la Edad del Bronce', $project->translated('name', 'es'));
        $this->assertSame('English description', $project->translated('description', 'es'));
        $this->assertSame('Bronze Age Axes', $project->translated('name', 'fr'));
        $this->assertSame(['en', 'es'], $project->availableLocales());
    }
}
