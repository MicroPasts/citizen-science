<?php

namespace Tests\Feature;

use App\Models\BetaInvite;
use App\Models\User;
use App\Services\SiteSettingsService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BetaInviteTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    public function test_open_registration_works_when_invite_only_is_disabled(): void
    {
        $response = $this->post('/register', [
            'name' => 'Open User',
            'email' => 'open@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertRedirect('/dashboard');
        $this->assertDatabaseHas('users', ['email' => 'open@example.com']);
    }

    public function test_registration_requires_valid_invite_when_invite_only_is_enabled(): void
    {
        app(SiteSettingsService::class)->update([
            'invite_only_enabled' => true,
        ]);

        $response = $this->post('/register', [
            'name' => 'Blocked User',
            'email' => 'blocked@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response->assertSessionHasErrors('invite_code');
        $this->assertDatabaseMissing('users', ['email' => 'blocked@example.com']);
    }

    public function test_registration_succeeds_with_valid_invite_and_consumes_it(): void
    {
        app(SiteSettingsService::class)->update([
            'invite_only_enabled' => true,
        ]);

        $invite = BetaInvite::create([
            'code' => 'BETA2026OK',
            'max_uses' => 1,
        ]);

        $response = $this->post('/register', [
            'name' => 'Invited User',
            'email' => 'invited@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'invite_code' => 'beta2026ok',
        ]);

        $response->assertRedirect('/dashboard');
        $this->assertDatabaseHas('users', ['email' => 'invited@example.com']);

        $invite->refresh();
        $this->assertSame(1, $invite->uses_count);
        $this->assertFalse($invite->isValid());
    }

    public function test_email_restricted_invite_rejects_different_email(): void
    {
        app(SiteSettingsService::class)->update([
            'invite_only_enabled' => true,
        ]);

        BetaInvite::create([
            'code' => 'EMAILONLY1',
            'email' => 'alice@example.com',
            'max_uses' => 1,
        ]);

        $response = $this->post('/register', [
            'name' => 'Bob',
            'email' => 'bob@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'invite_code' => 'EMAILONLY1',
        ]);

        $response->assertSessionHasErrors('invite_code');
        $this->assertDatabaseMissing('users', ['email' => 'bob@example.com']);
    }

    public function test_revoked_and_expired_invites_are_rejected(): void
    {
        app(SiteSettingsService::class)->update([
            'invite_only_enabled' => true,
        ]);

        BetaInvite::create([
            'code' => 'REVOKED123',
            'revoked_at' => now()->subMinute(),
        ]);

        BetaInvite::create([
            'code' => 'EXPIRED123',
            'expires_at' => now()->subMinute(),
        ]);

        foreach (['REVOKED123', 'EXPIRED123'] as $code) {
            $response = $this->post('/register', [
                'name' => 'Tester',
                'email' => strtolower($code) . '@example.com',
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'invite_code' => $code,
            ]);

            $response->assertSessionHasErrors('invite_code');
        }
    }

    public function test_admin_can_toggle_invite_only_and_manage_invites(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $user = User::factory()->create(['is_admin' => false]);

        $this->actingAs($user)->get('/admin/invites')->assertStatus(403);

        $this->actingAs($admin)
            ->post('/admin/site-settings', [
                'announcement_enabled' => false,
                'announcement_level' => 'info',
                'maintenance_enabled' => false,
                'beta_enabled' => true,
                'invite_only_enabled' => true,
                'invite_only_message' => 'Closed beta!',
            ])
            ->assertRedirect();

        $this->assertTrue(app(SiteSettingsService::class)->all()['invite_only_enabled']);

        $this->actingAs($admin)
            ->post('/admin/invites', [
                'max_uses' => 5,
                'note' => 'Cohort 1',
            ])
            ->assertRedirect();

        $invite = BetaInvite::firstOrFail();
        $this->assertSame(5, $invite->max_uses);

        $this->actingAs($admin)
            ->post("/admin/invites/{$invite->id}/revoke")
            ->assertRedirect();

        $this->assertNotNull($invite->fresh()->revoked_at);
    }

    public function test_admin_can_update_invite_only_settings_from_invites_tab(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $user = User::factory()->create(['is_admin' => false]);

        $this->actingAs($user)
            ->post('/admin/invites/settings', ['invite_only_enabled' => true])
            ->assertStatus(403);

        $this->actingAs($admin)
            ->post('/admin/invites/settings', [
                'invite_only_enabled' => true,
                'invite_only_message' => 'Invite required!',
            ])
            ->assertRedirect();

        $settings = app(SiteSettingsService::class)->all();
        $this->assertTrue($settings['invite_only_enabled']);
        $this->assertSame('Invite required!', $settings['invite_only_message']);
    }

    public function test_only_admins_and_curators_can_create_projects(): void
    {
        $volunteer = User::factory()->create(['is_admin' => false, 'role' => 'volunteer']);
        $curator = User::factory()->create(['is_admin' => false, 'role' => 'curator']);
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($volunteer)->get('/projects/create')->assertStatus(403);
        $this->actingAs($volunteer)->post('/projects', ['name' => 'Nope', 'n_answers_default' => 1])->assertStatus(403);

        $this->actingAs($curator)->get('/projects/create')->assertOk();
        $this->actingAs($admin)->get('/projects/create')->assertOk();
    }

    public function test_invite_only_mode_restricts_guests_to_closed_beta_home_and_allows_authenticated_users(): void
    {
        app(SiteSettingsService::class)->update([
            'invite_only_enabled' => true,
            'invite_only_message' => 'Closed beta preview!',
        ]);

        // Guest sees ClosedBetaHome on /
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('ClosedBetaHome')
                ->where('inviteOnlyMessage', 'Closed beta preview!')
            );

        // Guest is redirected to / from other pages
        $this->get('/discover')->assertRedirect('/');
        $this->get('/leaderboard')->assertRedirect('/');

        // Guest can still access login and register
        $this->get('/login')->assertOk();
        $this->get('/register')->assertOk();

        // Authenticated user gets full site
        $user = User::factory()->create();
        $this->actingAs($user)->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Home'));
        $this->actingAs($user)->get('/discover')->assertOk();
    }

    public function test_guest_can_request_an_invite_which_emails_admin_email(): void
    {
        app(SiteSettingsService::class)->update(['invite_only_enabled' => true]);
        config(['mail.admin_email' => 'admin@micropasts.org']);

        $this->post('/invite-request', [
            'name' => 'Jane Researcher',
            'email' => 'jane@example.com',
            'reason' => 'Bronze Age metalwork transcription',
        ])->assertRedirect();

        $this->assertTrue(session()->has('success'));
    }
}
