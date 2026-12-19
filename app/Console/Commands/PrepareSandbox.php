<?php

namespace App\Console\Commands;

use Database\Seeders\SandboxSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PrepareSandbox extends Command
{
    protected $signature = 'sandbox:prepare {--reset : Delete sandbox data before seeding}';

    protected $description = 'Initialize or reset the isolated API demonstration sandbox';

    public function handle(): int
    {
        $database = config('database.connections.pgsql');
        if (! app()->environment('sandbox')
            || config('database.default') !== 'pgsql'
            || ($database['url'] ?? null)
            || ($database['host'] ?? null) !== 'sandbox-db'
            || ($database['database'] ?? null) !== 'micropasts_api_sandbox'
            || ($database['username'] ?? null) !== 'sandbox'
            || config('filesystems.default') !== 'local'
            || config('filesystems.disks.local.root') !== storage_path('app/private')
            || config('filesystems.disks.public.root') !== storage_path('app/public')) {
            $this->error('Sandbox initialization refused: the isolated sandbox configuration is required.');

            return self::FAILURE;
        }

        if ($this->option('reset')) {
            foreach (['local', 'public'] as $name) {
                $disk = Storage::disk($name);
                $files = $disk->allFiles();
                if ($files !== [] && ! $disk->delete($files)) {
                    $this->error("Failed to clear the sandbox {$name} disk.");

                    return self::FAILURE;
                }
            }
        }

        $migration = $this->option('reset') ? 'migrate:fresh' : 'migrate';
        if ($this->call($migration, ['--force' => true]) !== self::SUCCESS) {
            return self::FAILURE;
        }

        if ($this->call('db:seed', ['--class' => SandboxSeeder::class, '--force' => true]) !== self::SUCCESS) {
            return self::FAILURE;
        }

        $marker = storage_path('app/.sandbox-last-reset');
        if (($this->option('reset') || ! is_file($marker))
            && file_put_contents($marker, now('UTC')->toDateString()) === false) {
            $this->error('Could not write the sandbox reset marker.');

            return self::FAILURE;
        }

        return self::SUCCESS;
    }
}
