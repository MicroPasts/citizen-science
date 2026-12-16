<?php

namespace App\Console\Commands;

use App\Services\InstanceSetupService;
use App\Services\LocaleSettingsService;
use App\Services\ThemeManager;
use Illuminate\Console\Command;

class InstallInstanceCommand extends Command
{
    protected $signature = 'citsci:install
        {--name= : Initial administrator full name}
        {--email= : Initial administrator email address}
        {--password= : Initial administrator password (min 8 chars)}
        {--site-name= : Public site / platform name}
        {--theme= : Active theme slug}
        {--locale= : Default locale code}
        {--seed-demo : Seed the demo projects after setup}
        {--force : Allow running even if an administrator already exists}';

    protected $description = 'Initialize an empty CitSci instance: create the first admin account and configure site settings.';

    public function handle(
        InstanceSetupService $setup,
        ThemeManager $themes,
        LocaleSettingsService $locales,
    ): int {
        if ($setup->isInstalled() && ! $this->option('force')) {
            $this->warn('This instance is already configured with an administrator account.');
            $this->line('Pass --force if you want to update settings or create/promote another admin.');

            return self::FAILURE;
        }

        $this->info('=== CitSci Instance Setup ===');

        $name = trim((string) ($this->option('name') ?: $this->ask('Administrator name', 'Site Administrator')));
        $email = trim((string) ($this->option('email') ?: $this->ask('Administrator email')));

        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->error('Please provide a valid administrator email address.');

            return self::INVALID;
        }

        $password = (string) ($this->option('password') ?: '');
        if ($password === '') {
            $password = (string) $this->secret('Administrator password (min 8 characters)');
            $confirm = (string) $this->secret('Confirm administrator password');
            if ($password !== $confirm) {
                $this->error('Passwords do not match.');

                return self::INVALID;
            }
        }

        if (strlen($password) < 8) {
            $this->error('Password must be at least 8 characters.');

            return self::INVALID;
        }

        $siteName = trim((string) (
            $this->option('site-name')
                ?: $this->ask('Site / platform name', $setup->siteName())
        ));

        $availableThemes = array_map(fn (array $t) => $t['slug'], $themes->all());
        if ($availableThemes === []) {
            $availableThemes = ['default'];
        }
        $theme = trim((string) ($this->option('theme') ?: ''));
        if ($theme === '') {
            $defaultTheme = in_array($themes->activeSlug(), $availableThemes, true)
                ? $themes->activeSlug()
                : $availableThemes[0];
            $theme = (string) $this->choice('Active theme', $availableThemes, $defaultTheme);
        }

        $availableLocales = array_keys($locales->allLocales());
        $locale = trim((string) ($this->option('locale') ?: ''));
        if ($locale === '') {
            $defaultLocale = in_array($locales->defaultLocale(), $availableLocales, true)
                ? $locales->defaultLocale()
                : ($availableLocales[0] ?? 'en');
            $locale = (string) $this->choice('Default language', $availableLocales, $defaultLocale);
        }

        $seedDemo = (bool) $this->option('seed-demo');
        if (! $seedDemo && $this->input->isInteractive() && ! $this->option('password')) {
            $seedDemo = $this->confirm('Seed example demo projects? (Leave "no" for an empty system)', false);
        }

        $admin = $setup->install([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'site_name' => $siteName,
            'theme' => $theme,
            'default_locale' => $locale,
            'seed_demo' => $seedDemo,
        ]);

        $this->newLine();
        $this->info("Instance configured! Administrator created: {$admin->name} <{$admin->email}>");
        $this->line("Site name: {$siteName} | Theme: {$theme} | Default locale: {$locale}");
        if ($seedDemo) {
            $this->line('Demo projects were seeded.');
        }

        return self::SUCCESS;
    }
}
