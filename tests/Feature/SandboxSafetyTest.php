<?php

namespace Tests\Feature;

use Database\Seeders\SandboxSeeder;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class SandboxSafetyTest extends TestCase
{
    public function test_reset_is_refused_outside_the_sandbox(): void
    {
        Storage::shouldReceive('disk')->never();

        $this->artisan('sandbox:prepare', ['--reset' => true])
            ->expectsOutput('Sandbox initialization refused: the isolated sandbox configuration is required.')
            ->assertFailed();
    }

    public function test_reset_is_refused_when_the_database_is_not_the_sandbox_database(): void
    {
        $this->app['env'] = 'sandbox';
        config(['database.default' => 'pgsql', 'database.connections.pgsql.host' => 'postgres']);
        Storage::shouldReceive('disk')->never();

        $this->artisan('sandbox:prepare', ['--reset' => true])
            ->expectsOutput('Sandbox initialization refused: the isolated sandbox configuration is required.')
            ->assertFailed();
    }

    public function test_reset_refuses_a_database_url_override(): void
    {
        $this->app['env'] = 'sandbox';
        config([
            'database.default' => 'pgsql',
            'database.connections.pgsql.host' => 'sandbox-db',
            'database.connections.pgsql.database' => 'micropasts_api_sandbox',
            'database.connections.pgsql.username' => 'sandbox',
            'database.connections.pgsql.url' => 'postgres://other-host/other-db',
        ]);
        Storage::shouldReceive('disk')->never();

        $this->artisan('sandbox:prepare', ['--reset' => true])->assertFailed();
    }

    public function test_reset_refuses_a_nonlocal_default_disk(): void
    {
        $this->app['env'] = 'sandbox';
        config([
            'database.default' => 'pgsql',
            'database.connections.pgsql.host' => 'sandbox-db',
            'database.connections.pgsql.database' => 'micropasts_api_sandbox',
            'database.connections.pgsql.username' => 'sandbox',
            'database.connections.pgsql.url' => null,
            'filesystems.default' => 's3',
        ]);
        Storage::shouldReceive('disk')->never();

        $this->artisan('sandbox:prepare', ['--reset' => true])->assertFailed();
    }

    public function test_demo_seeder_is_refused_outside_the_sandbox(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Sandbox seeding requires the isolated sandbox database.');

        $this->seed(SandboxSeeder::class);
    }
}
