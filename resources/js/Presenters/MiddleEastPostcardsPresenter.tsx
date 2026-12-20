import { useTranslation } from '../hooks/useTranslation';
import React, { useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskAttribution from './TaskAttribution';

interface PostcardTaskInfo {
    image_url?: string;
    url_b?: string;
    url_m?: string;
    question?: string;
}

const INITIAL_STATE = {
    date: '',
    address: '',
    message: '',
    translation: '',
    comments: '',
};

const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm shadow-2xs focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30';

export default function MiddleEastPostcardsPresenter({
    projectShortName,
}: {
    projectShortName: string;
}) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<PostcardTaskInfo, typeof INITIAL_STATE>(projectShortName);

    const [form, setForm] = useState(INITIAL_STATE);
    const [rotation, setRotation] = useState(0);

    if (loading) return <div className="p-8 text-center opacity-70">Loading next postcard…</div>;
    if (error) return <div className="p-6 rounded-xl bg-red-50 text-red-700">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All postcards transcribed!</h2>
                <p className="text-sm opacity-75">
                    Completed {progress.done} of {progress.total} tasks.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const imageUrl = info.image_url || info.url_b || info.url_m;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await submitAnswer(form);
        setForm(INITIAL_STATE);
        setRotation(0);
    };

    return (
        <div className="space-y-4">
            <TaskAttribution info={task.info} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <span className="font-semibold">Middle East Postcards · Task #{task.id}</span>
                <span>
                    Progress: {progress.done} / {progress.total}
                </span>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 items-start">
                {/* Rotatable Postcard Viewer */}
                <div className="lg:sticky lg:top-20 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Postcard Image
                        </span>
                        <button
                            type="button"
                            onClick={() => setRotation((r) => (r + 90) % 360)}
                            className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                        >
                            Rotate 90°
                        </button>
                    </div>
                    <div className="overflow-hidden rounded-xl bg-slate-950/5 flex items-center justify-center min-h-[320px]">
                        {imageUrl ? (
                            <img
                                src={imageUrl}
                                alt={`Postcard ${task.id}`}
                                style={{ transform: `rotate(${rotation}deg)` }}
                                className="max-h-[520px] w-auto object-contain transition-transform duration-200"
                            />
                        ) : (
                            <span className="text-xs text-slate-400">No image_url on this task</span>
                        )}
                    </div>
                </div>

                {/* Postcard Form */}
                <form
                    onSubmit={handleSubmit}
                    className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4"
                >
                    <h2 className="text-lg font-bold">
                        {info.question ?? 'Please help us to transcribe this postcard'}
                    </h2>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Date / Postmark</label>
                        <input
                            value={form.date}
                            onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                            placeholder="e.g. 14 May 1923"
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Recipient &amp; Address</label>
                        <textarea
                            rows={2}
                            value={form.address}
                            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Message Transcription</label>
                        <textarea
                            rows={4}
                            value={form.message}
                            onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">
                            Translation (if not in English)
                        </label>
                        <textarea
                            rows={3}
                            value={form.translation}
                            onChange={(e) => setForm((p) => ({ ...p, translation: e.target.value }))}
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Comments / Notes</label>
                        <textarea
                            rows={2}
                            value={form.comments}
                            onChange={(e) => setForm((p) => ({ ...p, comments: e.target.value }))}
                            className={inputCls}
                        />
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? 'Submitting…' : 'Submit Postcard'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={skipTask}
                            className="ml-auto px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                            Skip
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
