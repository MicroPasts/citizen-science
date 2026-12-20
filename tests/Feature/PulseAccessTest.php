<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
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

    public function test_pulse_dashboard_renders_its_layout_and_livewire_cards(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)->get('/pulse')->assertOk()
            ->assertSee('<title>Laravel Pulse</title>', false)
            ->assertSee('wire:snapshot', false)
            ->assertSee('livewireScriptConfig', false);
    }

    public function test_horizon_url_is_shared_only_with_authorized_users(): void
    {
        $volunteer = User::factory()->create(['is_admin' => false, 'role' => 'volunteer']);
        $admin = User::factory()->create(['is_admin' => true]);

        $this->get('/docs')->assertOk()->assertInertia(fn (Assert $page) => $page->where('monitoring.horizon_url', null));
        $this->actingAs($volunteer)->get('/docs')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('monitoring.horizon_url', null));
        $this->get('/horizon')->assertForbidden();
        $this->actingAs($admin)->get('/admin/users')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('monitoring.horizon_url', route('horizon.index')));
        $this->get('/horizon')->assertOk();

        Gate::define('viewHorizon', fn () => false);
        $this->get('/admin/users')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('monitoring.horizon_url', null));
    }
}
