import React, { useCallback, useEffect, useId, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useTranslation } from '../hooks/useTranslation';

interface SurveyQuestion {
    key: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'radio' | 'scale';
    options?: string[];
    required?: boolean;
}

interface SurveyPayload {
    title: string;
    intro_text?: string | null;
    questions: SurveyQuestion[];
}

function getXsrfToken(): string | null {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

export default function ProjectSurveyModal({ projectShortName }: { projectShortName: string }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [milestone, setMilestone] = useState<number | null>(null);
    const [survey, setSurvey] = useState<SurveyPayload | null>(null);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const idPrefix = useId();
    const handleEscape = useCallback(() => setOpen(false), []);
    const dialogRef = useDialogFocus<HTMLDivElement>(open && Boolean(survey && milestone), handleEscape);

    const checkMilestone = useCallback(async () => {
        try {
            const res = await fetch(
                `/api/v1/projects/${encodeURIComponent(projectShortName)}/survey/check`,
                { credentials: 'same-origin', headers: { Accept: 'application/json' } }
            );
            if (!res.ok) return;
            const data = await res.json();
            if (data.should_prompt && data.survey && data.milestone) {
                setMilestone(data.milestone);
                setSurvey(data.survey);
                setAnswers({});
                setError(null);
                setOpen(true);
            }
        } catch {
            // non-blocking
        }
    }, [projectShortName]);

    useEffect(() => {
        const handler = () => {
            checkMilestone();
        };
        window.addEventListener('citsci:task-submitted', handler);
        return () => window.removeEventListener('citsci:task-submitted', handler);
    }, [checkMilestone]);

    if (!open || !survey || !milestone) return null;

    const sendPayload = async (optedOut: boolean) => {
        setSubmitting(true);
        setError(null);
        try {
            const xsrf = getXsrfToken();
            const res = await fetch(
                `/api/v1/projects/${encodeURIComponent(projectShortName)}/survey/responses`,
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
                    },
                    body: JSON.stringify({
                        milestone,
                        opted_out: optedOut,
                        answers: optedOut ? null : answers,
                    }),
                }
            );
            if (!res.ok) {
                setError('Could not save survey response. Please try again.');
                return;
            }
            setOpen(false);
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        for (const q of survey.questions) {
            if (q.required && !String(answers[q.key] ?? '').trim()) {
                setError(`Please answer "${q.label}".`);
                return;
            }
        }
        sendPayload(false);
    };

    return (
        <div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={survey.title}
            className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
            <div className="w-full max-w-lg bg-white border border-slate-200 shadow-2xl overflow-hidden">
                <div className="px-6 py-4 bg-[#192036] text-white flex items-center justify-between gap-3">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#fcbb00]">
                            {t("ui.components.project_survey_modal.milestone_reached", "Milestone Reached ·")}{milestone} {milestone === 1 ? t("ui.components.project_survey_modal.task", "Task") : t("ui.pages.analytics.tasks", "Tasks")} {t("ui.pages.analytics.completed", "Completed")}</p>
                        <h2 className="text-base font-bold mt-0.5">{survey.title}</h2>
                    </div>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => sendPayload(true)}
                        aria-label={t("ui.components.project_survey_modal.opt_out_of_survey", "Opt out of survey")}
                        className="min-h-7 px-2.5 py-1 text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
                    >
                        {t("ui.components.project_survey_modal.opt_out", "Opt Out")}<span aria-hidden="true">×</span>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                    {survey.intro_text && (
                        <p className="text-xs text-slate-600 leading-relaxed">{survey.intro_text}</p>
                    )}

                    {survey.questions.map((q) => {
    const { t } = useTranslation();
                        const fieldId = `${idPrefix}-${q.key}`;
                        return (
                        <div key={q.key} className="space-y-1.5">
                            <label htmlFor={q.type === 'radio' || q.type === 'scale' ? undefined : fieldId} id={`${fieldId}-label`} className="block text-xs font-semibold text-slate-800">
                                {q.label}
                                {q.required && <span className="text-red-600 ml-1" aria-hidden="true">*</span>}
                            </label>

                            {q.type === 'textarea' ? (
                                <textarea
                                    id={fieldId}
                                    rows={3}
                                    required={q.required}
                                    aria-required={q.required || undefined}
                                    value={answers[q.key] ?? ''}
                                    onChange={(e) => setAnswers((p) => ({ ...p, [q.key]: e.target.value }))}
                                    className="w-full px-3 py-2 border border-slate-300 bg-white text-xs"
                                />
                            ) : q.type === 'select' ? (
                                <select
                                    id={fieldId}
                                    required={q.required}
                                    aria-required={q.required || undefined}
                                    value={answers[q.key] ?? ''}
                                    onChange={(e) => setAnswers((p) => ({ ...p, [q.key]: e.target.value }))}
                                    className="w-full px-3 py-2 border border-slate-300 bg-white text-xs"
                                >
                                    <option value="">{t("ui.components.project_survey_modal.select_2", "Select…")}</option>
                                    {(q.options ?? []).map((opt) => (
                                        <option key={opt} value={opt}>
                                            {opt}
                                        </option>
                                    ))}
                                </select>
                            ) : q.type === 'radio' ? (
                                <div role="group" aria-labelledby={`${fieldId}-label`} className="flex flex-wrap gap-2">
                                    {(q.options ?? []).map((opt) => {
                                        const checked = answers[q.key] === opt;
                                        return (
                                            <button
                                                key={opt}
                                                type="button"
                                                aria-pressed={checked}
                                                onClick={() => setAnswers((p) => ({ ...p, [q.key]: opt }))}
                                                className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                                                    checked
                                                        ? 'bg-[#2c1f6d] text-white border-[#2c1f6d] underline underline-offset-4'
                                                        : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d]'
                                                }`}
                                            >
                                                {opt}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : q.type === 'scale' ? (
                                <div role="group" aria-labelledby={`${fieldId}-label`} className="flex items-center gap-2">
                                    {['1', '2', '3', '4', '5'].map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            aria-pressed={answers[q.key] === n}
                                            onClick={() => setAnswers((p) => ({ ...p, [q.key]: n }))}
                                            className={`w-9 h-9 text-xs font-bold border cursor-pointer ${
                                                answers[q.key] === n
                                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d] underline underline-offset-4'
                                                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d]'
                                            }`}
                                        >
                                            {n}
                                        </button>
                                    ))}
                                    <span className="text-[11px] text-slate-500 ml-1">{t("ui.components.project_survey_modal.1_low_5_high", "1 = Low · 5 = High")}</span>
                                </div>
                            ) : (
                                <input
                                    id={fieldId}
                                    type="text"
                                    required={q.required}
                                    aria-required={q.required || undefined}
                                    value={answers[q.key] ?? ''}
                                    onChange={(e) => setAnswers((p) => ({ ...p, [q.key]: e.target.value }))}
                                    className="w-full px-3 py-2 border border-slate-300 bg-white text-xs"
                                />
                            )}
                        </div>
                        );
                    })}

                    {error && (
                        <p role="alert" className="text-xs font-medium text-red-600">
                            {error}
                        </p>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => sendPayload(true)}
                            className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                            {t("ui.components.project_survey_modal.no_thanks", "No thanks")}</button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? t("ui.components.project_survey_modal.submitting", "Submitting…") : t("ui.components.project_survey_modal.submit_feedback", "Submit Feedback")}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
