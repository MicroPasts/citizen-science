<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PruneOrphanedArtifactsCommand extends Command
{
    protected $signature = 'citsci:prune-orphaned-artifacts {--days=7 : Retention window in days}';

    protected $description = 'Prune expired pre-enrichment payloads, temporary alpha-mask ZIP bundles, and abandoned drafts.';

    public function handle(): int
    {
        $days = max(1, (int) $this->option('days'));
        $cutoff = now()->subDays($days)->getTimestamp();
        $deleted = 0;

        $directories = [
            'exports/masks',
            'tmp/pre-enrichment',
            'tmp/drafts',
        ];

        $disk = Storage::disk('local');

        foreach ($directories as $dir) {
            if (! $disk->exists($dir)) {
                continue;
            }

            foreach ($disk->allFiles($dir) as $file) {
                if ($disk->lastModified($file) < $cutoff) {
                    $disk->delete($file);
                    $deleted++;
                }
            }
        }

        $this->info("Pruned {$deleted} orphaned artifact(s) older than {$days} day(s).");

        return self::SUCCESS;
    }
}
