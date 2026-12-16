<?php

namespace App\Console\Commands;

use App\Models\Task;
use App\Services\TaskClaimService;
use Illuminate\Console\Command;

class ReclaimExpiredTaskLeasesCommand extends Command
{
    protected $signature = 'citsci:reclaim-task-leases';

    protected $description = 'Release tasks whose short-lived claim lease has expired without submission.';

    public function handle(TaskClaimService $claims): int
    {
        $reclaimed = 0;

        Task::where('state', 'ongoing')
            ->whereNotNull('claimed_until')
            ->where('claimed_until', '<=', now())
            ->chunkById(100, function ($tasks) use ($claims, &$reclaimed) {
                foreach ($tasks as $task) {
                    $claims->release($task);
                    $reclaimed++;
                }
            });

        $this->info("Reclaimed {$reclaimed} expired task lease(s).");

        return self::SUCCESS;
    }
}
