<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PruneOrphanedArtifactsCommandTest extends TestCase
{
    public function test_prunes_only_files_older_than_the_retention_window(): void
    {
        Storage::fake('local');
        $disk = Storage::disk('local');

        $disk->put('exports/masks/old.zip', 'old');
        $disk->put('tmp/pre-enrichment/old.json', 'old');
        $disk->put('tmp/drafts/fresh.json', 'fresh');
        $disk->put('keep/unrelated-old.txt', 'unrelated');

        $old = now()->subDays(30)->getTimestamp();
        touch($disk->path('exports/masks/old.zip'), $old);
        touch($disk->path('tmp/pre-enrichment/old.json'), $old);
        touch($disk->path('keep/unrelated-old.txt'), $old);

        $this->artisan('citsci:prune-orphaned-artifacts', ['--days' => 7])
            ->expectsOutputToContain('Pruned 2 orphaned artifact(s)')
            ->assertExitCode(0);

        $disk->assertMissing('exports/masks/old.zip');
        $disk->assertMissing('tmp/pre-enrichment/old.json');
        $disk->assertExists('tmp/drafts/fresh.json');
        $disk->assertExists('keep/unrelated-old.txt');
    }

    public function test_handles_missing_directories(): void
    {
        Storage::fake('local');

        $this->artisan('citsci:prune-orphaned-artifacts')
            ->expectsOutputToContain('Pruned 0 orphaned artifact(s)')
            ->assertExitCode(0);
    }
}
