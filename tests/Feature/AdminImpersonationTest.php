<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class AdminImpersonationTest extends TestCase
{
    use DatabaseTransactions;

    public function test_admin_can_impersonate_user_and_leave_with_audit_logs(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true, 'role' => 'admin'])->save();

        $volunteer = User::factory()->create();
        $volunteer->forceFill(['is_admin' => false, 'role' => 'volunteer'])->save();

        // Non-admin cannot impersonate
        $this->actingAs($volunteer)
            ->post("/admin/users/{$admin->id}/impersonate")
            ->assertForbidden();

        // Admin starts impersonating volunteer
        $this->actingAs($admin)
            ->post("/admin/users/{$volunteer->id}/impersonate")
            ->assertRedirect(route('dashboard'));

        $this->assertAuthenticatedAs($volunteer);
        $this->assertDatabaseHas('audit_logs', [
            'actor_id' => $admin->id,
            'action' => 'users.impersonate.start',
        ]);

        // Leaving impersonation restores original admin
        $this->post('/impersonate/leave')
            ->assertRedirect(route('admin.users.index'));

        $this->assertAuthenticatedAs($admin);
        $this->assertDatabaseHas('audit_logs', [
            'actor_id' => $admin->id,
            'action' => 'users.impersonate.stop',
        ]);
    }
}
