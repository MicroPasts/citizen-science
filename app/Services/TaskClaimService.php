<?php

namespace App\Services;

use App\Models\Task;
use Illuminate\Support\Facades\Cache;

/**
 * Short-lived atomic Redis task-claim leases backed by PostgreSQL `tasks.claimed_until`.
 * Prevents concurrent volunteers from being assigned the same task simultaneously
 * while remaining resilient to Redis restarts.
 */
class TaskClaimService
{
    public function acquire(Task $task, string $claimerId, ?int $ttlSeconds = null, bool $allowExistingOwner = false): bool
    {
        $ttl = $ttlSeconds ?? max(60, (int) ($task->timeout_seconds ?: 900));
        $lock = Cache::lock($this->lockKey($task->id), $ttl, $claimerId);

        if (! $lock->get()) {
            return $allowExistingOwner && $lock->isOwnedByCurrentProcess();
        }

        $task->update([
            'claimed_until' => now()->addSeconds($ttl),
        ]);

        return true;
    }

    public function release(Task $task): void
    {
        Cache::lock($this->lockKey($task->id))->forceRelease();

        if ($task->claimed_until !== null) {
            $task->update(['claimed_until' => null]);
        }
    }

    private function lockKey(int $taskId): string
    {
        return "micropasts:task_claim:{$taskId}";
    }
}
