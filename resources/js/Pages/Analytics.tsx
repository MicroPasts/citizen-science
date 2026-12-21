import React from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../Layouts/AppLayout';
import { useTranslation } from '../hooks/useTranslation';

interface Summary {
    projects: number;
    tasks: number;
    completed_tasks: number;
    task_runs: number;
    unique_contributors: number;
    badges_issued: number;
}

interface DayPoint {
    day: string;
    label: string;
    runs: number;
}

interface ProjectHealth {
    id: number;
    name: string;
    short_name: string;
    published: boolean;
    tasks_count: number;
    completed_tasks_count: number;
    task_runs_count: number;
    results_count: number;
    volunteers: number;
    completion_pct: number;
    health: 'Completed' | 'Healthy' | 'Needs Volunteers' | 'No Tasks';
}

export default function Analytics({
    summary,
    dailyVelocity,
    projects,
}: {
    summary: Summary;
    dailyVelocity: DayPoint[];
    projects: ProjectHealth[];
}) {
    const { t } = useTranslation();
    const maxRuns = Math.max(1, ...dailyVelocity.map((d) => d.runs));

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-8">
                <div className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {t("ui.pages.analytics.platform_telemetry", "Platform Telemetry")}</p>
                    <h1 className="text-3xl font-bold tracking-tight mt-0.5">
                        {t("ui.pages.analytics.project_health_and_participation", "Project Health & Participation")}</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {t("ui.pages.analytics.live_overview_of_crowdsourcing_velocity_co", "Live overview of crowdsourcing velocity, completion progress, and volunteer participation.")}</p>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    {[
                        { label: 'Projects', value: summary.projects },
                        { label: 'Tasks', value: summary.tasks },
                        { label: 'Completed', value: summary.completed_tasks },
                        { label: 'Task Runs', value: summary.task_runs },
                        { label: 'Contributors', value: summary.unique_contributors },
                        { label: 'Badges Issued', value: summary.badges_issued },
                    ].map((kpi) => (
                        <div
                            key={kpi.label}
                            className="p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs"
                        >
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                {kpi.label}
                            </p>
                            <p className="text-2xl font-bold mt-1.5">{kpi.value}</p>
                        </div>
                    ))}
                </div>

                {/* 14-Day Participation Chart */}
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
                                        title={`${d.label}: ${d.runs} runs`}
                                    />
                                    <span className="text-[9px] text-slate-400 truncate max-w-full">
                                        {d.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Project Health Table */}
                <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-lg font-bold">{t("ui.pages.analytics.project_health_breakdown", "Project Health Breakdown")}</h2>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                                    <th className="py-2.5 pr-4">{t("ui.pages.analytics.project", "Project")}</th>
                                    <th className="py-2.5 pr-4">{t("nav.health", "Health")}</th>
                                    <th className="py-2.5 pr-4">{t("ui.pages.analytics.completion", "Completion")}</th>
                                    <th className="py-2.5 pr-4">{t("ui.pages.analytics.runs", "Runs")}</th>
                                    <th className="py-2.5">{t("admin.users.volunteers", "Volunteers")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {projects.map((p) => (
                                    <tr key={p.id}>
                                        <td className="py-3 pr-4 font-semibold">
                                            <Link
                                                href={`/projects/${p.short_name}/contribute`}
                                                className="hover:text-[var(--theme-accent)] hover:underline"
                                            >
                                                {p.name}
                                            </Link>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <span
                                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                    p.health === 'Completed'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : p.health === 'Healthy'
                                                        ? 'bg-sky-50 text-sky-700'
                                                        : p.health === 'Needs Volunteers'
                                                        ? 'bg-amber-50 text-amber-700'
                                                        : 'bg-slate-100 text-slate-500'
                                                }`}
                                            >
                                                {p.health}
                                            </span>
                                        </td>
                                        <td className="py-3 pr-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-24 h-2 rounded-full bg-slate-100 overflow-hidden">
                                                    <div
                                                        className="h-full bg-[var(--theme-accent)]"
                                                        style={{ width: `${p.completion_pct}%` }}
                                                    />
                                                </div>
                                                <span className="text-xs font-mono">{p.completion_pct}%</span>
                                            </div>
                                        </td>
                                        <td className="py-3 pr-4 font-mono">{p.task_runs_count}</td>
                                        <td className="py-3 font-mono">{p.volunteers}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}
