<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ReclaimExpiredTaskLeasesCommandTest extends TestCase
{
    use DatabaseTransactions;

    public function test_only_expired_leases_on_ongoing_tasks_are_released(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Lease Reclaim Project',
            'short_name' => 'reclaim-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        $make = fn (string $state, $claimedUntil) => Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/x.jpg'],
            'n_answers' => 3,
            'state' => $state,
            'claimed_until' => $claimedUntil,
        ]);

        $expired = $make('ongoing', now()->subMinutes(5));
        $active = $make('ongoing', now()->addMinutes(5));
        $unclaimed = $make('ongoing', null);
        $completed = $make('completed', now()->subMinutes(5));

        $this->artisan('citsci:reclaim-task-leases')->assertExitCode(0);

        $this->assertNull($expired->fresh()->claimed_until);
        $this->assertTrue($active->fresh()->claimed_until->isFuture());
        $this->assertNull($unclaimed->fresh()->claimed_until);
        $this->assertNotNull($completed->fresh()->claimed_until);
    }

    public function test_command_is_a_noop_when_nothing_is_expired(): void
    {
        $this->artisan('citsci:reclaim-task-leases')->assertExitCode(0);
    }
}
