<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;

class SiteSettingsService
{
    private const SETTINGS_FILE = 'citsci_site_settings.json';

    /**
     * @return array{
     *   announcement_enabled: bool,
     *   announcement_message: string,
     *   announcement_level: string,
     *   maintenance_enabled: bool,
     *   maintenance_message: string,
     *   beta_enabled: bool,
     *   beta_label: string,
     *   beta_message: string
     * }
     */
    public function all(): array
    {
        $defaults = [
            'announcement_enabled' => false,
            'announcement_message' => '',
            'announcement_level' => 'info',
            'maintenance_enabled' => false,
            'support_enabled' => false,
            'support_payment_url' => '',
            'support_intro' => 'MicroPasts CitSci is community-supported. Contributions help cover monthly cloud hosting, Gemini AI transcription credits, and open-source maintenance.',
            'maintenance_message' => 'We are currently performing scheduled maintenance. Please check back shortly.',
            'beta_enabled' => false,
            'beta_label' => 'BETA',
            'beta_message' => 'This platform is currently in public beta testing. Feedback is welcome!',
            'invite_only_enabled' => (bool) env('INVITE_ONLY_ENABLED', false),
            'invite_only_message' => 'This platform is currently in closed beta. An invite code is required to register.',
        ];

        try {
            $disk = Storage::disk('local');
            if (! $disk->exists(self::SETTINGS_FILE)) {
                return $defaults;
            }

            $stored = json_decode((string) $disk->get(self::SETTINGS_FILE), true);
            if (! is_array($stored)) {
                return $defaults;
            }

            return array_merge($defaults, $stored);
        } catch (\Throwable) {
            return $defaults;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(array $data): array
    {
        $merged = array_merge($this->all(), [
            'announcement_enabled' => (bool) ($data['announcement_enabled'] ?? false),
            'announcement_message' => trim((string) ($data['announcement_message'] ?? '')),
            'announcement_level' => in_array($data['announcement_level'] ?? 'info', ['info', 'warning', 'success'], true)
                ? (string) ($data['announcement_level'] ?? 'info')
                : 'info',
            'maintenance_enabled' => (bool) ($data['maintenance_enabled'] ?? false),
            'support_enabled' => (bool) ($data['support_enabled'] ?? false),
            'support_payment_url' => trim((string) ($data['support_payment_url'] ?? '')),
            'support_intro' => trim((string) ($data['support_intro'] ?? '')),
            'maintenance_message' => trim((string) ($data['maintenance_message'] ?? '')) ?: 'We are currently performing scheduled maintenance. Please check back shortly.',
            'beta_enabled' => (bool) ($data['beta_enabled'] ?? false),
            'beta_label' => trim((string) ($data['beta_label'] ?? 'BETA')) ?: 'BETA',
            'beta_message' => trim((string) ($data['beta_message'] ?? '')),
            'invite_only_enabled' => (bool) ($data['invite_only_enabled'] ?? false),
            'invite_only_message' => trim((string) ($data['invite_only_message'] ?? '')) ?: 'This platform is currently in closed beta. An invite code is required to register.',
        ]);

        Storage::disk('local')->put(
            self::SETTINGS_FILE,
            json_encode($merged, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)
        );

        return $merged;
    }

    public function isMaintenanceEnabled(): bool
    {
        return (bool) ($this->all()['maintenance_enabled'] ?? false);
    }
}
