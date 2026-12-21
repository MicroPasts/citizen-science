import { useTranslation } from '../../hooks/useTranslation';
import React from 'react';
import { router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';

interface ManagedTemplate {
    id: number;
    slug: string;
    name: string;
    short_label: string;
    category: string;
    kind: 'component' | 'schema';
    description: string;
    is_enabled: boolean;
    projects_count: number;
}

export default function AdminTemplates({
    templates,
    autoEnableNew,
}: {
    templates: ManagedTemplate[];
    autoEnableNew: boolean;
}) {
    const { t: tr } = useTranslation();
    const enabledCount = templates.filter((t) => t.is_enabled).length;

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="p-6 sm:p-7 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            {tr("ui.pages.admin.templates.template_auto_discovery_and_governance", "Template Auto-Discovery & Governance")}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#192036] mt-0.5">
                            {tr("menu.admin_templates", "Presenter Templates")}</h1>
                        <p className="text-sm text-slate-600 mt-1">
                            {tr("ui.pages.admin.templates.drop_any_new", "Drop any new")}<code>{tr("ui.pages.admin.templates.json", ".json")}</code> {tr("ui.pages.admin.templates.manifest_into", "manifest into")}{' '}
                            <code className="text-xs bg-slate-100 px-1.5 py-0.5">
                                {tr("ui.pages.admin.templates.resources_js_presenters_templates", "resources/js/Presenters/templates/")}</code>{' '}
                            {tr("ui.pages.admin.templates.to_auto_discover_it_here_then_enable_or_di", "to auto-discover it here, then enable or disable templates on a case-by-case basis.")}</p>
                    </div>
                    <span className="px-3 py-1.5 text-xs font-mono bg-[#eef4f6] text-[#2c1f6d] border border-slate-200 font-bold">
                        {enabledCount} / {templates.length} {tr("ui.pages.admin.templates.enabled", "enabled")}</span>
                </div>

                {/* Auto-Enable Policy Toggle */}
                <div className="p-5 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="text-sm font-bold text-[#192036]">
                            {tr("ui.pages.admin.templates.auto_enable_newly_discovered_templates", "Auto-Enable Newly Discovered Templates")}</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {tr("ui.pages.admin.templates.when_turned_off_newly_added_templates_appe", "When turned off, newly added templates appear here as")}<strong>{tr("admin.templates.disabled", "Disabled")}</strong> {tr("ui.pages.admin.templates.until_an_administrator_explicitly_enables_", "until an administrator explicitly enables them.")}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() =>
                            router.post(
                                '/admin/templates/policy',
                                { auto_enable_new: !autoEnableNew },
                                { preserveScroll: true }
                            )
                        }
                        className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold border cursor-pointer transition ${
                            autoEnableNew
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                        }`}
                    >
                        {autoEnableNew ? tr("ui.pages.admin.templates.auto_enable_on", "Auto-Enable: ON") : tr("ui.pages.admin.templates.require_admin_approval", "Require Admin Approval")}
                    </button>
                </div>

                {/* Discovered Templates Table */}
                <div className="bg-white border border-slate-200 shadow-xs overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="py-3 px-4">{tr("ui.pages.admin.templates.template", "Template")}</th>
                                <th className="py-3 px-4">{tr("ui.pages.admin.templates.category", "Category")}</th>
                                <th className="py-3 px-4">{tr("ui.pages.admin.templates.kind", "Kind")}</th>
                                <th className="py-3 px-4">{tr("nav.projects", "Projects")}</th>
                                <th className="py-3 px-4 text-right">{tr("admin.users.status", "Status")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {templates.map((t) => (
                                <tr key={t.id} className="hover:bg-slate-50/70">
                                    <td className="py-3.5 px-4">
                                        <div className="font-bold text-[#192036]">{t.name}</div>
                                        <div className="text-xs text-slate-500 mt-0.5">{t.description}</div>
                                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                            {t.slug}
                                        </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                                        {t.category}
                                    </td>
                                    <td className="py-3.5 px-4">
                                        <span className="inline-block whitespace-nowrap px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                                            {t.kind === 'component' ? tr("ui.pages.admin.templates.react_component", "React Component") : tr("ui.pages.admin.templates.adaptive_schema", "Adaptive Schema")}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                                        {t.projects_count}
                                    </td>
                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(
                                                    `/admin/templates/${t.id}/toggle`,
                                                    {},
                                                    { preserveScroll: true }
                                                )
                                            }
                                            className={`px-3.5 py-1.5 text-xs uppercase tracking-wider font-semibold border cursor-pointer transition ${
                                                t.is_enabled
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                                    : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                                            }`}
                                        >
                                            {t.is_enabled ? tr('admin.templates.enabled', 'Enabled') : tr('admin.templates.disabled', 'Disabled')}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
