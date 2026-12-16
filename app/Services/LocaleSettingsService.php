<?php

namespace App\Services;

use Illuminate\Support\Facades\Storage;

class LocaleSettingsService
{
    private const SETTINGS_FILE = 'citsci_locales.json';

    /**
     * All locales defined in config/citsci.php.
     *
     * @return array<string, array{code: string, name: string, native: string, dir: string}>
     */
    public function allLocales(): array
    {
        return config('citsci.locales', [
            'en' => ['code' => 'en', 'name' => 'English', 'native' => 'English', 'dir' => 'ltr'],
        ]);
    }

    /**
     * Enabled locale codes configured by admins (defaults to all configured locales).
     *
     * @return list<string>
     */
    public function enabledCodes(): array
    {
        $all = array_keys($this->allLocales());
        $disk = Storage::disk('local');

        if (! $disk->exists(self::SETTINGS_FILE)) {
            return $all;
        }

        $data = json_decode((string) $disk->get(self::SETTINGS_FILE), true);
        $codes = is_array($data['enabled'] ?? null) ? $data['enabled'] : [];
        $valid = array_values(array_intersect($all, $codes));

        return $valid !== [] ? $valid : [$this->defaultLocale()];
    }

    /**
     * Enabled locale metadata keyed by ISO code.
     *
     * @return array<string, array{code: string, name: string, native: string, dir: string}>
     */
    public function enabledLocales(): array
    {
        $all = $this->allLocales();
        $codes = $this->enabledCodes();

        return array_intersect_key($all, array_flip($codes));
    }

    public function defaultLocale(): string
    {
        $configured = app(InstanceSetupService::class)->configuredDefaultLocale();
        $default = $configured ?? (string) config('citsci.default_locale', 'en');
        $all = array_keys($this->allLocales());

        return in_array($default, $all, true) ? $default : ($all[0] ?? 'en');
    }

    /**
     * Persist admin-selected enabled locale codes.
     *
     * @param  list<string>  $codes
     * @return list<string>
     */
    public function setEnabledCodes(array $codes): array
    {
        $all = array_keys($this->allLocales());
        $valid = array_values(array_unique(array_intersect($all, $codes)));

        if ($valid === []) {
            $valid = [$this->defaultLocale()];
        }

        Storage::disk('local')->put(
            self::SETTINGS_FILE,
            json_encode(['enabled' => $valid, 'updated_at' => now()->toIso8601String()], JSON_PRETTY_PRINT) ?: '{}'
        );

        return $valid;
    }
}
