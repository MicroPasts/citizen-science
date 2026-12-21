import React, { useEffect, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import {
    DISCOVERED_TEMPLATES,
    PresenterField,
    TEMPLATE_PRESETS,
} from '../../Presenters/templatePresets';

interface Props {
    slug: string;
    name?: string;
    description?: string;
    schema?: PresenterField[];
    question?: string;
    onClose: () => void;
    onSelect?: (slug: string) => void;
}

function renderMockField(field: PresenterField) {
    const { t } = useTranslation();
    const label = field.label || field.key;
    switch (field.type) {
        case 'textarea':
        case 'markdown':
            return (
                <textarea
                    readOnly
                    rows={2}
                    value={`Sample ${label.toLowerCase()} entry…`}
                    className="w-full px-2.5 py-1.5 border border-slate-300 bg-slate-50 text-xs text-slate-600 rounded"
                />
            );
        case 'select':
            return (
                <select
                    disabled
                    className="w-full px-2.5 py-1.5 border border-slate-300 bg-slate-50 text-xs text-slate-600 rounded"
                >
                    <option>{field.options?.[0] ?? 'Sample option'}</option>
                </select>
            );
        case 'multiselect':
        case 'tags':
            return (
                <div className="flex flex-wrap gap-1.5">
                    {(field.options?.slice(0, 4) ?? ['Tag A', 'Tag B', 'Tag C']).map((opt, idx) => (
                        <span
                            key={opt}
                            className={`px-2 py-0.5 text-[11px] rounded border ${
                                idx === 0
                                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-medium'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                        >
                            {opt}
                        </span>
                    ))}
                </div>
            );
        case 'date':
            return (
                <div className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 text-xs text-slate-600 rounded flex items-center justify-between">
                    <span>{t("ui.components.presenters.template_preview_modal.14_oct_1924", "14 Oct 1924")}</span>
                    <span className="text-slate-400">📅</span>
                </div>
            );
        case 'daterange':
            return (
                <div className="grid grid-cols-2 gap-2">
                    <div className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 text-xs text-slate-600 rounded">
                        {t("ui.components.presenters.template_preview_modal.01_jan_1920", "01 Jan 1920")}</div>
                    <div className="px-2.5 py-1.5 border border-slate-300 bg-slate-50 text-xs text-slate-600 rounded">
                        {t("ui.components.presenters.template_preview_modal.31_dec_1930", "31 Dec 1930")}</div>
                </div>
            );
        case 'rating':
            return (
                <div className="flex gap-1 text-amber-400 text-sm">
                    <span>★</span><span>★</span><span>★</span><span className="text-slate-300">★</span><span className="text-slate-300">★</span>
                </div>
            );
        case 'slider':
            return (
                <div className="flex items-center gap-2">
                    <input type="range" min={0} max={100} value={65} readOnly className="w-full" />
                    <span className="text-[11px] font-mono text-slate-500">65</span>
                </div>
            );
        case 'geopoint':
            return (
                <div className="rounded border border-slate-300 overflow-hidden bg-white">
                    <div className="px-2 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5">
                        <input
                            type="text"
                            readOnly
                            value="London, United Kingdom"
                            className="flex-1 px-2 py-0.5 text-[11px] bg-white border border-slate-200 rounded text-slate-600"
                        />
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                            {t("ui.components.presenters.template_preview_modal.pin", "Pin")}</span>
                    </div>
                    <div
                        className="relative h-28 bg-emerald-50/70 flex items-center justify-center"
                        style={{
                            backgroundImage:
                                'linear-gradient(to right, rgba(16,185,129,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.12) 1px, transparent 1px)',
                            backgroundSize: '20px 20px',
                        }}
                    >
                        <div className="absolute top-1.5 left-1.5 flex flex-col bg-white border border-slate-300 rounded text-[10px] font-bold text-slate-600 leading-none">
                            <span className="px-1.5 py-0.5 border-b border-slate-200">+</span>
                            <span className="px-1.5 py-0.5">−</span>
                        </div>
                        <div className="flex flex-col items-center">
                            <span className="text-lg leading-none">📍</span>
                            <span className="mt-0.5 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-mono text-slate-700 shadow-xs">
                                51.5074, -0.1278
                            </span>
                        </div>
                    </div>
                </div>
            );
        default:
            return (
                <input
                    type="text"
                    readOnly
                    value={field.placeholder || `Sample ${label.toLowerCase()}`}
                    className="w-full px-2.5 py-1.5 border border-slate-300 bg-slate-50 text-xs text-slate-600 rounded"
                />
            );
    }
}

function renderComponentMock(slug: string) {
    const { t } = useTranslation();
    switch (slug) {
        case 'iiif_annotator':
            return (
                <div className="space-y-3">
                    <div className="flex gap-2 text-[11px] font-mono">
                        <span className="px-2 py-1 bg-indigo-600 text-white rounded">{t("ui.components.presenters.template_preview_modal.rectangle", "Rectangle")}</span>
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded">{t("ui.components.presenters.template_preview_modal.polygon", "Polygon")}</span>
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded">{t("ui.components.presenters.template_preview_modal.point", "Point")}</span>
                    </div>
                    <div className="p-2.5 border border-slate-200 rounded bg-slate-50 text-xs space-y-1">
                        <div className="font-semibold text-slate-700">{t("ui.components.presenters.template_preview_modal.captured_w3c_regions_2", "Captured W3C Regions (2)")}</div>
                        <div className="text-slate-500 font-mono text-[11px]">#1 xywh=120,84,240,160 — Inscription</div>
                        <div className="text-slate-500 font-mono text-[11px]">#2 xywh=410,210,95,95 — Stamp</div>
                    </div>
                </div>
            );
        case 'heritage_3d':
            return (
                <div className="space-y-2 text-xs text-slate-600">
                    <div className="p-3 border border-slate-200 rounded bg-slate-900 text-slate-200 font-mono text-center">
                        {t("ui.components.presenters.template_preview_modal.3d_glb_gaussian_splat_viewport_orbit_zoom_", "3D GLB / Gaussian Splat Viewport (Orbit, Zoom, W3C 3D Pin)")}</div>
                    <div className="text-[11px] text-slate-500">{t("ui.components.presenters.template_preview_modal.annotation_1_rim_fracture_x_0_14_y_0_82_z_", "Annotation #1: Rim fracture (x: 0.14, y: 0.82, z: -0.05)")}</div>
                </div>
            );
        case 'ocr_transcription':
            return (
                <div className="space-y-2">
                    <div className="flex gap-2 text-[11px]">
                        <span className="px-2 py-0.5 bg-slate-100 rounded font-mono">{t("ui.components.presenters.template_preview_modal.ink_boost", "Ink Boost")}</span>
                        <span className="px-2 py-0.5 bg-slate-100 rounded font-mono">{t("ui.components.presenters.template_preview_modal.line_numbers", "Line Numbers")}</span>
                    </div>
                    <div className="p-2.5 border border-slate-300 rounded bg-slate-50 font-mono text-xs text-slate-700 space-y-1">
                        <div>{t("ui.components.presenters.template_preview_modal.1_received_from_the_excavation_at_ur", "1 | Received from the excavation at Ur...")}</div>
                        <div>{t("ui.components.presenters.template_preview_modal.2_three_bronze_axe_heads_length_14_2_cm", "2 | Three bronze axe-heads, length 14.2 cm")}</div>
                    </div>
                </div>
            );
        case 'audio_transcription':
            return (
                <div className="space-y-2">
                    <div className="p-2.5 border border-slate-200 rounded bg-slate-50 flex items-center justify-between text-xs">
                        <span className="font-mono">▶ 00:14 / 03:42</span>
                        <div className="flex gap-1 font-mono text-[11px]">
                            <span className="px-1.5 py-0.5 bg-white border rounded">-5s</span>
                            <span className="px-1.5 py-0.5 bg-white border rounded">1.0×</span>
                            <span className="px-1.5 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded">+ [00:14]</span>
                        </div>
                    </div>
                    <div className="p-2 border border-slate-300 rounded bg-slate-50 text-xs text-slate-600">
                        [00:14] Speaker 1: We arrived at the dig site early in November…
                    </div>
                </div>
            );
        case 'image_classification':
            return (
                <div className="flex flex-wrap gap-2">
                    {['Intact', 'Fragmentary', 'Illegible', 'Skip'].map((c, i) => (
                        <span
                            key={c}
                            className={`px-3 py-1.5 text-xs font-semibold rounded border ${
                                i === 0 ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700 border-slate-300'
                            }`}
                        >
                            {c}
                        </span>
                    ))}
                </div>
            );
        default:
            return (
                <div className="p-3 border border-slate-200 rounded bg-slate-50 text-xs text-slate-600">
                    {t("ui.components.presenters.template_preview_modal.interactive_custom_presenter_stage_with_ta", "Interactive custom presenter stage with task media and submission controls.")}</div>
            );
    }
}

/** Modal showing a mock preview of any presenter template with dummy data. */
export default function TemplatePreviewModal({ slug, name, description, schema, question, onClose, onSelect }: Props) {
    const { t } = useTranslation();
    const manifest = DISCOVERED_TEMPLATES[slug];
    const preset = TEMPLATE_PRESETS[slug];
    const title = name || manifest?.label || slug;
    const desc = description || manifest?.description || '';
    const kind = manifest?.kind ?? 'schema';
    const fields = schema && schema.length > 0 ? schema : (preset?.fields ?? []);
    const displayQuestion = question || preset?.question || 'Task Form Preview';

    const steps = React.useMemo(() => {
        const hasSteps = fields.some((f) => Boolean(f.step));
        if (!hasSteps) return [{ title: '', fields }];
        const groups = new Map<string, PresenterField[]>();
        for (const f of fields) {
            const key = f.step || 'General';
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push(f);
        }
        return Array.from(groups.entries()).map(([title, list]) => ({ title, fields: list }));
    }, [fields]);

    const [activeStep, setActiveStep] = useState(0);
    useEffect(() => {
        setActiveStep(0);
    }, [slug]);

    const currentFields = steps[activeStep]?.fields ?? fields;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={`Preview: ${title}`}
        >
            <div
                className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-[#192036]">{title}</h3>
                            <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                                {kind === 'component' ? t("ui.pages.admin.templates.react_component", "React Component") : t("ui.pages.admin.templates.adaptive_schema", "Adaptive Schema")}
                            </span>
                        </div>
                        {desc && <p className="text-xs text-slate-500 mt-1">{desc}</p>}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-slate-400 hover:text-slate-700 text-lg leading-none cursor-pointer"
                        aria-label={t("ui.components.presenters.template_preview_modal.close_preview", "Close preview")}
                    >
                        ✕
                    </button>
                </div>

                <div className="p-5 overflow-y-auto grid md:grid-cols-2 gap-5 bg-slate-50/50">
                    <div className="border border-slate-200 bg-white rounded-lg p-3 flex flex-col self-start">
                        <div className="text-[10px] font-mono uppercase text-slate-400 mb-2">
                            {t("ui.components.presenters.template_preview_modal.sample_task_media_dummy_data", "Sample Task Media (Dummy Data)")}</div>
                        <div className="aspect-[4/3] rounded bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-500 p-4 text-center">
                            <span className="text-2xl mb-1">🖼️</span>
                            <span className="text-xs font-medium">{t("ui.components.presenters.template_preview_modal.sample_archival_item_1042", "Sample Archival Item #1042")}</span>
                            <span className="text-[11px] text-slate-400 mt-0.5">
                                {manifest?.category ?? 'Heritage & Archives'}
                            </span>
                        </div>
                    </div>

                    <div className="border border-slate-200 bg-white rounded-lg p-4 space-y-3">
                        <div className="text-[10px] font-mono uppercase text-slate-400">
                            {displayQuestion}
                        </div>
                        {kind === 'component' ? (
                            renderComponentMock(slug)
                        ) : fields.length > 0 ? (
                            <div className="space-y-3">
                                {steps.length > 1 && (
                                    <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-200">
                                        {steps.map((s, idx) => (
                                            <button
                                                key={s.title}
                                                type="button"
                                                onClick={() => setActiveStep(idx)}
                                                className={`px-2 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                                                    idx === activeStep
                                                        ? 'bg-[#2c1f6d] text-white'
                                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                }`}
                                            >
                                                {idx + 1}. {s.title}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {currentFields.map((f) => (
                                    <div key={f.key}>
                                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                            {f.label || f.key}
                                            {f.required && <span className="text-red-500 ml-0.5">*</span>}
                                        </label>
                                        {renderMockField(f)}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-500">{t("ui.components.presenters.template_preview_modal.no_schema_fields_configured", "No schema fields configured.")}</p>
                        )}
                    </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-200 bg-white flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                        {t('common.close', 'Close')}
                    </button>
                    {onSelect && (
                        <button
                            type="button"
                            onClick={() => {
                                onSelect(slug);
                                onClose();
                            }}
                            className="px-4 py-1.5 text-xs font-semibold bg-[#2c1f6d] text-white rounded hover:opacity-90 cursor-pointer"
                        >
                            {t("ui.components.presenters.template_preview_modal.use_this_template", "Use this template")}</button>
                    )}
                </div>
            </div>
        </div>
    );
}
