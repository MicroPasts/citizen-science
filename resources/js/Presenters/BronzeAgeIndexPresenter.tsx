import { useTranslation } from '../hooks/useTranslation';
import React, { useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';

interface BaiTaskInfo {
    image_url?: string;
    url_b?: string;
    url_m?: string;
    question?: string;
}

const INITIAL_STATE = {
    objectType: '',
    rightCorner: '',
    site: '',
    gridRef: '',
    collection: '',
    dateDiscoveryYear: '',
    dateDiscoveryMonth: '',
    dateDiscoveryDay: '',
    description: '',
    length: '',
    width: '',
    thickness: '',
    weight: '',
    patina: '',
    surface: '',
    edge: '',
    composition: '',
    associations: '',
    publications: '',
    remarks: '',
};

const inputCls =
    'w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm shadow-2xs focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30';

export default function BronzeAgeIndexPresenter({ projectShortName }: { projectShortName: string }) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<BaiTaskInfo, typeof INITIAL_STATE>(projectShortName);

    const [form, setForm] = useState(INITIAL_STATE);
    const [rotation, setRotation] = useState(0);

    if (loading) return <div className="p-8 text-center opacity-70">Loading next index card…</div>;
    if (error) return <div className="p-6 rounded-xl bg-red-50 text-red-700">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All cards transcribed!</h2>
                <p className="text-sm opacity-75">
                    Completed {progress.done} of {progress.total} tasks.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const imageUrl = info.image_url || info.url_b || info.url_m;

    const setField = (key: keyof typeof INITIAL_STATE, value: string) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await submitAnswer(form);
        setForm(INITIAL_STATE);
        setRotation(0);
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <span className="font-semibold">Bronze Age Index · Task #{task.id}</span>
                <span>
                    Progress: {progress.done} / {progress.total}
                </span>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 items-start">
                {/* Sticky Image Viewer */}
                <div className="lg:sticky lg:top-20 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Index Card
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
                                alt={`Index card ${task.id}`}
                                style={{ transform: `rotate(${rotation}deg)` }}
                                className="max-h-[520px] w-auto object-contain transition-transform duration-200"
                            />
                        ) : (
                            <span className="text-xs text-slate-400">No image_url on this task</span>
                        )}
                    </div>
                </div>

                {/* Transcription Form */}
                <form
                    onSubmit={handleSubmit}
                    className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4"
                >
                    <h2 className="text-lg font-bold">
                        {info.question ?? 'Transcribe this Bronze Age Index card'}
                    </h2>

                    <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold mb-1">Object Type</label>
                            <input
                                value={form.objectType}
                                onChange={(e) => setField('objectType', e.target.value)}
                                className={inputCls}
                                placeholder="e.g. Palstave, Flat axe"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Top-Right Corner Ref</label>
                            <input
                                value={form.rightCorner}
                                onChange={(e) => setField('rightCorner', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Site / Findspot</label>
                            <input
                                value={form.site}
                                onChange={(e) => setField('site', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Grid Reference</label>
                            <input
                                value={form.gridRef}
                                onChange={(e) => setField('gridRef', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold mb-1">Collection / Museum</label>
                            <input
                                value={form.collection}
                                onChange={(e) => setField('collection', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label className="block text-xs font-semibold mb-1">Discovery Year</label>
                            <input
                                value={form.dateDiscoveryYear}
                                onChange={(e) => setField('dateDiscoveryYear', e.target.value)}
                                className={inputCls}
                                placeholder="YYYY"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Month</label>
                            <input
                                value={form.dateDiscoveryMonth}
                                onChange={(e) => setField('dateDiscoveryMonth', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Day</label>
                            <input
                                value={form.dateDiscoveryDay}
                                onChange={(e) => setField('dateDiscoveryDay', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {(['length', 'width', 'thickness', 'weight'] as const).map((dim) => (
                            <div key={dim}>
                                <label className="block text-xs font-semibold mb-1 capitalize">{dim}</label>
                                <input
                                    value={form[dim]}
                                    onChange={(e) => setField(dim, e.target.value)}
                                    className={inputCls}
                                />
                            </div>
                        ))}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                        {(['patina', 'surface', 'edge', 'composition'] as const).map((f) => (
                            <div key={f}>
                                <label className="block text-xs font-semibold mb-1 capitalize">{f}</label>
                                <input
                                    value={form[f]}
                                    onChange={(e) => setField(f, e.target.value)}
                                    className={inputCls}
                                />
                            </div>
                        ))}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Description</label>
                        <textarea
                            rows={3}
                            value={form.description}
                            onChange={(e) => setField('description', e.target.value)}
                            className={inputCls}
                        />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold mb-1">Associations</label>
                            <input
                                value={form.associations}
                                onChange={(e) => setField('associations', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold mb-1">Publications</label>
                            <input
                                value={form.publications}
                                onChange={(e) => setField('publications', e.target.value)}
                                className={inputCls}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Remarks</label>
                        <textarea
                            rows={2}
                            value={form.remarks}
                            onChange={(e) => setField('remarks', e.target.value)}
                            className={inputCls}
                        />
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? 'Submitting…' : 'Submit Transcription'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={skipTask}
                            className="ml-auto px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                            {t('common.skip_card', 'Skip Card')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
