<?php

namespace Tests\Unit;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\TaskClaimService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class TaskClaimServiceTest extends TestCase
{
    use DatabaseTransactions;

    public function test_acquire_sets_lease_blocks_concurrent_claimer_and_release_clears_it(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Lease Test Project',
            'short_name' => 'lease-test-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/item.jpg'],
            'n_answers' => 3,
            'state' => 'ongoing',
        ]);

        $service = app(TaskClaimService::class);

        // First claimer acquires the lease
        $this->assertTrue($service->acquire($task, 'volunteer-1', 120));
        $task->refresh();
        $this->assertNotNull($task->claimed_until);
        $this->assertTrue($task->claimed_until->isFuture());

        // Second claimer is blocked while lease is active
        $this->assertFalse($service->acquire($task, 'volunteer-2', 120));

        // Releasing clears claimed_until and allows another claimer to acquire
        $service->release($task);
        $task->refresh();
        $this->assertNull($task->claimed_until);

        $this->assertTrue($service->acquire($task, 'volunteer-2', 120));
        $service->release($task);
    }
}
