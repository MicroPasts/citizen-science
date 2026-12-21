import React from 'react';
import TaskDisplayBlocks from '../../../Presenters/TaskDisplayBlocks';
import type { DisplayBlock, DisplayBlockType, TaskDisplayConfig } from '../../../sdk/taskDisplay';
import { inputClass } from './types';

interface Props {
    infoKeys: Record<string, string>;
    samples?: Record<string, unknown>[];
    question?: string;
    schema?: { key: string; label: string }[];
    value: TaskDisplayConfig;
    onChange: (next: TaskDisplayConfig) => void;
}

const TYPES: { value: DisplayBlockType; label: string; hint: string }[] = [
    { value: 'image', label: 'Image', hint: 'Zoomable image from a URL field' },
    { value: 'iiif', label: 'IIIF viewer', hint: 'IIIF manifest URL field' },
    { value: 'model3d', label: '3D viewer', hint: 'GLB / 3D model URL field' },
    { value: 'audio', label: 'Audio player', hint: 'Audio file URL field' },
    { value: 'video', label: 'Video player', hint: 'Video file URL field' },
    { value: 'title', label: 'Title', hint: 'Heading text' },
    { value: 'text', label: 'Text block', hint: 'Quoted/long text' },
    { value: 'field', label: 'Label + value', hint: 'Metadata row' },
    { value: 'link', label: 'Link', hint: 'URL shown as a link' },
];

