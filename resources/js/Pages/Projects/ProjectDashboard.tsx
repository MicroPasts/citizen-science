import React, { useEffect, useState } from 'react';
import ExportDrawer from '../../Components/Projects/ExportDrawer';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { getEcho } from '../../lib/echo';
import { useProjectListUpdates } from '../../hooks/useProjectListUpdates';
import { useTranslation } from '../../hooks/useTranslation';

interface ProjectMeta {
    id: number;
    name: string;
    short_name: string;
    published: boolean;
    license: string;
    n_answers_default: number;
}

interface ProjectStats {
    tasks: number;
    completed_tasks: number;
    completion_pct: number;
    task_runs: number;
    avg_runs_per_task: number;
    results: number;
    annotations: number;
    volunteers: number;
    badges_issued: number;
}

interface DayPoint {
    day: string;
    label: string;
    runs: number;
}

interface Contributor {
    id: number;
    name: string;
    runs: number;
}

export default function ProjectDashboard({
    project,
    stats: initialStats,
    dailyVelocity,
    topContributors,
}: {
    project: ProjectMeta;
    stats: ProjectStats;
    dailyVelocity: DayPoint[];
    topContributors: Contributor[];
}) {
    const { t } = useTranslation();
    useProjectListUpdates(`project-tasks.${project.id}`, true, 'stats,dailyVelocity,topContributors');
    const [stats, setStats] = useState<ProjectStats>(initialStats);

    useEffect(() => {
        setStats(initialStats);
    }, [initialStats]);

    useEffect(() => {
        const echo = getEcho();
        if (!echo) {
            return;
        }

        const channelName = `campaign.${project.id}`;
        echo.channel(channelName).listen(
            '.campaign.progress',
            (payload: { delta?: { total_tasks?: number; completed_tasks?: number; progress_percent?: number } }) => {
                const delta = payload?.delta;
                if (!delta) {
                    return;
                }
                setStats((prev) => ({
                    ...prev,
                    tasks: delta.total_tasks ?? prev.tasks,
                    completed_tasks: delta.completed_tasks ?? prev.completed_tasks,
                    completion_pct: delta.progress_percent ?? prev.completion_pct,
                }));
            },
        );

        return () => {
            echo.leaveChannel(channelName);
        };
    }, [project.id]);
    const maxRuns = Math.max(1, ...dailyVelocity.map((d) => d.runs));

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-8">
                {/* Header */}
                <div className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Link href="/dashboard" className="hover:underline font-medium">
                                {t("nav.workspace", "Workspace")}</Link>
                            <span>/</span>
                            <Link
                                href={`/projects/${project.short_name}/manage`}
                                className="hover:underline font-medium"
                            >
                                {project.short_name}
                            </Link>
                            <span>/</span>
                            <span>{t("ui.pages.projects.project_dashboard.analytics", "Analytics")}</span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                            {project.name} {t("ui.pages.projects.project_dashboard.health_and_participation", "— Health & Participation")}</h1>
                        <p className="text-xs text-slate-500 mt-1">
                            {t("ui.pages.projects.create.license", "License:")}{project.license} {t("ui.pages.projects.project_dashboard.target_redundancy", "· Target redundancy:")}{project.n_answers_default} {t("ui.pages.projects.project_dashboard.answers_task", "answers/task")}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <ExportDrawer
                            projectShortName={project.short_name}
                            projectName={project.name}
                            buttonClassName="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                        />
                        <Link
                            href={`/projects/${project.short_name}/share-card`}
                            className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                        >
                            {t("ui.pages.projects.project_dashboard.qr_share_card", "QR Share Card")}</Link>
                        <Link
                            href={`/projects/${project.short_name}/manage`}
                            className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                        >
                            {t("ui.pages.projects.project_dashboard.manage_studio", "Manage Studio")}</Link>
                        <Link
                            href={`/projects/${project.short_name}/contribute`}
                            className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg transition"
                        >
                            {t("ui.pages.projects.manage.open_presenter", "Open Presenter →")}</Link>
                    </div>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                        { label: 'Tasks', value: stats.tasks, sub: `${stats.completed_tasks} completed (${stats.completion_pct}%)` },
                        { label: 'Task Runs', value: stats.task_runs, sub: `${stats.avg_runs_per_task} avg / task` },
                        { label: 'Volunteers', value: stats.volunteers, sub: `${stats.badges_issued} badges earned` },
                        { label: 'W3C Annotations', value: stats.annotations, sub: `${stats.results} consensus results` },
                    ].map((kpi) => (
                        <div
                            key={kpi.label}
                            className="p-5 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs"
                        >
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {kpi.label}
                            </p>
                            <p className="text-3xl font-bold mt-1.5">{kpi.value}</p>
                            <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
                        </div>
                    ))}
                </div>

                {/* 14-Day Velocity */}
                <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-lg font-bold">{t("ui.pages.analytics.14_day_contribution_velocity", "14-Day Contribution Velocity")}</h2>
                    <div className="grid grid-cols-14 gap-2 items-end h-36 pt-4">
                        {dailyVelocity.map((d) => {
                            const heightPct = Math.max(6, Math.round((d.runs / maxRuns) * 100));
                            return (
                                <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                                    <span className="text-[10px] font-mono text-slate-500">{d.runs}</span>
                                    <div
                                        className="w-full rounded-t-lg bg-[var(--theme-accent)]/85 transition-all"
                                        style={{ height: `${heightPct}%` }}
                                    />
                                    <span className="text-[9px] text-slate-400 truncate max-w-full">
                                        {d.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Top Contributors for This Project */}
                <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-lg font-bold">{t("ui.pages.projects.project_dashboard.top_project_contributors", "Top Project Contributors")}</h2>
                    {topContributors.length === 0 ? (
                        <p className="text-sm text-slate-500">
                            {t("ui.pages.projects.project_dashboard.no_authenticated_contributions_recorded_fo", "No authenticated contributions recorded for this project yet.")}</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                                        <th className="py-2 pr-4">{t("ui.pages.leaderboard.rank", "Rank")}</th>
                                        <th className="py-2 pr-4">{t("ui.pages.leaderboard.contributor", "Contributor")}</th>
                                        <th className="py-2">{t("ui.pages.analytics.task_runs", "Task Runs")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {topContributors.map((c, idx) => (
                                        <tr key={c.id}>
                                            <td className="py-2.5 pr-4 font-bold text-slate-500">#{idx + 1}</td>
                                            <td className="py-2.5 pr-4 font-semibold">{c.name}</td>
                                            <td className="py-2.5 font-mono font-bold text-[var(--theme-accent)]">
                                                {c.runs}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {/* Export Project Data (Registered Users) */}
                <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-lg font-bold">
                        {t("ui.pages.projects.project_dashboard.export_data", "Export Project Data")}
                    </h2>
                    <div className="flex flex-wrap gap-2">
                        {[
                            { label: "Tasks (JSON)", href: `/projects/${project.short_name}/export/tasks/json` },
                            { label: "Tasks (CSV)", href: `/projects/${project.short_name}/export/tasks/csv` },
                            { label: "Task Runs (JSON)", href: `/projects/${project.short_name}/export/task-runs/json` },
                            { label: "Task Runs (CSV)", href: `/projects/${project.short_name}/export/task-runs/csv` },
                            { label: "Results (JSON)", href: `/projects/${project.short_name}/export/results/json` },
                            { label: "Results (CSV)", href: `/projects/${project.short_name}/export/results/csv` },
                        ].map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
                            >
                                {item.label}
                            </a>
                        ))}
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}
