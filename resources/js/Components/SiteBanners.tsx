import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useTranslation } from '../hooks/useTranslation';

interface SiteSettingsProps {
    announcement_enabled?: boolean;
    announcement_message?: string;
    announcement_level?: 'info' | 'warning' | 'success';
    maintenance_enabled?: boolean;
    maintenance_message?: string;
    beta_enabled?: boolean;
    beta_label?: string;
    beta_message?: string;
    invite_only_enabled?: boolean;
}

export default function SiteBanners() {
    const { t } = useTranslation();
    const { siteSettings, auth } = usePage<{
        siteSettings?: SiteSettingsProps;
        auth?: { user?: { is_admin?: boolean } | null };
    }>().props;

    const [dismissedAnnouncement, setDismissedAnnouncement] = useState(false);

    if (!siteSettings) {
        return null;
    }

    const levelStyles: Record<
        string,
        { wrapper: string; badge: string; icon: string }
    > = {
        info: {
            wrapper: 'bg-gradient-to-r from-[#2c1f6d] via-[#372885] to-[#2c1f6d] text-white border-b border-indigo-400/30',
            badge: 'bg-white/15 text-indigo-100 border border-white/20',
            icon: 'ℹ',
        },
        warning: {
            wrapper: 'bg-gradient-to-r from-amber-50 via-amber-100/90 to-amber-50 text-amber-950 border-b border-amber-300',
            badge: 'bg-amber-400/40 text-amber-950 border border-amber-500/40',
            icon: '⚠',
        },
        success: {
            wrapper: 'bg-gradient-to-r from-emerald-700 via-emerald-600 to-emerald-700 text-white border-b border-emerald-400/30',
            badge: 'bg-white/15 text-emerald-50 border border-white/25',
            icon: '✓',
        },
    };

    const currentLevel = levelStyles[siteSettings.announcement_level || 'info'] || levelStyles.info;

    return (
        <div className="print:hidden w-full z-20">
            {/* Admin reminder when Maintenance Mode is active */}
            {siteSettings.maintenance_enabled && auth?.user?.is_admin && (
                <div
                    role="status"
                    className="w-full bg-gradient-to-r from-rose-800 via-rose-700 to-rose-800 text-white border-b border-rose-500/40"
                >
                    <div className="max-w-7xl mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm sm:text-base">
                        <div className="flex items-center gap-3">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-xs font-bold uppercase tracking-wider">
                                {t("ui.components.site_banners.maintenance", "Maintenance")}</span>
                            <span className="font-medium">
                                {t("ui.components.site_banners.maintenance_mode_is_active_non_admin_visit", "Maintenance Mode is active — non-admin visitors see the 503 maintenance screen.")}</span>
                        </div>
                        <Link
                            href="/admin/site-settings"
                            className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs sm:text-sm font-semibold transition"
                        >
                            {t("ui.components.site_banners.manage_site_settings", "Manage Site Settings →")}</Link>
                    </div>
                </div>
            )}

            {/* Invite-Only Mode banner for logged-in users */}
            {siteSettings.invite_only_enabled && auth?.user && (
                <div
                    role="status"
                    className="w-full bg-gradient-to-r from-[#2c1f6d] via-[#372885] to-[#2c1f6d] text-white border-b border-indigo-400/30"
                >
                    <div className="max-w-7xl mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-3">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider">
                                {t("ui.pages.admin.site_settings.invite_only", "Invite-Only")}</span>
                            <span className="font-medium">
                                {t("ui.components.site_banners.this_site_is_currently_in_closed_beta_invi", "This site is currently in closed beta (invite-only mode).")}</span>
                        </div>
                        {auth.user.is_admin && (
                            <Link
                                href="/admin/invites"
                                className="px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold transition"
                            >
                                {t("ui.components.site_banners.manage_invites", "Manage Invites →")}</Link>
                        )}
                    </div>
                </div>
            )}

            {/* Beta Testing Banner */}
            {siteSettings.beta_enabled && (
                <div className="w-full bg-gradient-to-r from-slate-900 via-[#192036] to-slate-900 text-slate-100 border-b border-amber-400/30 shadow-xs">
                    <div className="max-w-7xl mx-auto px-6 py-3 flex flex-wrap items-center justify-center gap-3 text-sm sm:text-base">
                        <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-widest shadow-xs">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                            >
                                <path d="M9 3h6" />
                                <path d="M10 3v6.5L5.2 18.2A2 2 0 0 0 6.9 21h10.2a2 2 0 0 0 1.7-2.8L14 9.5V3" />
                                <path d="M8.5 15h7" />
                            </svg>
                            {siteSettings.beta_label || 'BETA'}
                        </span>
                        {siteSettings.beta_message && (
                            <span className="font-normal tracking-wide text-slate-200 text-center">
                                {siteSettings.beta_message}
                            </span>
                        )}
                    </div>
                </div>
            )}

            {/* Global Announcement Banner */}
            {siteSettings.announcement_enabled &&
                siteSettings.announcement_message &&
                !dismissedAnnouncement && (
                    <div role="status" className={`w-full shadow-xs ${currentLevel.wrapper}`}>
                        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-4 text-sm sm:text-base">
                            <div className="flex-1 flex items-center justify-center gap-3 text-center">
                                <span
                                    aria-hidden="true"
                                    className={`hidden sm:inline-flex items-center justify-center h-6 w-6 rounded-full text-xs font-bold shrink-0 ${currentLevel.badge}`}
                                >
                                    {currentLevel.icon}
                                </span>
                                <span className="font-medium leading-snug">
                                    {siteSettings.announcement_message}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDismissedAnnouncement(true)}
                                aria-label={t("ui.components.site_banners.dismiss_announcement", "Dismiss announcement")}
                                className="shrink-0 inline-flex items-center justify-center h-7 w-7 rounded-full opacity-75 hover:opacity-100 hover:bg-black/10 text-sm font-bold transition cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                )}
        </div>
    );
}
