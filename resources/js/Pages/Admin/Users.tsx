import { useTranslation } from '../../hooks/useTranslation';
import React, { useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';

interface ManagedUser {
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'curator' | 'moderator' | 'volunteer';
    is_active: boolean;
    api_rate_limit_per_minute: number | null;
    leaderboard_opt_in: boolean;
    mfa_enabled: boolean;
    mfa_pending: boolean;
    oauth_provider?: string | null;
    projects_count: number;
    runs_count: number;
    created_at: string;
}

interface PaginatedUsers {
    data: ManagedUser[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface ExportAuditEntry {
    id: number;
    action: string;
    format: string;
    record_count: number;
    ip_address: string | null;
    actor_name: string;
    actor_email: string;
    created_at: string;
}

function ApiRateLimitForm({ user }: { user: ManagedUser }) {
    const { t } = useTranslation();
    const form = useForm({ api_rate_limit_per_minute: user.api_rate_limit_per_minute?.toString() ?? '' });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        form.transform((data) => ({
            api_rate_limit_per_minute: data.api_rate_limit_per_minute === '' ? null : Number(data.api_rate_limit_per_minute),
        }));
        form.patch(`/admin/users/${user.id}/api-rate-limit`, { preserveScroll: true });
    };

    return (
        <form onSubmit={submit} className="space-y-1">
            <div className="flex items-center gap-1">
                <input
                    type="number"
                    min="1"
                    max="100000"
                    step="1"
                    value={form.data.api_rate_limit_per_minute}
                    onChange={(event) => form.setData('api_rate_limit_per_minute', event.target.value)}
                    aria-label={`API requests per minute for ${user.name}`}
                    aria-describedby={`api-limit-help-${user.id}`}
                    placeholder="120"
                    className="w-20 px-2 py-1 border border-slate-300 text-xs"
                />
                <button type="submit" disabled={form.processing} className="px-2 py-1 text-xs font-semibold border border-slate-300 cursor-pointer disabled:opacity-60">
                    {t("ui.pages.admin.users.save", "Save")}</button>
            </div>
            <p id={`api-limit-help-${user.id}`} className="text-xs text-slate-500">{t("ui.pages.admin.users.blank_default_120_min", "Blank: default 120/min")}</p>
            {form.errors.api_rate_limit_per_minute && <p role="alert" className="text-xs text-red-700">{form.errors.api_rate_limit_per_minute}</p>}
        </form>
    );
}

export default function AdminUsers({
    users,
    filters,
    roleCounts,
    exportAuditLogs = [],
}: {
    users: PaginatedUsers;
    filters: { search: string; role: string };
    roleCounts: { admin: number; curator: number; moderator: number; volunteer: number };
    exportAuditLogs?: ExportAuditEntry[];
}) {
    const { t } = useTranslation();
    const { auth, siteSettings } = usePage<{
        auth: { user: { id: number } | null };
        siteSettings?: { support_enabled?: boolean };
    }>().props;
    const [search, setSearch] = useState(filters.search);
    const [role, setRole] = useState(filters.role);
    const [showAddUser, setShowAddUser] = useState(false);
    const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'volunteer' });

    const createUser = (e: React.FormEvent) => {
        e.preventDefault();
        router.post('/admin/users', newUser, {
            preserveScroll: true,
            onSuccess: () => {
                setNewUser({ name: '', email: '', password: '', role: 'volunteer' });
                setShowAddUser(false);
            },
        });
    };

    const applyFilters = (nextSearch = search, nextRole = role) => {
        router.get(
            '/admin/users',
            { search: nextSearch || undefined, role: nextRole || undefined },
            { preserveState: true, replace: true }
        );
    };

    const updateUser = (u: ManagedUser, nextRole: ManagedUser['role'], nextActive: boolean) => {
        router.patch(`/admin/users/${u.id}`, { role: nextRole, is_active: nextActive }, { preserveScroll: true });
    };

    const deleteUser = (u: ManagedUser) => {
        if (!confirm(`Permanently delete ${u.name} (${u.email})?`)) return;
        router.delete(`/admin/users/${u.id}`, { preserveScroll: true });
    };

    const revokeMfa = (u: ManagedUser) => {
        if (!confirm(`Revoke MFA authenticator device and recovery codes for ${u.name} (${u.email})?`)) return;
        router.post(`/admin/users/${u.id}/revoke-mfa`, {}, { preserveScroll: true });
    };

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="p-6 sm:p-7 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            {t("admin.users.eyebrow", "RBAC Administration")}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                            {t('admin.users.title', 'User Accounts & Roles')}
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            {t("admin.users.description", "Manage platform roles (Admin, Curator, Moderator, Volunteer) and account status.")}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono px-3 py-1.5 border border-slate-200 bg-slate-50">
                            {users.total} {t("admin.users.total_accounts", "total accounts")}</span>
                        <button
                            type="button"
                            onClick={() => setShowAddUser((v) => !v)}
                            className="px-3.5 py-2 text-xs uppercase tracking-wider font-semibold bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-700 transition cursor-pointer"
                        >
                            + {t('admin.users.add', 'Add User')}
                        </button>
                        <a
                            href={`/admin/users/export/csv?search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}`}
                            className="px-3.5 py-2 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] transition"
                        >
                            {t('admin.users.export_csv', 'Export CSV')}
                        </a>
                        <a
                            href={`/admin/users/export/json?search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}`}
                            className="px-3.5 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] transition"
                        >
                            {t('admin.users.export_json', 'Export JSON')}
                        </a>
                    </div>
                </div>

                {showAddUser && (
                    <form
                        onSubmit={createUser}
                        className="p-4 bg-white border border-slate-200 grid sm:grid-cols-5 gap-3 items-end"
                    >
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("badge.admin.name", "Name")}</label>
                            <input
                                type="text"
                                required
                                value={newUser.name}
                                onChange={(e) => setNewUser((p) => ({ ...p, name: e.target.value }))}
                                className="w-full px-2.5 py-1.5 border border-slate-300 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("admin.users.email", "Email")}</label>
                            <input
                                type="email"
                                required
                                value={newUser.email}
                                onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                                className="w-full px-2.5 py-1.5 border border-slate-300 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("admin.users.password", "Password (min 8)")}</label>
                            <input
                                type="password"
                                required
                                minLength={8}
                                value={newUser.password}
                                onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                                className="w-full px-2.5 py-1.5 border border-slate-300 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">{t("admin.users.role", "Role")}</label>
                            <select
                                value={newUser.role}
                                onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                                className="w-full px-2.5 py-1.5 border border-slate-300 text-xs bg-white"
                            >
                                <option value="volunteer">{t("admin.users.volunteer", "Volunteer")}</option>
                                <option value="curator">{t("admin.users.curator", "Curator")}</option>
                                <option value="moderator">{t("admin.users.moderator", "Moderator")}</option>
                                <option value="admin">{t("nav.admin", "Admin")}</option>
                            </select>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="submit"
                                className="px-3 py-1.5 text-xs font-semibold bg-[#2c1f6d] text-white cursor-pointer"
                            >
                                {t("admin.users.create", "Create")}</button>
                            <button
                                type="button"
                                onClick={() => setShowAddUser(false)}
                                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 text-slate-600 cursor-pointer"
                            >
                                {t("admin.users.cancel", "Cancel")}</button>
                        </div>
                    </form>
                )}

                {/* Role KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {(
                        [
                            ['Admins', roleCounts.admin, 'Full system & RBAC access'],
                            ['Curators', roleCounts.curator, 'Create & manage projects'],
                            ['Moderators', roleCounts.moderator, 'QA & Talk moderation'],
                            ['Volunteers', roleCounts.volunteer, 'Contribute & earn badges'],
                        ] as const
                    ).map(([label, count, desc]) => (
                        <div
                            key={label}
                            className="p-4 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs"
                        >
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {label}
                            </p>
                            <p className="text-2xl font-bold mt-1">{count}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
                        </div>
                    ))}
                </div>

                {/* Filter Bar */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        applyFilters();
                    }}
                    className="p-4 bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-wrap gap-3 items-center"
                >
                    <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t("admin.users.search", "Search by name or email…")}
                        className="flex-1 min-w-[200px] px-3.5 py-2 border border-slate-200 bg-white text-sm"
                    />
                    <select
                        value={role}
                        onChange={(e) => {
                            setRole(e.target.value);
                            applyFilters(search, e.target.value);
                        }}
                        className="px-3.5 py-2 border border-slate-200 bg-white text-sm"
                    >
                        <option value="">{t('admin.users.all_roles', 'All Roles')}</option>
                        <option value="admin">{t("nav.admin", "Admin")}</option>
                        <option value="curator">{t("admin.users.curator", "Curator")}</option>
                        <option value="moderator">{t("admin.users.moderator", "Moderator")}</option>
                        <option value="volunteer">{t("admin.users.volunteer", "Volunteer")}</option>
                    </select>
                    <button
                        type="submit"
                        className="px-4 py-2 bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] text-sm font-semibold cursor-pointer"
                    >
                        {t("common.filter", "Filter")}</button>
                </form>

                {/* Users Table */}
                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                                <th className="py-3 px-4">{t("admin.users.user", "User")}</th>
                                <th className="py-3 px-4">{t("admin.users.role", "Role")}</th>
                                <th className="py-3 px-4">{t("admin.users.status", "Status")}</th>
                                <th className="py-3 px-4">{t("admin.users.api_limit", "API limit/min")}</th>
                                <th className="py-3 px-4">{t("admin.users.mfa", "MFA")}</th>
                                <th className="py-3 px-4">{t("admin.users.activity", "Activity")}</th>
                                <th className="py-3 px-4 text-right">{t("studio.legend.actions", "Actions")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {users.data.map((u) => {
    const { t } = useTranslation();
                                const isSelf = auth.user?.id === u.id;
                                return (
                                    <tr key={u.id} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-4">
                                            <div className="font-semibold">{u.name}</div>
                                            <div className="text-xs text-slate-500">{u.email}</div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <select
                                                value={u.role}
                                                disabled={isSelf}
                                                onChange={(e) =>
                                                    updateUser(
                                                        u,
                                                        e.target.value as ManagedUser['role'],
                                                        u.is_active
                                                    )
                                                }
                                                className="px-2.5 py-1.5 border border-slate-200 bg-white text-xs font-semibold disabled:opacity-60"
                                            >
                                                <option value="admin">{t("nav.admin", "Admin")}</option>
                                                <option value="curator">{t("admin.users.curator", "Curator")}</option>
                                                <option value="moderator">{t("admin.users.moderator", "Moderator")}</option>
                                                <option value="volunteer">{t("admin.users.volunteer", "Volunteer")}</option>
                                            </select>
                                        </td>
                                        <td className="py-3 px-4">
                                            <button
                                                type="button"
                                                disabled={isSelf}
                                                onClick={() => updateUser(u, u.role, !u.is_active)}
                                                className={`px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                                                    u.is_active
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                        : 'bg-red-50 text-red-700 border border-red-200'
                                                }`}
                                            >
                                                {u.is_active ? t("admin.users.active", "Active") : t("admin.users.suspended", "Suspended")}
                                            </button>
                                        </td>
                                        <td className="py-3 px-4">
                                            <ApiRateLimitForm user={u} />
                                        </td>
                                        <td className="py-3 px-4">
                                            {u.mfa_enabled ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    {t("admin.users.active", "Active")}</span>
                                            ) : u.mfa_pending ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                                                    {t("admin.users.pending", "Pending")}</span>
                                            ) : (
                                                <span className="text-xs text-slate-400">{t("admin.users.off", "Off")}</span>
                                            )}
                                        </td>
                                        <td className="py-3 px-4 text-xs text-slate-600 font-mono">
                                            {u.projects_count} {t("ui.pages.admin.users.proj", "proj ·")}{u.runs_count} {t("ui.pages.admin.users.runs", "runs")}</td>
                                        <td className="py-3 px-4 text-right space-x-2">
                                            {(u.mfa_enabled || u.mfa_pending) && (
                                                <button
                                                    type="button"
                                                    onClick={() => revokeMfa(u)}
                                                    className="px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 cursor-pointer"
                                                >
                                                    {t("admin.users.revoke_mfa", "Revoke MFA")}</button>
                                            )}
                                            {siteSettings?.support_enabled && (
                                                <select
                                                    defaultValue=""
                                                    aria-label={`Grant supporter badge to ${u.name}`}
                                                    onChange={(e) => {
                                                        const tier = e.target.value;
                                                        if (!tier) return;
                                                        router.post(`/admin/users/${u.id}/supporter-badge`, { tier });
                                                        e.target.value = '';
                                                    }}
                                                    className="px-2 py-1 text-xs border border-slate-200 bg-white text-slate-700 cursor-pointer"
                                                >
                                                    <option value="">🏅 {t('admin.users.grant_badge', 'Grant Badge…')}</option>
                                                    <option value="friend">{t("ui.pages.admin.users.friend_5_mo", "Friend ($5/mo)")}</option>
                                                    <option value="gemini">{t("ui.pages.admin.users.gemini_ai_15_mo", "Gemini AI ($15/mo)")}</option>
                                                    <option value="hosting">{t("ui.pages.admin.users.hosting_30_mo", "Hosting ($30/mo)")}</option>
                                                    <option value="patron">{t("ui.pages.admin.users.patron_100", "Patron ($100+)")}</option>
                                                </select>
                                            )}
                                            {!isSelf && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/users/${u.id}/impersonate`)}
                                                    className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
                                                >
                                                    {t("admin.users.impersonate", "Impersonate")}</button>
                                            )}
                                            {!isSelf && (
                                                <button
                                                    type="button"
                                                    onClick={() => deleteUser(u)}
                                                    className="px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 border border-red-200 cursor-pointer"
                                                >
                                                    {t("admin.users.delete", "Delete")}</button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {users.last_page > 1 && (
                    <div className="flex justify-center gap-1.5">
                        {users.links.map((link, idx) => (
                            <Link
                                key={idx}
                                href={link.url || '#'}
                                preserveScroll
                                className={`px-3 py-1.5 text-xs font-semibold border ${
                                    link.active
                                        ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] border-[var(--theme-accent)]'
                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                } ${!link.url ? 'opacity-40 pointer-events-none' : ''}`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
                {/* Audited Data Export Log */}
                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm">
                    <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-sm font-bold uppercase tracking-wider text-[#192036]">
                                {t("admin.users.export_audit_title", "User Data Export Audit Log")}</h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {t("admin.users.export_audit_description", "Immutable record of every CSV/JSON user data export — tracks who downloaded data, when, how many records, and from which IP.")}</p>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                            {t("admin.users.last_events", "Last")}{exportAuditLogs.length} {t("admin.users.events", "events")}</span>
                    </div>
                    {exportAuditLogs.length === 0 ? (
                        <div className="p-6 text-xs text-slate-500 text-center">
                            {t("admin.users.no_exports", "No user data exports have been recorded yet.")}</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="py-2.5 px-4">{t("admin.users.timestamp", "Timestamp (UTC)")}</th>
                                        <th className="py-2.5 px-4">{t("nav.admin", "Admin")}</th>
                                        <th className="py-2.5 px-4">{t("admin.users.format", "Format")}</th>
                                        <th className="py-2.5 px-4">{t("admin.users.records", "Records")}</th>
                                        <th className="py-2.5 px-4">{t("admin.users.ip_address", "IP Address")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {exportAuditLogs.map((log) => (
                                        <tr key={log.id} className="hover:bg-slate-50/70">
                                            <td className="py-2.5 px-4 font-mono text-slate-700">
                                                {log.created_at}
                                            </td>
                                            <td className="py-2.5 px-4">
                                                <span className="font-semibold text-slate-800">{log.actor_name}</span>{' '}
                                                <span className="text-slate-500">({log.actor_email})</span>
                                            </td>
                                            <td className="py-2.5 px-4">
                                                <span className="px-2 py-0.5 font-mono font-bold bg-[#2c1f6d]/10 text-[#2c1f6d] border border-[#2c1f6d]/20">
                                                    {log.format}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-4 font-mono">{log.record_count}</td>
                                            <td className="py-2.5 px-4 font-mono text-slate-500">
                                                {log.ip_address ?? '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
