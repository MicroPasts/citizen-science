import React, { useId } from 'react';
import { useForm } from '@inertiajs/react';
import PasswordInput from '../Components/PasswordInput';
import PageHead from '../Components/PageHead';
import { useTranslation } from '../hooks/useTranslation';

interface ThemeOption {
    slug: string;
    name: string;
    description: string;
}

interface LocaleOption {
    code: string;
    name: string;
    native: string;
}

interface SetupProps {
    defaults: {
        site_name: string;
        theme: string;
        default_locale: string;
    };
    themes: ThemeOption[];
    locales: LocaleOption[];
}

export default function Setup({ defaults, themes, locales }: SetupProps) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const form = useForm({
        name: 'Site Administrator',
        email: '',
        password: '',
        password_confirmation: '',
        site_name: defaults.site_name || 'MicroPasts CitSci',
        theme: defaults.theme || 'default',
        default_locale: defaults.default_locale || 'en',
        seed_demo: false,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/setup');
    };

    return (
        <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] flex flex-col justify-center py-12 px-4 sm:px-6">
            <PageHead />

            <main id="main-content" className="w-full max-w-xl mx-auto">
                <div className="bg-white border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-5 bg-[#192036] text-white">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#fcbb00]">
                            {t('setup.eyebrow', 'First-Run Configuration')}
                        </p>
                        <h1 className="text-xl font-bold mt-1">
                            {t('setup.heading', 'Set up your CitSci instance')}
                        </h1>
                        <p className="text-xs text-slate-300 mt-1">
                            {t(
                                'setup.subtitle',
                                'Create the initial administrator account and configure basic platform settings. Once completed, this setup page will be locked automatically.'
                            )}
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        <fieldset className="space-y-4">
                            <legend className="text-xs font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-1.5 w-full">
                                {t("ui.pages.setup.1_administrator_account", "1. Administrator Account")}</legend>

                            <div>
                                <label htmlFor={`${idPrefix}-name`} className="block text-xs font-semibold mb-1">
                                    {t("ui.pages.setup.full_name", "Full Name")}</label>
                                <input
                                    id={`${idPrefix}-name`}
                                    type="text"
                                    required
                                    autoComplete="name"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
                                />
                                {form.errors.name && (
                                    <p role="alert" className="mt-1 text-xs text-red-600">{form.errors.name}</p>
                                )}
                            </div>

                            <div>
                                <label htmlFor={`${idPrefix}-email`} className="block text-xs font-semibold mb-1">
                                    {t("ui.pages.auth.forgot_password.email_address", "Email Address")}</label>
                                <input
                                    id={`${idPrefix}-email`}
                                    type="email"
                                    required
                                    autoComplete="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
                                />
                                {form.errors.email && (
                                    <p role="alert" className="mt-1 text-xs text-red-600">{form.errors.email}</p>
                                )}
                            </div>

                            <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor={`${idPrefix}-password`} className="block text-xs font-semibold mb-1">
                                        {t("ui.pages.setup.password_min_8_chars", "Password (min 8 chars)")}</label>
                                    <PasswordInput
                                        id={`${idPrefix}-password`}
                                        required
                                        minLength={8}
                                        autoComplete="new-password"
                                        value={form.data.password}
                                        onChange={(e) => form.setData('password', e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
                                    />
                                    {form.errors.password && (
                                        <p role="alert" className="mt-1 text-xs text-red-600">{form.errors.password}</p>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor={`${idPrefix}-password-confirm`} className="block text-xs font-semibold mb-1">
                                        {t("ui.pages.auth.register.confirm_password", "Confirm Password")}</label>
                                    <PasswordInput
                                        id={`${idPrefix}-password-confirm`}
                                        required
                                        minLength={8}
                                        autoComplete="new-password"
                                        value={form.data.password_confirmation}
                                        onChange={(e) => form.setData('password_confirmation', e.target.value)}
                                        className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
                                    />
                                </div>
                            </div>
                        </fieldset>

                        <fieldset className="space-y-4">
                            <legend className="text-xs font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-1.5 w-full">
                                {t("ui.pages.setup.2_site_configuration", "2. Site Configuration")}</legend>

                            <div>
                                <label htmlFor={`${idPrefix}-site-name`} className="block text-xs font-semibold mb-1">
                                    {t("ui.pages.setup.platform_site_name", "Platform / Site Name")}</label>
                                <input
                                    id={`${idPrefix}-site-name`}
                                    type="text"
                                    required
                                    value={form.data.site_name}
                                    onChange={(e) => form.setData('site_name', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 text-sm bg-white"
                                />
                                {form.errors.site_name && (
                                    <p role="alert" className="mt-1 text-xs text-red-600">{form.errors.site_name}</p>
                                )}
                            </div>

                            <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor={`${idPrefix}-theme`} className="block text-xs font-semibold mb-1">
                                        {t("ui.pages.setup.active_theme", "Active Theme")}</label>
                                    <select
                                        id={`${idPrefix}-theme`}
                                        value={form.data.theme}
                                        onChange={(e) => form.setData('theme', e.target.value)}
                                        className="w-full"
                                    >
                                        {themes.map((t) => (
                                            <option key={t.slug} value={t.slug}>
                                                {t.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label htmlFor={`${idPrefix}-locale`} className="block text-xs font-semibold mb-1">
                                        {t("ui.pages.setup.default_language", "Default Language")}</label>
                                    <select
                                        id={`${idPrefix}-locale`}
                                        value={form.data.default_locale}
                                        onChange={(e) => form.setData('default_locale', e.target.value)}
                                        className="w-full"
                                    >
                                        {locales.map((l) => (
                                            <option key={l.code} value={l.code}>
                                                {l.name} ({l.native})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 text-xs cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={form.data.seed_demo}
                                    onChange={(e) => form.setData('seed_demo', e.target.checked)}
                                    className="mt-0.5"
                                />
                                <span>
                                    <strong className="block text-slate-800">{t("ui.pages.setup.seed_example_demo_projects", "Seed example demo projects")}</strong>
                                    <span className="text-slate-600">
                                        {t("ui.pages.setup.leave_unchecked_to_start_with_a_clean_empt", "Leave unchecked to start with a clean, empty system.")}</span>
                                </span>
                            </label>
                        </fieldset>

                        <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-200">
                            <p className="text-[11px] text-slate-500">
                                {t("ui.pages.setup.or_run", "Or run")}<code className="px-1 py-0.5 bg-slate-100">{t("ui.pages.setup.php_artisan_citsci_install", "php artisan citsci:install")}</code>
                            </p>
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                            >
                                {form.processing
                                    ? t('setup.submitting', 'Configuring…')
                                    : t('setup.submit', 'Complete Setup')}
                            </button>
                        </div>
                    </form>
                </div>
            </main>
        </div>
    );
}
