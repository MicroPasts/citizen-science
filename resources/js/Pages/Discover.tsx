import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../Layouts/AppLayout';
import Pagination, { type PaginationLink } from '../Components/Pagination';
import { useProjectListUpdates } from '../hooks/useProjectListUpdates';
import { useTranslation } from '../hooks/useTranslation';

interface DiscoveredProject {
    id: number;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
    feature_image_url?: string | null;
    license?: string | null;
    tasks_count: number;
    completed_tasks_count: number;
    task_runs_count: number;
    owner?: { id: number; name: string } | null;
}

const CARD_MOCKUPS = [
    '/themes/micropasts/cards/16552786364_ebaaa1775b_z.jpg',
    '/themes/micropasts/cards/3d-models.png',
    '/themes/micropasts/cards/loop.jpg',
];

export default function Discover({
    engine,
    filters,
    results,
    pagination,
    availableTemplates,
}: {
    engine: string;
    filters: { q: string; template: string; license: string };
    results: DiscoveredProject[];
    availableTemplates: { slug: string; name: string }[];
    pagination?: {
        current_page: number;
        last_page: number;
        total: number;
        from: number | null;
        to: number | null;
        links: PaginationLink[];
    };
}) {
    const { t } = useTranslation();
    useProjectListUpdates('projects', false, 'results,pagination,engine,availableTemplates');
    const [q, setQ] = useState(filters.q);
    const [template, setTemplate] = useState(filters.template);
    const [license, setLicense] = useState(filters.license);

    const run = (overrides?: Partial<typeof filters>) => {
        const next = { q, template, license, ...overrides };
        router.get(
            '/discover',
            {
                q: next.q || undefined,
                template: next.template || undefined,
                license: next.license || undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            {t("ui.pages.discover.typo_tolerant_instant_discovery", "Typo-Tolerant Instant Discovery")}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold text-[#192036] mt-0.5">
                            {t("ui.pages.discover.discover_heritage_and_science_projects", "Discover Heritage & Science Projects")}</h1>
                        <p className="text-sm text-slate-600 mt-1">
                            {t("ui.pages.discover.powered_by_meilisearch_search_across_title", "Powered by Meilisearch — search across titles, descriptions, goals, and partner attributions.")}</p>
                    </div>
                    <span className="px-3 py-1.5 text-[11px] font-mono font-bold uppercase bg-[#eef4f6] text-[#2c1f6d] border border-slate-200">
                        {t("ui.pages.discover.engine", "Engine:")}{engine}
                    </span>
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        run();
                    }}
                    className="p-4 bg-white border border-slate-200 shadow-xs grid sm:grid-cols-12 gap-3"
                >
                    <input
                        type="search"
                        value={q}
                        onChange={(e) => {
                            setQ(e.target.value);
                            run({ q: e.target.value });
                        }}
                        placeholder={t("ui.pages.discover.search_projects_typo_tolerant", "Search projects (typo tolerant)…")}
                        className="sm:col-span-6 px-3.5 py-2 border border-slate-300 bg-white text-sm"
                    />
                    <select
                        value={template}
                        onChange={(e) => {
                            setTemplate(e.target.value);
                            run({ template: e.target.value });
                        }}
                        className="sm:col-span-3 px-3 py-2 border border-slate-300 bg-white text-xs"
                    >
                        <option value="">{t("ui.pages.discover.all_templates", "All Templates")}</option>
                        {availableTemplates.map((item) => (
                            <option key={item.slug} value={item.slug}>{item.name}</option>
                        ))}
                    </select>
                    <select
                        value={license}
                        onChange={(e) => {
                            setLicense(e.target.value);
                            run({ license: e.target.value });
                        }}
                        className="sm:col-span-3 px-3 py-2 border border-slate-300 bg-white text-xs"
                    >
                        <option value="">{t("ui.pages.discover.all_licenses", "All Licenses")}</option>
                        <option value="CC0-1.0">CC0-1.0</option>
                        <option value="CC-BY-4.0">CC-BY-4.0</option>
                    </select>
                </form>

                {results.length === 0 ? (
                    <div className="p-10 bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">
                        {t("ui.pages.discover.no_matching_public_projects_found", "No matching public projects found.")}</div>
                ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {results.map((p, idx) => (
                            <Link
                                key={p.id}
                                href={`/projects/${p.short_name}/contribute`}
                                className="bg-white border border-slate-200 hover:border-[#2c1f6d] shadow-xs transition flex flex-col justify-between overflow-hidden group"
                            >
                                <div>
                                    <div className="relative aspect-[16/9] bg-[#192036] border-b border-slate-200 overflow-hidden">
                                        <img
                                            src={p.feature_image_url || CARD_MOCKUPS[idx % CARD_MOCKUPS.length]}
                                            alt={p.name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                                    </div>
                                    <div className="p-5 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <h2 className="text-base font-bold text-[#192036] group-hover:text-[#2c1f6d] transition">
                                                {p.name}
                                            </h2>
                                            {p.license && (
                                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                                    {p.license}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-600 line-clamp-3">
                                            {p.description}
                                        </p>
                                        <p className="text-xs font-medium text-slate-600">
                                            {p.tasks_count === 0
                                                ? t("ui.pages.discover.no_tasks_yet", "No tasks yet")
                                                : p.completed_tasks_count === p.tasks_count
                                                    ? t("ui.pages.analytics.completed", "Completed")
                                                    : `${p.completed_tasks_count} of ${p.tasks_count} tasks completed`}
                                        </p>
                                        {p.tasks_count > 0 && (
                                            <progress
                                                className="h-2 w-full accent-indigo-800"
                                                value={p.completed_tasks_count}
                                                max={p.tasks_count}
                                                aria-label={`${p.name}: ${p.completed_tasks_count} of ${p.tasks_count} tasks completed`}
                                            />
                                        )}
                                    </div>
                                </div>
                                <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs bg-slate-50/40">
                                    <span className="font-mono text-slate-500">
                                        {p.tasks_count} {t("ui.pages.discover.tasks", "tasks ·")}{p.task_runs_count} {t("ui.pages.admin.users.runs", "runs")}</span>
                                    <span className="font-semibold text-[#2c1f6d]">
                                        {p.tasks_count > 0 && p.completed_tasks_count === p.tasks_count ? t("ui.pages.discover.view_project", "View project") : t("project.contribute", "Contribute")} →
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}

                {pagination && (
                    <Pagination
                        links={pagination.links}
                        from={pagination.from}
                        to={pagination.to}
                        total={pagination.total}
                        lastPage={pagination.last_page}
                    />
                )}
            </div>
        </AppLayout>
    );
}
