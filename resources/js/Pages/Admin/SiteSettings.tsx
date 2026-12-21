import React, { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import { useTranslation } from '../../hooks/useTranslation';

interface SiteSettingsData {
    announcement_enabled: boolean;
    announcement_message: string;
    announcement_level: 'info' | 'warning' | 'success';
    maintenance_enabled: boolean;
    maintenance_message: string;
    beta_enabled: boolean;
    beta_label: string;
    beta_message: string;
    support_enabled: boolean;
    support_payment_url: string;
    support_intro: string;
    invite_only_enabled: boolean;
    invite_only_message: string;
}

export default function SiteSettings({ settings }: { settings: SiteSettingsData }) {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<'announcements' | 'maintenance_invites' | 'support'>('announcements');
    const { data, setData, post, processing } = useForm<SiteSettingsData>({
        announcement_enabled: settings.announcement_enabled ?? false,
        announcement_message: settings.announcement_message ?? '',
        announcement_level: settings.announcement_level ?? 'info',
        maintenance_enabled: settings.maintenance_enabled ?? false,
        maintenance_message: settings.maintenance_message ?? '',
        beta_enabled: settings.beta_enabled ?? false,
        beta_label: settings.beta_label ?? 'BETA',
        beta_message: settings.beta_message ?? '',
        support_enabled: settings.support_enabled ?? false,
        support_payment_url: settings.support_payment_url ?? '',
        support_intro: settings.support_intro ?? '',
        invite_only_enabled: settings.invite_only_enabled ?? false,
        invite_only_message: settings.invite_only_message ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/site-settings', { preserveScroll: true });
    };

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            {t("ui.pages.admin.imports.admin_console", "Admin Console")}</p>
                        <h1 className="text-2xl font-bold text-[#192036]">{t("ui.pages.admin.site_settings.global_site_settings", "Global Site Settings")}</h1>
                    </div>
                    <Link
                        href="/admin/users"
                        className="text-xs font-semibold text-slate-600 hover:text-[#2c1f6d]"
                    >
                        {t('admin.common.back_to_users', '← Back to Admin Users')}
                    </Link>
                </div>

                <div className="border-b border-slate-200 flex flex-wrap gap-1">
                    {(
                        [
                            ['announcements', 'Announcements'],
                            ['maintenance_invites', 'Maintenance & Invites'],
                            ['support', 'Support'],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setActiveTab(key)}
                            className={
                                activeTab === key
                                    ? 'px-4 py-2 text-xs font-semibold border-b-2 border-[#2c1f6d] text-[#2c1f6d] cursor-pointer'
                                    : 'px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent cursor-pointer'
                            }
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <form onSubmit={submit} className="space-y-6">
                    {activeTab === 'announcements' && (
                        <>
                    {/* Global Announcement Banner */}
                    <section className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.site_settings.global_announcement_banner", "Global Announcement Banner")}</h2>
                                <p className="text-xs text-slate-500">
                                    {t("ui.pages.admin.site_settings.display_a_site_wide_banner_at_the_top_of_e", "Display a site-wide banner at the top of every page.")}</p>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.announcement_enabled}
                                    onChange={(e) => setData('announcement_enabled', e.target.checked)}
                                />
                                {t("admin.templates.enabled", "Enabled")}</label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.admin.site_settings.announcement_message", "Announcement Message")}</label>
                                <input
                                    type="text"
                                    value={data.announcement_message}
                                    onChange={(e) => setData('announcement_message', e.target.value)}
                                    placeholder="e.g. New Bronze Age transcription campaign is now live!"
                                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.admin.site_settings.banner_style", "Banner Style")}</label>
                                <select
                                    value={data.announcement_level}
                                    onChange={(e) =>
                                        setData('announcement_level', e.target.value as 'info' | 'warning' | 'success')
                                    }
                                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                >
                                    <option value="info">{t("ui.pages.admin.site_settings.info_indigo", "Info (Indigo)")}</option>
                                    <option value="warning">{t("ui.pages.admin.site_settings.warning_amber", "Warning (Amber)")}</option>
                                    <option value="success">{t("ui.pages.admin.site_settings.success_green", "Success (Green)")}</option>
                                </select>
                            </div>
                        </div>
                    </section>

                    {/* Beta Testing Banner / Badge */}
                    <section className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.site_settings.beta_testing_badge_and_banner", "Beta Testing Badge & Banner")}</h2>
                                <p className="text-xs text-slate-500">
                                    {t("ui.pages.admin.site_settings.show_a_visible_beta_badge_and_feedback_not", "Show a visible BETA badge and feedback notice while testing with users.")}</p>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.beta_enabled}
                                    onChange={(e) => setData('beta_enabled', e.target.checked)}
                                />
                                {t("admin.templates.enabled", "Enabled")}</label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.admin.site_settings.badge_label", "Badge Label")}</label>
                                <input
                                    type="text"
                                    value={data.beta_label}
                                    onChange={(e) => setData('beta_label', e.target.value)}
                                    placeholder="BETA"
                                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.admin.site_settings.beta_notice_message", "Beta Notice Message")}</label>
                                <input
                                    type="text"
                                    value={data.beta_message}
                                    onChange={(e) => setData('beta_message', e.target.value)}
                                    placeholder={t("ui.pages.admin.site_settings.this_platform_is_currently_in_public_beta_", "This platform is currently in public beta testing.")}
                                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                                />
                            </div>
                        </div>
                    </section>

                        </>
                    )}

                    {activeTab === 'maintenance_invites' && (
                    /* Maintenance Mode */
                    <section className="p-6 bg-white border border-rose-200 rounded-xl shadow-xs space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-rose-800">{t("ui.pages.admin.site_settings.maintenance_mode", "Maintenance Mode")}</h2>
                                <p className="text-xs text-slate-500">
                                    {t("ui.pages.admin.site_settings.shows_a_503_maintenance_page_to_visitors_s", "Shows a 503 maintenance page to visitors. Signed-in administrators bypass it automatically.")}</p>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-semibold text-rose-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.maintenance_enabled}
                                    onChange={(e) => setData('maintenance_enabled', e.target.checked)}
                                />
                                {t("ui.pages.admin.site_settings.enable_maintenance", "Enable Maintenance")}</label>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.site_settings.maintenance_message", "Maintenance Message")}</label>
                            <textarea
                                rows={2}
                                value={data.maintenance_message}
                                onChange={(e) => setData('maintenance_message', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                        </div>
                    </section>
                    )}

                    {activeTab === 'support' && (
                    <section className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.site_settings.support_us_and_donation_tiers", "Support Us & Donation Tiers")}</h2>
                                <p className="text-xs text-slate-500">
                                    {t("ui.pages.admin.site_settings.optionally_enable_the_public", "Optionally enable the public")}<code>/support</code> {t("ui.pages.admin.site_settings.page_with_donation_tiers_and_open_badges", "page with donation tiers and Open Badges.")}</p>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.support_enabled}
                                    onChange={(e) => setData('support_enabled', e.target.checked)}
                                />
                                {t("admin.templates.enabled", "Enabled")}</label>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.admin.site_settings.payment_sponsorship_url_ko_fi_open_collect", "Payment / Sponsorship URL (Ko-fi, Open Collective, GitHub Sponsors, Stripe)")}</label>
                                <input
                                    type="url"
                                    value={data.support_payment_url}
                                    onChange={(e) => setData('support_payment_url', e.target.value)}
                                    placeholder="https://ko-fi.com/your-project"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.admin.site_settings.introductory_message", "Introductory Message")}</label>
                                <textarea
                                    rows={2}
                                    value={data.support_intro}
                                    onChange={(e) => setData('support_intro', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                                />
                            </div>
                        </div>
                    </section>
                    )}

                    {/* Closed Beta / Invite-Only Registration */}
                    {activeTab === 'maintenance_invites' && (
                    <section className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.invites.closed_beta_invite_only_registration", "Closed Beta (Invite-Only Registration)")}</h2>
                                <p className="text-xs text-slate-500">
                                    {t("ui.pages.admin.invites.require_a_valid_invite_code_for_new_accoun", "Require a valid invite code for new account registrations (including OAuth sign-ups). Existing users can still log in.")}</p>
                            </div>
                            <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.invite_only_enabled}
                                    onChange={(e) => setData('invite_only_enabled', e.target.checked)}
                                />
                                {t("ui.pages.admin.site_settings.invite_only", "Invite-Only")}</label>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.invites.closed_beta_registration_message", "Closed Beta Registration Message")}</label>
                            <textarea
                                rows={2}
                                value={data.invite_only_message}
                                onChange={(e) => setData('invite_only_message', e.target.value)}
                                placeholder={t("ui.pages.admin.invites.this_platform_is_currently_in_closed_beta_", "This platform is currently in closed beta. An invite code is required to register.")}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                            />
                        </div>
                        <div className="flex justify-end">
                            <Link
                                href="/admin/invites"
                                className="text-xs font-semibold text-[#2c1f6d] hover:underline"
                            >
                                {t("ui.pages.admin.site_settings.manage_beta_invites_rarr", "Manage Beta Invites &rarr;")}</Link>
                        </div>
                    </section>
                    )}

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {processing ? t("admin.common.saving", "Saving…") : t("ui.pages.admin.site_settings.save_site_settings", "Save Site Settings")}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
