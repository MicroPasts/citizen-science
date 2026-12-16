<?php

namespace App\Services;

use App\Models\User;
use Database\Seeders\DemoProjectsSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class InstanceSetupService
{
    private const SETTINGS_FILE = 'citsci_instance.json';

    /**
     * Determine whether the instance has been initialized with at least one admin user.
     */
    public function isInstalled(): bool
    {
        try {
            if (! Schema::hasTable('users')) {
                return false;
            }

            return User::query()
                ->where('is_admin', true)
                ->orWhere('role', 'admin')
                ->exists();
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Read persisted instance settings (site_name, theme, default_locale).
     *
     * @return array<string, mixed>
     */
    public function settings(): array
    {
        try {
            $disk = Storage::disk('local');
            if (! $disk->exists(self::SETTINGS_FILE)) {
                return [];
            }

            $data = json_decode((string) $disk->get(self::SETTINGS_FILE), true);

            return is_array($data) ? $data : [];
        } catch (\Throwable) {
            return [];
        }
    }

    public function siteName(): string
    {
        $saved = trim((string) ($this->settings()['site_name'] ?? ''));

        return $saved !== '' ? $saved : (string) config('app.name', 'MicroPasts CitSci');
    }

    public function configuredTheme(): ?string
    {
        $saved = trim((string) ($this->settings()['theme'] ?? ''));

        return $saved !== '' ? $saved : null;
    }

    public function configuredDefaultLocale(): ?string
    {
        $saved = trim((string) ($this->settings()['default_locale'] ?? ''));

        return $saved !== '' ? $saved : null;
    }

    /**
     * Perform first-run instance setup: create the initial admin user,
     * persist instance configuration, and optionally seed demo projects.
     *
     * @param  array{
     *   name: string,
     *   email: string,
     *   password: string,
     *   site_name?: string|null,
     *   theme?: string|null,
     *   default_locale?: string|null,
     *   seed_demo?: bool
     * }  $data
     */
    public function install(array $data): User
    {
        $admin = User::query()->where('email', $data['email'])->first();

        if (! $admin) {
            $admin = new User;
            $admin->email = $data['email'];
        }

        $admin->name = $data['name'];
        $admin->password = Hash::make($data['password']);
        $admin->is_admin = true;
        $admin->role = 'admin';
        $admin->is_active = true;
        $admin->email_verified_at = $admin->email_verified_at ?? now();
        $admin->save();

        $settings = [
            'site_name' => trim((string) ($data['site_name'] ?? '')) ?: config('app.name', 'MicroPasts CitSci'),
            'theme' => trim((string) ($data['theme'] ?? '')) ?: config('citsci.theme', 'default'),
            'default_locale' => trim((string) ($data['default_locale'] ?? '')) ?: config('citsci.default_locale', 'en'),
            'installed_at' => now()->toIso8601String(),
        ];

        Storage::disk('local')->put(
            self::SETTINGS_FILE,
            json_encode($settings, JSON_PRETTY_PRINT) ?: '{}'
        );

        if (! empty($data['seed_demo'])) {
            Artisan::call('db:seed', [
                '--class' => DemoProjectsSeeder::class,
                '--force' => true,
            ]);
        }

        return $admin;
    }
}
