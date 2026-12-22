import React, { useEffect, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import UserAvatar from '../../Components/UserAvatar';
import { useTranslation } from '../../hooks/useTranslation';

interface QaTaskRun {
    id: number;
    info: Record<string, unknown>;
    created_at: string;
    reliability_score?: number | null;
    user?: { id: number; name: string; avatar_url?: string | null } | null;
}

interface QaTask {
    id: number;
    state: string;
    info: Record<string, unknown>;
    task_runs: QaTaskRun[];
    results: { id: number; info: Record<string, unknown> }[];
    is_honeypot?: boolean;
    calibration_is_stale?: boolean;
}

export default function QaReview({
    project,
    tasks,
    reliability,
}: {
    project: { id: number; name: string; short_name: string };
    tasks: {
        data: QaTask[];
        last_page: number;
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
    reliability: string;
}) {
    const { t } = useTranslation();
    const [drafts, setDrafts] = useState<Record<number, string>>({});
    const [scorers, setScorers] = useState<Record<number, string>>({});
    const [modes, setModes] = useState<Record<number, string>>({});
    const [tolerances, setTolerances] = useState<Record<number, string>>({});
    const [pendingRemoval, setPendingRemoval] = useState<QaTask | null>(null);

    useEffect(() => {
        if (!pendingRemoval) return;

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setPendingRemoval(null);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [pendingRemoval]);

    const [aiSummaries, setAiSummaries] = useState<Record<number, string>>({});
    const [aiLoadingId, setAiLoadingId] = useState<number | null>(null);

    const summarizeConflict = async (task: QaTask) => {
        setAiLoadingId(task.id);
        try {
            const res = await fetch('/api/v1/ai/summarize-qa-conflict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    task_id: task.id,
                    runs: task.task_runs.map((r) => r.info),
                }),
            });
            const json = await res.json();
            if (res.ok && typeof json.summary === 'string') {
                setAiSummaries((prev) => ({ ...prev, [task.id]: json.summary }));
            } else {
                setAiSummaries((prev) => ({ ...prev, [task.id]: json.message ?? 'Unable to summarize conflict.' }));
            }
        } catch {
            setAiSummaries((prev) => ({ ...prev, [task.id]: 'Network error while summarizing.' }));
        } finally {
            setAiLoadingId(null);
        }
    };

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

    const promoteTask = (task: QaTask) => {
        router.post(
            `/projects/${project.short_name}/qa/${task.id}/promote`,
            {
                scorer_type: scorers[task.id] ?? 'exact_fields',
                mode: modes[task.id] ?? 'ongoing',
                tolerance: tolerances[task.id] ? Number(tolerances[task.id]) : null,
            },
            { preserveScroll: true }
        );
    };

    const unpromoteTask = (task: QaTask) => {
        router.delete(
            `/projects/${project.short_name}/qa/${task.id}/honeypot`,
            {
                preserveScroll: true,
                onFinish: () => setPendingRemoval(null),
            }
        );
    };

    return (
        <AppLayout>
            <div className="max-w-6xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            {t("ui.pages.projects.qa_review.consensus_and_qa_review_console", "Consensus & QA Review Console")}</p>
                        <h1 className="text-2xl font-bold text-[#192036] mt-0.5">{project.name}</h1>
                        <p className="text-sm text-slate-600 mt-1">
                            {t("ui.pages.projects.qa_review.compare_volunteer_task_runs_side_by_side_r", "Compare volunteer task runs side-by-side, refine or override consensus, and approve completed records (")}{tasks.total} {t("ui.pages.projects.qa_review.tasks_with_submissions", "tasks with submissions).")}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <select
                            aria-label={t("ui.pages.projects.qa_review.reliability_review_filter", "Reliability review filter")}
                            value={reliability}
                            onChange={(event) => router.get(
                                `/projects/${project.short_name}/qa`,
                                { reliability: event.target.value },
                                { preserveState: true, preserveScroll: true }
                            )}
                            className="px-3 py-2 text-xs border border-slate-300 bg-white"
                        >
                            <option value="">{t("ui.pages.projects.qa_review.all_submissions", "All submissions")}</option>
                            <option value="low">{t("ui.pages.projects.qa_review.reliability_below_75", "Reliability below 75%")}</option>
                            <option value="lowest">{t("ui.pages.projects.qa_review.lowest_reliability_first", "Lowest reliability first")}</option>
                        </select>
                        <Link
                            href={`/projects/${project.short_name}/manage`}
                            className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] transition"
                        >
                            {t("ui.pages.projects.qa_review.back_to_manage", "← Back to Manage")}</Link>
                    </div>
                </div>

                {tasks.data.length === 0 ? (
                    <div className="p-10 bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">
                        {t("ui.pages.projects.qa_review.no_volunteer_submissions_to_review_yet", "No volunteer submissions to review yet.")}</div>
                ) : (
                    <div className="space-y-5">
                        {tasks.data.map((task) => {
    const { t } = useTranslation();
                            const approved = Boolean(task.results?.[0]?.info?.qa_approved);
                            return (
                                <div key={task.id} className="bg-white border border-slate-200 shadow-xs">
                                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <span className="font-mono text-sm font-bold text-[#2c1f6d]">
                                                {t("ui.pages.projects.qa_review.task", "Task #")}{task.id}
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                                    approved
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                                }`}
                                            >
                                                {approved ? t("ui.pages.projects.qa_review.qa_approved", "QA Approved") : task.state}
                                            </span>
                                            <span className="text-xs text-slate-500 font-mono">
                                                {task.task_runs.length} {t("ui.pages.projects.qa_review.volunteer_runs", "volunteer runs")}</span>
                                            {task.is_honeypot && (
                                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-violet-50 text-violet-700 border border-violet-200">
                                                    {t("ui.pages.projects.qa_review.honeypot", "Honeypot")}</span>
                                            )}
                                            {task.calibration_is_stale && (
                                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                                                    {t("ui.pages.projects.qa_review.stale_baseline", "Stale baseline")}</span>
                                            )}
                                            {task.task_runs.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => summarizeConflict(task)}
                                                    disabled={aiLoadingId === task.id}
                                                    className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 disabled:opacity-50"
                                                >
                                                    {aiLoadingId === task.id ? 'Summarizing...' : 'Summarize Conflict (AI)'}
                                                </button>
                                            )}
                                        </div>
                                        {aiSummaries[task.id] && (
                                            <p className="mt-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg">
                                                {aiSummaries[task.id]}
                                            </p>
                                        )}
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
                                                {t("ui.pages.projects.qa_review.volunteer_submissions", "Volunteer Submissions")}</p>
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
                                                                {typeof run.reliability_score === 'number' && (
                                                                    <span
                                                                        title={t("ui.pages.projects.qa_review.soft_review_signal_not_used_for_automatic_", "Soft review signal; not used for automatic bans")}
                                                                        className={`text-[10px] font-bold ${run.reliability_score < 0.75 ? 'text-amber-700' : 'text-emerald-700'}`}
                                                                    >
                                                                        {Math.round(run.reliability_score * 100)}{t("ui.pages.projects.qa_review.reliability", "% reliability")}</span>
                                                                )}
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
                                                                {t("ui.pages.projects.qa_review.use_as_consensus", "Use as consensus →")}</button>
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
                                                {t("ui.pages.projects.qa_review.final_consensus_json", "Final Consensus JSON")}</p>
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
                                                {t("ui.pages.projects.qa_review.approve_consensus_and_complete_task", "Approve Consensus & Complete Task")}</button>
                                            {task.is_honeypot && (
                                                <div className="p-3 border border-amber-200 bg-amber-50 space-y-2">
                                                    <p className="text-xs text-amber-900">
                                                        {t("ui.pages.projects.qa_review.this_task_is_currently_hidden_and_assigned", "This task is currently hidden and assigned as a honeypot. Restoring it keeps prior calibration submissions excluded from consensus and exports.")}</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPendingRemoval(task)}
                                                        className="w-full px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-amber-700 text-white hover:bg-amber-800"
                                                    >
                                                        {t("ui.pages.projects.qa_review.remove_from_honeypot", "Remove from honeypot")}</button>
                                                </div>
                                            )}
                                            {approved && !task.is_honeypot && (
                                                <div className="p-3 border border-violet-200 bg-violet-50 space-y-2">
                                                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-800">
                                                        {t("ui.pages.projects.qa_review.promote_approved_consensus_to_honeypot", "Promote approved consensus to honeypot")}</p>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <select
                                                            value={scorers[task.id] ?? 'exact_fields'}
                                                            onChange={(event) => setScorers((current) => ({
                                                                ...current,
                                                                [task.id]: event.target.value,
                                                            }))}
                                                            className="px-2 py-2 text-xs border border-violet-200 bg-white"
                                                        >
                                                            <option value="exact_fields">{t("ui.pages.projects.qa_review.exact_fields", "Exact fields")}</option>
                                                            <option value="text_similarity">{t("ui.pages.projects.qa_review.text_similarity", "Text similarity")}</option>
                                                            <option value="w3c_region_iou">{t("ui.pages.projects.qa_review.w3c_region_iou", "W3C region IoU")}</option>
                                                            <option value="spatial_distance">{t("ui.pages.projects.qa_review.spatial_distance", "Spatial distance")}</option>
                                                        </select>
                                                        <select
                                                            value={modes[task.id] ?? 'ongoing'}
                                                            onChange={(event) => setModes((current) => ({
                                                                ...current,
                                                                [task.id]: event.target.value,
                                                            }))}
                                                            className="px-2 py-2 text-xs border border-violet-200 bg-white"
                                                        >
                                                            <option value="ongoing">{t("ui.pages.projects.qa_review.ongoing", "Ongoing")}</option>
                                                            <option value="training">{t("ui.pages.projects.qa_review.training", "Training")}</option>
                                                        </select>
                                                    </div>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={1}
                                                        step={0.01}
                                                        value={tolerances[task.id] ?? ''}
                                                        onChange={(event) => setTolerances((current) => ({
                                                            ...current,
                                                            [task.id]: event.target.value,
                                                        }))}
                                                        placeholder={t("ui.pages.projects.qa_review.optional_tolerance_0_1", "Optional tolerance (0–1)")}
                                                        className="w-full px-2 py-2 text-xs border border-violet-200 bg-white"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => promoteTask(task)}
                                                        className="w-full px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-violet-700 text-white hover:bg-violet-800"
                                                    >
                                                        {t("ui.pages.projects.qa_review.promote_to_honeypot", "Promote to honeypot")}</button>
                                                </div>
                                            )}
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

                {pendingRemoval && (
                    <div
                        className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="remove-honeypot-title"
                        aria-describedby="remove-honeypot-description"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                setPendingRemoval(null);
                            }
                        }}
                    >
                        <div className="w-full max-w-md bg-white border border-slate-200 shadow-2xl overflow-hidden">
                            <div className="px-6 py-4 bg-[#192036] text-white">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-[#fcbb00]">
                                    {t("ui.pages.projects.qa_review.calibration_settings", "Calibration settings")}</p>
                                <h2 id="remove-honeypot-title" className="text-base font-bold mt-0.5">
                                    {t("ui.pages.projects.qa_review.remove_task", "Remove Task #")}{pendingRemoval.id} {t("ui.pages.projects.qa_review.from_honeypot", "from honeypot?")}</h2>
                            </div>
                            <div className="p-6 space-y-5">
                                <p id="remove-honeypot-description" className="text-sm text-slate-600 leading-relaxed">
                                    {t("ui.pages.projects.qa_review.the_task_will_become_a_normal_ongoing_task", "The task will become a normal ongoing task. Historical calibration runs will remain excluded from consensus, badges, statistics, and public exports.")}</p>
                                <div className="flex justify-end gap-2">
                                    <button
                                        type="button"
                                        autoFocus
                                        onClick={() => setPendingRemoval(null)}
                                        className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-slate-700 border border-slate-300 hover:border-[#2c1f6d]"
                                    >
                                        {t("admin.users.cancel", "Cancel")}</button>
                                    <button
                                        type="button"
                                        onClick={() => unpromoteTask(pendingRemoval)}
                                        className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-amber-700 text-white border border-amber-700 hover:bg-amber-800"
                                    >
                                        {t("ui.pages.projects.qa_review.remove_honeypot", "Remove honeypot")}</button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
