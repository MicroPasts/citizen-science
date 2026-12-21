import React, { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import { useTranslation } from '../../hooks/useTranslation';

interface BetaInviteItem {
    id: number;
    code: string;
    email: string | null;
    max_uses: number | null;
    uses_count: number;
    expires_at: string | null;
    revoked_at: string | null;
    note: string | null;
    created_at: string | null;
    creator: { id: number; name: string } | null;
    is_valid: boolean;
    register_url: string;
}

export default function Invites({
    invites,
    inviteOnlyEnabled,
    inviteOnlyMessage,
}: {
    invites: BetaInviteItem[];
    inviteOnlyEnabled: boolean;
    inviteOnlyMessage: string;
}) {
    const { t } = useTranslation();
    const [copiedCode, setCopiedCode] = useState<string | null>(null);
    const settingsForm = useForm({
        invite_only_enabled: inviteOnlyEnabled,
        invite_only_message: inviteOnlyMessage,
    });
    const { data, setData, post, processing, reset, errors } = useForm({
        email: '',
        max_uses: '1',
        expires_in_days: '',
        note: '',
    });

    const submitSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.post('/admin/invites/settings', { preserveScroll: true });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/invites', {
            preserveScroll: true,
            onSuccess: () => reset(),
        });
    };

    const copyLink = async (url: string, code: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(null), 2000);
        } catch {
            // Clipboard API unavailable
        }
    };

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-5xl mx-auto py-8 px-4 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            {t("ui.pages.admin.imports.admin_console", "Admin Console")}</p>
                        <h1 className="text-2xl font-bold text-[#192036]">{t("ui.pages.admin.invites.closed_beta_invites", "Closed Beta Invites")}</h1>
                        <p className="text-sm text-slate-500 mt-1">
                            {t("ui.pages.admin.invites.invite_only_registration_is_currently", "Invite-only registration is currently")}{' '}
                            <span className={inviteOnlyEnabled ? 'font-semibold text-amber-700' : 'font-semibold text-emerald-700'}>
                                {inviteOnlyEnabled ? 'ENABLED' : 'DISABLED'}
                            </span>
                            .{' '}
                            <Link href="/admin/site-settings" className="text-[#2c1f6d] hover:underline">
                                {t("ui.pages.admin.invites.change_in_site_settings", "Change in Site Settings")}</Link>
                        </p>
                    </div>
                </div>

                {/* Invite-Only Mode Settings */}
                <form
                    onSubmit={submitSettings}
                    className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
                >
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.invites.closed_beta_invite_only_registration", "Closed Beta (Invite-Only Registration)")}</h2>
                            <p className="text-xs text-slate-500">
                                {t("ui.pages.admin.invites.require_a_valid_invite_code_for_new_accoun", "Require a valid invite code for new account registrations (including OAuth sign-ups). Existing users can still log in.")}</p>
                        </div>
                        <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.invite_only_enabled}
                                onChange={(e) => settingsForm.setData('invite_only_enabled', e.target.checked)}
                            />
                            {t("ui.pages.admin.invites.invite_only_enabled", "Invite-Only Enabled")}</label>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {t("ui.pages.admin.invites.closed_beta_registration_message", "Closed Beta Registration Message")}</label>
                        <textarea
                            rows={2}
                            value={settingsForm.data.invite_only_message}
                            onChange={(e) => settingsForm.setData('invite_only_message', e.target.value)}
                            placeholder={t("ui.pages.admin.invites.this_platform_is_currently_in_closed_beta_", "This platform is currently in closed beta. An invite code is required to register.")}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={settingsForm.processing}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {settingsForm.processing ? t("admin.common.saving", "Saving…") : t("ui.pages.admin.invites.save_invite_settings", "Save Invite Settings")}
                        </button>
                    </div>
                </form>

                {/* Create Invite Form */}
                <form
                    onSubmit={submit}
                    className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs space-y-4"
                >
                    <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.admin.invites.generate_new_invite", "Generate New Invite")}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.invites.restrict_to_email_optional", "Restrict to Email (optional)")}</label>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder={t("ui.pages.admin.invites.user_example_com", "user@example.com")}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.invites.max_uses", "Max Uses")}</label>
                            <input
                                type="number"
                                min={1}
                                max={10000}
                                value={data.max_uses}
                                onChange={(e) => setData('max_uses', e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                            {errors.max_uses && <p className="text-xs text-red-600 mt-1">{errors.max_uses}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.invites.expires_in_days_optional", "Expires In (days, optional)")}</label>
                            <input
                                type="number"
                                min={1}
                                max={365}
                                value={data.expires_in_days}
                                onChange={(e) => setData('expires_in_days', e.target.value)}
                                placeholder={t("ui.pages.admin.invites.never", "Never")}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t("ui.pages.admin.invites.note_optional", "Note (optional)")}</label>
                            <input
                                type="text"
                                value={data.note}
                                onChange={(e) => setData('note', e.target.value)}
                                placeholder={t('ui.placeholders.partner_cohort', 'e.g. Partner cohort')}
                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {processing ? t("ui.pages.admin.invites.creating", "Creating…") : t("ui.pages.admin.invites.create_invite", "Create Invite")}
                        </button>
                    </div>
                </form>

                {/* Invites Table */}
                <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">{t("ui.pages.admin.invites.code", "Code")}</th>
                                    <th className="px-4 py-3">{t("admin.users.email", "Email")}</th>
                                    <th className="px-4 py-3">{t("ui.pages.admin.invites.uses", "Uses")}</th>
                                    <th className="px-4 py-3">{t("admin.users.status", "Status")}</th>
                                    <th className="px-4 py-3">{t("ui.pages.admin.invites.note", "Note")}</th>
                                    <th className="px-4 py-3 text-right">{t("studio.legend.actions", "Actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {invites.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                                            {t("ui.pages.admin.invites.no_invites_created_yet", "No invites created yet.")}</td>
                                    </tr>
                                )}
                                {invites.map((invite) => (
                                    <tr key={invite.id} className="hover:bg-slate-50">
                                        <td className="px-4 py-3 font-mono font-semibold text-[#192036]">
                                            {invite.code}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {invite.email ?? <span className="text-slate-400">{t("ui.pages.admin.invites.any", "Any")}</span>}
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {invite.uses_count} / {invite.max_uses ?? '∞'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {invite.is_valid ? (
                                                <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800">
                                                    {t("admin.users.active", "Active")}</span>
                                            ) : (
                                                <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-600">
                                                    {invite.revoked_at ? t("ui.pages.admin.invites.revoked", "Revoked") : t("ui.pages.admin.invites.inactive", "Inactive")}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-slate-500">
                                            {invite.note ?? '—'}
                                        </td>
                                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={() => copyLink(invite.register_url, invite.code)}
                                                className="text-xs font-semibold text-[#2c1f6d] hover:underline cursor-pointer"
                                            >
                                                {copiedCode === invite.code ? t("ui.pages.admin.invites.copied", "Copied!") : t("ui.pages.admin.invites.copy_link", "Copy Link")}
                                            </button>
                                            {invite.revoked_at === null && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/invites/${invite.id}/revoke`, {}, { preserveScroll: true })}
                                                    className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                                                >
                                                    {t("ui.pages.admin.invites.revoke", "Revoke")}</button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => router.delete(`/admin/invites/${invite.id}`, { preserveScroll: true })}
                                                className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                            >
                                                {t("admin.users.delete", "Delete")}</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
