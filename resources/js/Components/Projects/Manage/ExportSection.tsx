import React from 'react';
import OpenHeritageFeeds from './OpenHeritageFeeds';
import type { ManagedProject } from './types';
import { useTranslation } from '../../../hooks/useTranslation';

export default function ExportSection({ project }: { project: ManagedProject }) {
    const { t } = useTranslation();
    return (
        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
            <div>
                <h2 className="text-xl font-bold tracking-tight">{t("ui.components.projects.manage.export_section.export_data", "Export Data")}</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                    {t("ui.components.projects.manage.export_section.download_streamed_csv_or_json_datasets_for", "Download streamed CSV or JSON datasets for offline analysis.")}</p>
            </div>

            <div className="grid sm:grid-cols-3 gap-5">
                {[
                    {
                        label: 'Tasks',
                        desc: 'All imported task definitions and metadata.',
                        slug: 'tasks',
                        count: project.tasks_count,
                    },
                    {
                        label: 'Task Runs',
                        desc: 'Every individual volunteer submission.',
                        slug: 'task-runs',
                        count: project.task_runs_count,
                    },
                    {
                        label: 'Results',
                        desc: 'Aggregated outputs for completed tasks.',
                        slug: 'results',
                        count: project.results_count,
                    },
                ].map((item) => (
                    <div
                        key={item.slug}
                        className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-5"
                    >
                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <h3 className="font-bold text-base">{item.label}</h3>
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                                    {item.count}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                        </div>
                        <div className="flex gap-2.5">
                            <a
                                href={`/projects/${project.short_name}/export/${item.slug}/csv`}
                                className="flex-1 text-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 shadow-sm hover:shadow-md transition"
                            >
                                {t("ui.components.projects.manage.export_section.download_csv", "Download CSV")}</a>
                            <a
                                href={`/projects/${project.short_name}/export/${item.slug}/json`}
                                className="flex-1 text-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm hover:shadow-md transition"
                            >
                                {t("ui.components.projects.manage.export_section.download_json", "Download JSON")}</a>
                        </div>
                    </div>
                ))}
            </div>

            <OpenHeritageFeeds shortName={project.short_name} />
        </section>
    );
}
