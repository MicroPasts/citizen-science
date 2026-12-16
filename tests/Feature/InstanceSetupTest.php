<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\InstanceSetupService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InstanceSetupTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        User::query()->where('is_admin', true)->orWhere('role', 'admin')->delete();
    }

    public function test_setup_page_is_accessible_when_no_admin_exists(): void
    {
        $this->get('/setup')->assertOk();
    }

    public function test_web_setup_creates_admin_saves_settings_and_locks_setup(): void
    {
        $this->post('/setup', [
            'name' => 'Museum Curator',
            'email' => 'curator@example.org',
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
            'site_name' => 'Heritage Lab',
            'theme' => 'default',
            'default_locale' => 'en',
            'seed_demo' => false,
        ])->assertRedirect('/dashboard');

        $this->assertDatabaseHas('users', [
            'email' => 'curator@example.org',
            'is_admin' => true,
            'role' => 'admin',
        ]);

        $setup = app(InstanceSetupService::class);
        $this->assertTrue($setup->isInstalled());
        $this->assertSame('Heritage Lab', $setup->siteName());

        // Setup is now locked
        $this->get('/setup')->assertRedirect('/');
        $this->post('/setup', [
            'name' => 'Second Admin',
            'email' => 'second@example.org',
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
            'site_name' => 'Hijacked',
            'theme' => 'default',
            'default_locale' => 'en',
        ])->assertForbidden();
    }

    public function test_artisan_install_command_initializes_instance(): void
    {
        $this->artisan('citsci:install', [
            '--name' => 'CLI Admin',
            '--email' => 'cli-admin@example.org',
            '--password' => 'cli-secret-123',
            '--site-name' => 'Empty CitSci',
            '--theme' => 'default',
            '--locale' => 'en',
        ])->assertExitCode(0);

        $this->assertDatabaseHas('users', [
            'email' => 'cli-admin@example.org',
            'is_admin' => true,
            'role' => 'admin',
        ]);

        // Re-running without --force fails safely
        $this->artisan('citsci:install', [
            '--name' => 'Another Admin',
            '--email' => 'another@example.org',
            '--password' => 'cli-secret-123',
        ])->assertExitCode(1);
    }
}
