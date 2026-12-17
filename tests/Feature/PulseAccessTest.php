<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class PulseAccessTest extends TestCase
{
    use DatabaseTransactions;

    public function test_only_admins_can_access_pulse(): void
    {
        $volunteer = User::factory()->create(['is_admin' => false, 'role' => 'volunteer']);
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($volunteer)->get('/pulse')->assertStatus(403);
        $this->actingAs($admin)->get('/pulse')->assertOk();
    }
}
