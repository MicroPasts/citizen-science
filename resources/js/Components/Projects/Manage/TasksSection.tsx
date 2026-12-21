import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { type PaginatedProjectTasks, secondaryBtnClass } from './types';
import { useTranslation } from '../../../hooks/useTranslation';

export default function TasksSection({
    shortName,
    tasks,
    initialTaskSearch = '',
}: {
    shortName: string;
    tasks?: PaginatedProjectTasks;
    initialTaskSearch?: string;
}) {
    const { t } = useTranslation();
    const [expandedTaskId, setExpandedTaskId] = useState<number | null>(null);
    const [taskSearch, setTaskSearch] = useState(initialTaskSearch);

    return (
        <section className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold tracking-tight">{t("ui.components.projects.manage.tasks_section.tasks_and_stored_data_inspector", "Tasks & Stored Data Inspector")}</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                        {t("ui.components.projects.manage.tasks_section.inspect_the_exact_json_payload", "Inspect the exact JSON payload (")}<code className="text-xs">task.info</code>{t("ui.components.projects.manage.tasks_section.source_uri_license_and_run_counts_held_on_", "), source URI, license, and run counts held on each task")}{tasks && tasks.total > 0
                            ? ` (showing ${tasks.from ?? 0}–${tasks.to ?? 0} of ${tasks.total.toLocaleString()})`
                            : ''}.
                    </p>
                </div>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get(
                            `/projects/${shortName}/manage`,
                            { task_search: taskSearch || undefined },
                            { preserveScroll: true, preserveState: true }
                        );
                    }}
                    className="flex items-center gap-2 w-full sm:w-auto"
                >
                    <input
                        type="search"
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        placeholder={t("ui.components.projects.manage.tasks_section.search_id_uri_or_json", "Search ID, URI, or JSON…")}
                        className="w-full sm:w-64 px-3 py-2 border border-slate-300 bg-white text-xs"
                    />
                    <button type="submit" className={secondaryBtnClass}>
                        {t("fields.common.search", "Search")}</button>
                </form>
            </div>

            {!tasks || tasks.data.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-300">
                    {taskSearch
                        ? t("ui.components.projects.manage.tasks_section.no_tasks_match_your_search_query", "No tasks match your search query.")
                        : t("ui.components.projects.manage.tasks_section.no_tasks_imported_yet_use_the_import_tasks", "No tasks imported yet. Use the Import Tasks tab to add tasks.")}
                </div>
            ) : (
                <>
                    <div className="divide-y divide-slate-200 border border-slate-200">
                        {tasks.data.map((task) => {
    const { t } = useTranslation();
                            const open = expandedTaskId === task.id;
                            const infoTitle =
                                typeof task.info?.title === 'string'
                                    ? task.info.title
                                    : typeof task.info?.question === 'string'
                                      ? task.info.question
                                      : null;
                            return (
                                <div key={task.id} className="bg-white">
                                    <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70">
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono text-xs font-bold text-[#2c1f6d]">
                                                    #{task.id}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                                        task.state === 'completed'
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                                    }`}
                                                >
                                                    {task.state}
                                                </span>
                                                <span className="text-xs font-mono text-slate-500">
                                                    {task.task_runs_count} / {task.n_answers} {t("ui.pages.admin.users.runs", "runs")}</span>
                                                {task.license && (
                                                    <span className="text-[11px] font-mono text-slate-500">
                                                        · {task.license}
                                                    </span>
                                                )}
                                            </div>
                                            {infoTitle && (
                                                <p className="text-xs font-semibold text-slate-800 truncate">
                                                    {infoTitle}
                                                </p>
                                            )}
                                            {task.source_uri && (
                                                <p className="text-[11px] font-mono text-slate-500 truncate">
                                                    {task.source_uri}
                                                </p>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setExpandedTaskId(open ? null : task.id)}
                                            className={secondaryBtnClass}
                                        >
                                            {open ? t("ui.components.projects.manage.tasks_section.hide_json", "Hide JSON ▴") : t("ui.components.projects.manage.tasks_section.inspect_json", "Inspect JSON ▾")}
                                        </button>
                                    </div>

                                    {open && (
                                        <div className="px-4 pb-4 pt-1 bg-slate-50 border-t border-slate-100 space-y-2">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                    {t("ui.components.projects.manage.tasks_section.stored_task_info_json_payload", "Stored task.info JSON Payload")}</span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        navigator.clipboard?.writeText(
                                                            JSON.stringify(task.info ?? {}, null, 2)
                                                        )
                                                    }
                                                    className="text-xs font-semibold text-[#2c1f6d] hover:underline cursor-pointer"
                                                >
                                                    {t("ui.components.projects.manage.tasks_section.copy_json", "Copy JSON")}</button>
                                            </div>
                                            <pre className="p-3.5 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
                                                {JSON.stringify(task.info ?? {}, null, 2)}
                                            </pre>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {tasks.last_page > 1 && (
                        <div className="pt-2 flex flex-wrap justify-center gap-1.5">
                            {tasks.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    preserveScroll
                                    preserveState
                                    className={`px-3 py-1.5 text-xs font-semibold border transition ${
                                        link.active
                                            ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                    } ${!link.url ? 'opacity-40 pointer-events-none' : ''}`}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