export default function TaskDisplayEditor({ infoKeys, samples = [], question = '', schema = [], value, onChange }: Props) {
    const [sampleIdx, setSampleIdx] = React.useState(0);
    const [dragIdx, setDragIdx] = React.useState<number | null>(null);
    const sample = samples[sampleIdx] ?? {};
    const keys = Object.keys(infoKeys);
    const blocks = value.blocks ?? [];
    const setBlocks = (next: DisplayBlock[]) => onChange({ ...value, blocks: next });
    const update = (i: number, patch: Partial<DisplayBlock>) =>
        setBlocks(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));
    const move = (i: number, d: number) => {
        const j = i + d;
        if (j < 0 || j >= blocks.length) return;
        const next = [...blocks];
        [next[i], next[j]] = [next[j], next[i]];
        setBlocks(next);
    };
    const guess = (type: DisplayBlockType) =>
        keys.find((k) => (type === 'image' ? /image|img|url|thumb/i : type === 'iiif' ? /manifest/i : type === 'model3d' ? /glb|gltf|model|3d|mesh|splat/i : type === 'audio' ? /audio|mp3|wav|sound/i : type === 'video' ? /video|mp4|webm/i : type === 'title' ? /title|name/i : type === 'text' ? /text|desc/i : /^$/).test(k)) ?? keys[0];

    const editor = (
        <fieldset className="p-4 rounded-xl border border-[var(--theme-border)] space-y-3">
            <legend className="px-2 text-sm font-semibold">Source Panel (left column)</legend>
            <p className="text-xs text-slate-500">
                Choose what volunteers see beside the form, in order. Each block pulls a field from the task's info JSON. With no blocks, the default (image_url / text) is used.
            </p>
            {keys.length === 0 ? (
                <p className="text-xs text-slate-500">Import tasks to choose from their info fields.</p>
            ) : (
                <>
                    {blocks.map((b, i) => (
                        <div
                            key={i}
                            draggable
                            onDragStart={() => setDragIdx(i)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                                if (dragIdx === null || dragIdx === i) return;
                                const next = [...blocks];
                                const [moved] = next.splice(dragIdx, 1);
                                next.splice(i, 0, moved);
                                setDragIdx(null);
                                setBlocks(next);
                            }}
                            onDragEnd={() => setDragIdx(null)}
                            className={`flex flex-wrap gap-2 items-center p-2 rounded-lg bg-slate-50 border border-slate-200 ${dragIdx === i ? 'opacity-50' : ''}`}
                        >
                            <span className="text-slate-400 cursor-grab select-none px-1" title="Drag to reorder" aria-hidden="true">⋮⋮</span>
                            <select className={`${inputClass} !w-36`} value={b.type} onChange={(e) => update(i, { type: e.target.value as DisplayBlockType, key: guess(e.target.value as DisplayBlockType) })}>
                                {TYPES.map((t) => (
                                    <option key={t.value} value={t.value} title={t.hint}>{t.label}</option>
                                ))}
                            </select>
                            <select className={`${inputClass} flex-1 min-w-48`} value={b.key} onChange={(e) => update(i, { key: e.target.value })}>
                                {keys.map((k) => (
                                    <option key={k} value={k}>{k} — {infoKeys[k]}</option>
                                ))}
                            </select>
                            {(b.type === 'field' || b.type === 'link' || b.type === 'image' || b.type === 'model3d' || b.type === 'audio' || b.type === 'video') && (
                                <input
                                    className={`${inputClass} !w-44`}
                                    placeholder={b.type === 'link' ? 'Link text (e.g. View on Flickr)' : 'Label'}
                                    value={b.label ?? ''}
                                    onChange={(e) => update(i, { label: e.target.value })}
                                />
                            )}
                            <button type="button" className="text-xs px-1 cursor-pointer" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                            <button type="button" className="text-xs px-1 cursor-pointer" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                            <button type="button" className="text-xs px-1 text-red-600 cursor-pointer" onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}>Remove</button>
                        </div>
                    ))}
                    <div className="flex flex-wrap gap-2">
                        {TYPES.map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                title={t.hint}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
                                onClick={() => setBlocks([...blocks, { type: t.value, key: guess(t.value), label: t.value === 'field' ? guess(t.value) : '' }])}
                            >
                                + {t.label}
                            </button>
                        ))}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold mb-1">Question override (right column)</label>
                        <select className={inputClass} value={value.question_field ?? ''} onChange={(e) => onChange({ ...value, question_field: e.target.value || undefined })}>
                            <option value="">(use default question)</option>
                            {keys.map((k) => (
                                <option key={k} value={k}>{k} — {infoKeys[k]}</option>
                            ))}
                        </select>
                    </div>
                </>
            )}
        </fieldset>
    );

    const addKey = (k: string) => {
        const type: DisplayBlockType = /manifest/i.test(k) ? 'iiif' : /glb|gltf|model|3d|mesh|splat/i.test(k) ? 'model3d' : /audio|mp3|wav|sound/i.test(k) ? 'audio' : /video|mp4|webm/i.test(k) ? 'video' : /image|img|thumb|url/i.test(k) ? 'image' : /title|name/i.test(k) ? 'title' : /text|desc/i.test(k) ? 'text' : 'field';
        setBlocks([...blocks, { type, key: k, label: type === 'field' ? k : '' }]);
    };

    const preview = (
        <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Live preview</span>
                {samples.length > 1 && (
                    <span className="flex items-center gap-2">
                        <button type="button" className="cursor-pointer" onClick={() => setSampleIdx((sampleIdx + samples.length - 1) % samples.length)}>←</button>
                        sample {sampleIdx + 1}/{samples.length}
                        <button type="button" className="cursor-pointer" onClick={() => setSampleIdx((sampleIdx + 1) % samples.length)}>→</button>
                    </span>
                )}
            </div>
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-100 border border-slate-200">
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-3 min-h-40">
                    {blocks.length > 0 ? (
                        <TaskDisplayBlocks blocks={blocks} info={sample} taskId={0} />
                    ) : (
                        <p className="text-xs text-slate-400 text-center py-6">Default layout (image_url / text). Add blocks to customise.</p>
                    )}
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                    <div className="text-sm font-bold">{(value.question_field && String(sample[value.question_field] ?? '')) || question || 'Question'}</div>
                    {schema.slice(0, 5).map((f) => (
                        <div key={f.key} className="space-y-0.5">
                            <div className="text-[10px] font-semibold text-slate-500">{f.label}</div>
                            <div className="h-5 rounded border border-slate-200 bg-slate-50" />
                        </div>
                    ))}
                </div>
            </div>
            {samples.length === 0 && <p className="text-xs text-slate-500">Import tasks to preview with real data.</p>}
        </div>
    );

    return (
        <div className="space-y-5">
            <div className="space-y-3">
                {editor}
                {keys.length > 0 && (
                    <div className="p-3 rounded-xl border border-[var(--theme-border)]">
                        <div className="text-xs font-semibold mb-2">Available info fields — click to add</div>
                        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-auto">
                            {keys.map((k) => (
                                <button key={k} type="button" onClick={() => addKey(k)} className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-xs text-left cursor-pointer" title={infoKeys[k]}>
                                    <code>{k}</code> <span className="text-slate-400">{infoKeys[k].slice(0, 24)}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            {preview}
        </div>
    );
}
