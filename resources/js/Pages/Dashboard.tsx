import React, { useMemo, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import AppLayout from '../Layouts/AppLayout';
import Pagination, { type Paginated } from '../Components/Pagination';
import { useProjectListUpdates } from '../hooks/useProjectListUpdates';
import { useTranslation } from '../hooks/useTranslation';

interface DashboardProject {
    id: number;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
    theme: string;
    published: boolean;
    visibility?: 'public' | 'unlisted' | 'invite_only' | 'draft';
    tasks_count: number;
    completed_tasks_count: number;
    task_runs_count: number;
}

const VISIBILITY_META: Record<
    'public' | 'unlisted' | 'invite_only' | 'draft',
    { label: string; textClass: string; dotClass: string }
> = {
    public: { label: 'Public', textClass: 'text-emerald-700', dotClass: 'bg-emerald-500' },
    invite_only: { label: 'Invite Only', textClass: 'text-indigo-700', dotClass: 'bg-indigo-500' },
    unlisted: { label: 'Unlisted', textClass: 'text-sky-700', dotClass: 'bg-sky-500' },
    draft: { label: 'Draft', textClass: 'text-amber-700', dotClass: 'bg-amber-500' },
};

function getVisibility(project: DashboardProject): 'public' | 'unlisted' | 'invite_only' | 'draft' {
    if (project.visibility && project.visibility in VISIBILITY_META) {
        return project.visibility;
    }
    return project.published ? 'public' : 'draft';
}

const CARD_MOCKUPS = [
    '/themes/micropasts/cards/16552786364_ebaaa1775b_z.jpg',
    '/themes/micropasts/cards/3d-models.png',
    '/themes/micropasts/cards/loop.jpg',
];

export default function Dashboard({
    projects: projectsProp,
}: {
    projects: Paginated<DashboardProject> | DashboardProject[];
}) {
    const { t } = useTranslation();
    const { auth } = usePage<{ auth?: { user?: { id: number; can_create_projects?: boolean } | null } }>().props;
    useProjectListUpdates(auth?.user ? `project-owner.${auth.user.id}` : null, true, 'projects');
    const projects = Array.isArray(projectsProp) ? projectsProp : projectsProp.data;
    const pagination = Array.isArray(projectsProp) ? null : projectsProp;
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<'all' | 'public' | 'invite_only' | 'unlisted' | 'draft'>('all');

    const totalTasks = projects.reduce((sum, p) => sum + p.tasks_count, 0);
    const totalCompleted = projects.reduce((sum, p) => sum + p.completed_tasks_count, 0);
    const totalRuns = projects.reduce((sum, p) => sum + p.task_runs_count, 0);
    const overallPct = totalTasks > 0 ? Math.round((totalCompleted / totalTasks) * 100) : 0;

    const filteredProjects = useMemo(() => {
        return projects.filter((p) => {
            const vis = getVisibility(p);
            if (filter !== 'all' && vis !== filter) return false;
            if (query.trim() !== '') {
                const q = query.toLowerCase();
                return (
                    p.name.toLowerCase().includes(q) ||
                    p.short_name.toLowerCase().includes(q) ||
                    (p.description ?? '').toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [projects, filter, query]);

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-6">
                {/* Workspace Header */}
                <div className="p-6 sm:p-7 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            {t("ui.pages.dashboard.curator_workspace", "Curator Workspace")}</p>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                            {t("ui.pages.dashboard.your_projects", "Your Projects")}</h1>
                        <p className="text-sm text-slate-500 mt-1">
                            {t("ui.pages.dashboard.build_presenters_import_tasks_and_monitor_", "Build presenters, import tasks, and monitor crowdsourcing progress.")}</p>
                    </div>
                    {auth?.user?.can_create_projects && (
                        <Link
                            href="/projects/create"
                            className="inline-flex items-center px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg hover:opacity-95 transition"
                        >
                            {t("nav.new_project", "+ New Project")}</Link>
                    )}
                </div>

                {/* Tight KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                        { label: 'Projects', value: projects.length, sub: `${projects.filter((p) => p.published).length} published` },
                        { label: 'Total Tasks', value: totalTasks, sub: 'Across all projects' },
                        { label: 'Completed', value: totalCompleted, sub: `${overallPct}% overall` },
                        { label: 'Contributions', value: totalRuns, sub: 'Total task runs' },
                    ].map((kpi) => (
                        <div
                            key={kpi.label}
                            className="p-4 sm:p-5 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs"
                        >
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {kpi.label}
                            </p>
                            <p className="text-2xl sm:text-3xl font-bold mt-1.5 tracking-tight">
                                {kpi.value}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
                        </div>
                    ))}
                </div>

                {/* Search & Filter Bar */}
                {projects.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-semibold">
                            {(
                                [
                                    ['all', 'All'],
                                    ['public', 'Public'],
                                    ['invite_only', 'Invite Only'],
                                    ['unlisted', 'Unlisted'],
                                    ['draft', 'Drafts'],
                                ] as const
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setFilter(key)}
                                    className={`px-3.5 py-1.5 rounded-lg cursor-pointer transition ${
                                        filter === key
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t("ui.pages.dashboard.filter_projects", "Filter projects…")}
                            className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm shadow-2xs focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30 focus:border-[var(--theme-accent)] transition"
                        />
                    </div>
                )}

                {/* Project Grid */}
                {projects.length === 0 ? (
                    <div className="p-12 rounded-2xl bg-[var(--theme-surface)] border border-dashed border-slate-300 text-center space-y-3">
                        <p className="text-lg font-bold">{t("ui.pages.dashboard.no_projects_yet", "No projects yet")}</p>
                        <p className="text-sm text-slate-500 max-w-md mx-auto">
                            {t("ui.pages.dashboard.create_your_first_project_to_configure_a_p", "Create your first project to configure a presenter, import tasks, and start collecting contributions.")}</p>
                        {auth?.user?.can_create_projects && (
                            <Link
                                href="/projects/create"
                                className="inline-block mt-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg transition"
                            >
                                {t("ui.pages.dashboard.create_project", "Create Project")}</Link>
                        )}
                    </div>
                ) : filteredProjects.length === 0 ? (
                    <div className="p-10 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] text-center text-sm text-slate-500">
                        {t("ui.pages.dashboard.no_projects_match_your_current_filter", "No projects match your current filter.")}</div>
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredProjects.map((project, idx) => {
    const { t } = useTranslation();
                            const pct =
                                project.tasks_count > 0
                                    ? Math.round((project.completed_tasks_count / project.tasks_count) * 100)
                                    : 0;
                            const vis = VISIBILITY_META[getVisibility(project)];

                            return (
                                <article
                                    key={project.id}
                                    className="group overflow-hidden rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm hover:shadow-lg transition flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="relative h-32 w-full overflow-hidden bg-[#192036]">
                                            <img
                                                src={CARD_MOCKUPS[idx % CARD_MOCKUPS.length]}
                                                alt={project.name}
                                                className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                                            <span
                                                className={`absolute top-3 left-3 inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 bg-white/95 shadow-xs ${vis.textClass}`}
                                            >
                                                <span className={`w-1.5 h-1.5 rounded-full ${vis.dotClass}`} />
                                                {vis.label}
                                            </span>
                                            {project.logo_url && (
                                                <div className="absolute bottom-2.5 left-3 z-10 bg-white/95 backdrop-blur-xs border border-slate-200 border-l-2 border-l-[#f59e0b] px-2 py-1 shadow-sm flex items-center justify-center">
                                                    <img
                                                        src={project.logo_url}
                                                        alt={`${project.name} logo`}
                                                        className="h-5 max-w-[90px] w-auto object-contain rounded-none"
                                                    />
                                                </div>
                                            )}
                                            <span className="absolute bottom-2.5 right-3 text-[11px] font-medium px-2 py-0.5 bg-black/70 text-white">
                                                {project.task_runs_count} {t("ui.pages.admin.users.runs", "runs")}</span>
                                        </div>

                                        <div className="p-5 space-y-4">
                                            <div className="space-y-1">
                                                <h2 className="text-base font-bold tracking-tight truncate">
                                                    {project.name}
                                                </h2>
                                                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                                    {project.description || 'No description provided.'}
                                                </p>
                                            </div>

                                            <div className="space-y-1.5">
                                                <div className="flex justify-between text-xs font-medium text-slate-600">
                                                    <span>
                                                        {project.completed_tasks_count} / {project.tasks_count} {t("ui.pages.classrooms.index.tasks", "tasks")}</span>
                                                    <span>{pct}%</span>
                                                </div>
                                                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-[var(--theme-accent)] transition-all"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="px-5 pb-5 pt-1 flex items-center gap-2.5">
                                        <Link
                                            href={`/projects/${project.short_name}/manage`}
                                            className="flex-1 text-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm hover:shadow-md hover:opacity-95 transition"
                                        >
                                            {t("ui.pages.dashboard.manage_and_studio", "Manage & Studio")}</Link>
                                        <Link
                                            href={`/projects/${project.short_name}/contribute`}
                                            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white shadow-2xs hover:shadow-sm hover:bg-slate-50 transition"
                                        >
                                            {t("ui.pages.dashboard.contribute", "Contribute →")}</Link>
                                    </div>
                                </article>
                            );
                        })}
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
