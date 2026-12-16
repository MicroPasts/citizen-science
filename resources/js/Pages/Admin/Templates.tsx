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
                            Template Auto-Discovery &amp; Governance
                        </p>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#192036] mt-0.5">
                            Presenter Templates
                        </h1>
                        <p className="text-sm text-slate-600 mt-1">
                            Drop any new <code>.json</code> manifest into{' '}
                            <code className="text-xs bg-slate-100 px-1.5 py-0.5">
                                resources/js/Presenters/templates/
                            </code>{' '}
                            to auto-discover it here, then enable or disable templates on a case-by-case basis.
                        </p>
                    </div>
                    <span className="px-3 py-1.5 text-xs font-mono bg-[#eef4f6] text-[#2c1f6d] border border-slate-200 font-bold">
                        {enabledCount} / {templates.length} enabled
                    </span>
                </div>

                {/* Auto-Enable Policy Toggle */}
                <div className="p-5 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="text-sm font-bold text-[#192036]">
                            Auto-Enable Newly Discovered Templates
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            When turned off, newly added templates appear here as <strong>Disabled</strong> until an administrator explicitly enables them.
                        </p>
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
                        {autoEnableNew ? 'Auto-Enable: ON' : 'Require Admin Approval'}
                    </button>
                </div>

                {/* Discovered Templates Table */}
                <div className="bg-white border border-slate-200 shadow-xs overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="py-3 px-4">Template</th>
                                <th className="py-3 px-4">Category</th>
                                <th className="py-3 px-4">Kind</th>
                                <th className="py-3 px-4">Projects</th>
                                <th className="py-3 px-4 text-right">Status</th>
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
                                            {t.kind === 'component' ? 'React Component' : 'Adaptive Schema'}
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
