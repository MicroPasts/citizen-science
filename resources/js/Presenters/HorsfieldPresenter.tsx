import { useTranslation } from '../hooks/useTranslation';
import React, { useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskAttribution from './TaskAttribution';

interface HorsfieldTaskInfo {
    image_url?: string;
    url_b?: string;
    url_m?: string;
    question?: string;
}

const INITIAL_STATE = {
    imageLabel: '',
    keywordsUser: '',
    orientation: '',
    lat: '',
    lon: '',
    pleiadesID: '',
    comments: '',
};

const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm shadow-2xs focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30';

export default function HorsfieldPresenter({ projectShortName }: { projectShortName: string }) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<HorsfieldTaskInfo, typeof INITIAL_STATE>(projectShortName);

    const [form, setForm] = useState(INITIAL_STATE);

    if (loading) return <div className="p-8 text-center opacity-70">Loading next photograph…</div>;
    if (error) return <div className="p-6 rounded-xl bg-red-50 text-red-700">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All photographs catalogued!</h2>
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
    };

    return (
        <div className="space-y-4">
            <TaskAttribution info={task.info} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <span className="font-semibold">Horsfield Archive · Task #{task.id}</span>
                <span>
                    Progress: {progress.done} / {progress.total}
                </span>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 items-start">
                {/* Photograph Viewer */}
                <div className="lg:sticky lg:top-20 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                        Archival Photograph
                    </span>
                    <div className="overflow-hidden rounded-xl bg-slate-950/5 flex items-center justify-center min-h-[320px]">
                        {imageUrl ? (
                            <img
                                src={imageUrl}
                                alt={`Horsfield ${task.id}`}
                                className="max-h-[520px] w-auto object-contain"
                            />
                        ) : (
                            <span className="text-xs text-slate-400">No image_url on this task</span>
                        )}
                    </div>
                </div>

                {/* Metadata & Geo-Tagging Form */}
                <form
                    onSubmit={handleSubmit}
                    className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4"
                >
                    <h2 className="text-lg font-bold">
                        {info.question ?? 'Tag and geolocate this archival photograph'}
                    </h2>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Image Label / Subject</label>
                        <input
                            value={form.imageLabel}
                            onChange={(e) => setForm((p) => ({ ...p, imageLabel: e.target.value }))}
                            placeholder="e.g. Petra Treasury, Jerash Arch"
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">
                            Keywords (comma-separated)
                        </label>
                        <input
                            value={form.keywordsUser}
                            onChange={(e) => setForm((p) => ({ ...p, keywordsUser: e.target.value }))}
                            placeholder="architecture, inscription, excavation"
                            className={inputCls}
                        />
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-semibold mb-1">Latitude</label>
                            <input
                                value={form.lat}
                                onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
                                placeholder="30.3285"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Longitude</label>
                            <input
                                value={form.lon}
                                onChange={(e) => setForm((p) => ({ ...p, lon: e.target.value }))}
                                placeholder="35.4444"
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Orientation</label>
                            <select
                                value={form.orientation}
                                onChange={(e) => setForm((p) => ({ ...p, orientation: e.target.value }))}
                                className={inputCls}
                            >
                                <option value="">Unknown</option>
                                <option value="N">North</option>
                                <option value="NE">North-East</option>
                                <option value="E">East</option>
                                <option value="SE">South-East</option>
                                <option value="S">South</option>
                                <option value="SW">South-West</option>
                                <option value="W">West</option>
                                <option value="NW">North-West</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Pleiades Gazetteer ID</label>
                        <input
                            value={form.pleiadesID}
                            onChange={(e) => setForm((p) => ({ ...p, pleiadesID: e.target.value }))}
                            placeholder="e.g. 697725"
                            className={inputCls}
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Comments</label>
                        <textarea
                            rows={3}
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
                            {submitting ? 'Submitting…' : 'Submit Metadata'}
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
