import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import UserAvatar from '../../Components/UserAvatar';

interface QaTaskRun {
    id: number;
    info: Record<string, unknown>;
    created_at: string;
    user?: { id: number; name: string; avatar_url?: string | null } | null;
}

interface QaTask {
    id: number;
    state: string;
    info: Record<string, unknown>;
    task_runs: QaTaskRun[];
    results: { id: number; info: Record<string, unknown> }[];
}

export default function QaReview({
    project,
    tasks,
}: {
    project: { id: number; name: string; short_name: string };
    tasks: {
        data: QaTask[];
        last_page: number;
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
}) {
    const [drafts, setDrafts] = useState<Record<number, string>>({});

    const getDraft = (task: QaTask) => {
        if (drafts[task.id] !== undefined) return drafts[task.id];
        const existing = task.results?.[0]?.info?.consensus ?? task.task_runs?.[0]?.info ?? {};
        return JSON.stringify(existing, null, 2);
    };

    const approveTask = (task: QaTask) => {
        router.post(
            `/projects/${project.short_name}/qa/${task.id}/approve`,
            { consensus_json: getDraft(task), mark_completed: true },
            { preserveScroll: true }
        );
    };

    return (
        <AppLayout>
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            Consensus &amp; QA Review Console
                        </p>
                        <h1 className="text-2xl font-bold text-[#192036] mt-0.5">{project.name}</h1>
                        <p className="text-sm text-slate-600 mt-1">
                            Compare volunteer task runs side-by-side, refine or override consensus, and approve completed records ({tasks.total} tasks with submissions).
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link
                            href={`/projects/${project.short_name}/manage`}
                            className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] transition"
                        >
                            ← Back to Manage
                        </Link>
                    </div>
                </div>

                {tasks.data.length === 0 ? (
                    <div className="p-10 bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">
                        No volunteer submissions to review yet.
                    </div>
                ) : (
                    <div className="space-y-5">
                        {tasks.data.map((task) => {
                            const approved = Boolean(task.results?.[0]?.info?.qa_approved);
                            return (
                                <div key={task.id} className="bg-white border border-slate-200 shadow-xs">
                                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <span className="font-mono text-sm font-bold text-[#2c1f6d]">
                                                Task #{task.id}
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                                    approved
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                                }`}
                                            >
                                                {approved ? 'QA Approved' : task.state}
                                            </span>
                                            <span className="text-xs text-slate-500 font-mono">
                                                {task.task_runs.length} volunteer runs
                                            </span>
                                        </div>
                                        {typeof task.info?.title === 'string' && (
                                            <span className="text-xs font-semibold text-slate-700 truncate max-w-md">
                                                {task.info.title}
                                            </span>
                                        )}
                                    </div>

                                    <div className="p-5 grid lg:grid-cols-12 gap-5">
                                        {/* Side-by-side Volunteer Runs */}
                                        <div className="lg:col-span-7 space-y-3">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                Volunteer Submissions
                                            </p>
                                            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                                                {task.task_runs.map((run) => (
                                                    <div
                                                        key={run.id}
                                                        className="p-3 bg-slate-50 border border-slate-200 space-y-1.5"
                                                    >
                                                        <div className="flex items-center justify-between text-xs">
                                                            <div className="flex items-center gap-2">
                                                                <UserAvatar
                                                                    src={run.user?.avatar_url}
                                                                    name={run.user?.name ?? 'Anonymous'}
                                                                    size="xs"
                                                                    expandable={false}
                                                                />
                                                                <span className="font-semibold text-slate-800">
                                                                    {run.user?.name ?? 'Anonymous'}
                                                                </span>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setDrafts((d) => ({
                                                                        ...d,
                                                                        [task.id]: JSON.stringify(run.info, null, 2),
                                                                    }))
                                                                }
                                                                className="text-[11px] font-semibold text-[#2c1f6d] hover:underline cursor-pointer"
                                                            >
                                                                Use as consensus →
                                                            </button>
                                                        </div>
                                                        <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto whitespace-pre-wrap">
                                                            {JSON.stringify(run.info, null, 2)}
                                                        </pre>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Curated Consensus Editor */}
                                        <div className="lg:col-span-5 space-y-2.5">
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                Final Consensus JSON
                                            </p>
                                            <textarea
                                                rows={10}
                                                value={getDraft(task)}
                                                onChange={(e) =>
                                                    setDrafts((d) => ({ ...d, [task.id]: e.target.value }))
                                                }
                                                className="w-full p-3 bg-slate-950 text-slate-100 font-mono text-xs border border-slate-300"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => approveTask(task)}
                                                className="w-full px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                                            >
                                                Approve Consensus &amp; Complete Task
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {tasks.last_page > 1 && (
                    <div className="flex justify-center gap-1.5">
                        {tasks.links.map((link, i) => (
                            <Link
                                key={i}
                                href={link.url || '#'}
                                className={`px-3 py-1.5 text-xs font-semibold border ${
                                    link.active
                                        ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                        : 'bg-white border-slate-200 text-slate-700'
                                } ${!link.url ? 'opacity-40 pointer-events-none' : ''}`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
