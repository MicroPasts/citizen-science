import React, { useEffect, useState } from 'react';

interface ExportDrawerProps {
    projectShortName: string;
    projectName: string;
    buttonClassName?: string;
}

function JsonIcon() {
    return (
        <svg className="w-5 h-5 text-amber-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1" />
        </svg>
    );
}

function CsvIcon() {
    return (
        <svg className="w-5 h-5 text-emerald-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path strokeLinecap="round" d="M3 9h18M3 15h18M9 3v18M15 3v18" />
        </svg>
    );
}

function DownloadIcon() {
    return (
        <svg className="w-4 h-4 text-slate-400 group-hover:text-[#2c1f6d] shrink-0 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
    );
}

export default function ExportDrawer({ projectShortName, projectName, buttonClassName }: ExportDrawerProps) {
    const t = (_key: string, fallback: string) => fallback;
    const [open, setOpen] = useState(false);

    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open]);

    const groups = [
        {
            title: t('ui.export_drawer.tasks', 'Tasks'),
            description: t('ui.export_drawer.tasks_desc', 'All non-honeypot tasks, states, and source metadata.'),
            items: [
                { format: 'JSON', href: `/projects/${projectShortName}/export/tasks/json`, icon: <JsonIcon /> },
                { format: 'CSV', href: `/projects/${projectShortName}/export/tasks/csv`, icon: <CsvIcon /> },
            ],
        },
        {
            title: t('ui.export_drawer.task_runs', 'Task Runs'),
            description: t('ui.export_drawer.task_runs_desc', 'Individual contributor submissions and answers.'),
            items: [
                { format: 'JSON', href: `/projects/${projectShortName}/export/task-runs/json`, icon: <JsonIcon /> },
                { format: 'CSV', href: `/projects/${projectShortName}/export/task-runs/csv`, icon: <CsvIcon /> },
            ],
        },
        {
            title: t('ui.export_drawer.results', 'Consensus Results'),
            description: t('ui.export_drawer.results_desc', 'Aggregated consensus outputs for completed tasks.'),
            items: [
                { format: 'JSON', href: `/projects/${projectShortName}/export/results/json`, icon: <JsonIcon /> },
                { format: 'CSV', href: `/projects/${projectShortName}/export/results/csv`, icon: <CsvIcon /> },
            ],
        },
    ];

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className={
                    buttonClassName ??
                    'inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] transition'
                }
            >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                </svg>
                {t('ui.export_drawer.export_data', 'Export Data')}
            </button>

            {open && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
                        onClick={() => setOpen(false)}
                    />
                    <aside
                        role="dialog"
                        aria-modal="true"
                        aria-label={t('ui.export_drawer.export_data', 'Export Data')}
                        className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
                    >
                        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h2 className="text-lg font-bold text-[#192036]">
                                    {t('ui.export_drawer.export_data', 'Export Data')}
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">{projectName}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label="Close"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <div className="p-6 space-y-6 overflow-y-auto flex-1">
                            {groups.map((group) => (
                                <div key={group.title} className="space-y-2.5">
                                    <div>
                                        <h3 className="text-sm font-bold text-[#192036]">{group.title}</h3>
                                        <p className="text-xs text-slate-500">{group.description}</p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        {group.items.map((item) => (
                                            <a
                                                key={item.href}
                                                href={item.href}
                                                className="group flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-[#2c1f6d] transition"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    {item.icon}
                                                    <span className="text-sm font-semibold text-[#192036]">
                                                        {item.format}
                                                    </span>
                                                </div>
                                                <DownloadIcon />
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </aside>
                </div>
            )}
        </>
    );
}
