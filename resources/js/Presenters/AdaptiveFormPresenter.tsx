import DatePicker from '../Components/DatePicker';
import React, { useMemo, useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import { useTranslation } from '../hooks/useTranslation';
import type { PresenterField } from './templatePresets';
import GeoMapPicker from './GeoMapPicker';
import {
    ColorSwatchField,
    DateRangePicker,
    GeoNamesLookupField,
    MarkdownTextField,
    MeasurementField,
    NhleLookupField,
    NumericSliderField,
    RatingScaleField,
    TagChipsField,
} from './fields';
import type { DateRangeValue, GeoNamesValue, MeasurementValue, NhleValue } from './fields';
import TaskProgressIndicator from './TaskProgressIndicator';
import { pickInfo, type TaskDisplayConfig } from '../sdk/taskDisplay';
import TaskDisplayBlocks from './TaskDisplayBlocks';
import TaskAttribution from './TaskAttribution';
import IiifMinimalViewer from './IiifMinimalViewer';
import ZoomableImageViewer from '../Components/ZoomableImageViewer';

interface GenericTaskInfo {
    image_url?: string;
    manifest_url?: string;
    url_b?: string;
    url_m?: string;
    text?: string;
    question?: string;
    provider?: string;
    source_uri?: string;
    attribution?: string;
}

interface Props {
    projectShortName: string;
    title?: string;
    defaultQuestion?: string;
    schema: PresenterField[];
    /** Template slug; enables `presenter.<slug>.*` lookups in lang/*.json */
    i18nKey?: string;
    display?: TaskDisplayConfig;
}

const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm shadow-2xs focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30';

export default function AdaptiveFormPresenter({
    projectShortName,
    title = 'Task',
    defaultQuestion = 'Complete the fields below',
    schema,
    i18nKey,
    display,
}: Props) {
    const { t, locale } = useTranslation();
    // Translate a presenter string via lang/*.json, falling back to the manifest text.
    const tr = (path: string, fallback: string): string =>
        i18nKey && fallback ? t(`presenter.${i18nKey}.${path}`, fallback) : fallback;
    const trLabel = (f: PresenterField) =>
        f.translations?.[locale]?.label || tr(`field.${f.key}.label`, f.label);
    const trPlaceholder = (f: PresenterField) =>
        f.translations?.[locale]?.placeholder ||
        (f.placeholder ? tr(`field.${f.key}.placeholder`, f.placeholder) : undefined);
    const trOption = (f: PresenterField, opt: string) =>
        f.translations?.[locale]?.options?.[opt] || tr(`field.${f.key}.option.${opt}`, opt);
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<GenericTaskInfo, Record<string, unknown>>(projectShortName);

    const [values, setValues] = useState<Record<string, unknown>>({});
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [rotation, setRotation] = useState(0);
    const [zoom, setZoom] = useState(1);
    const [currentStep, setCurrentStep] = useState(0);

    const steps = useMemo(() => {
        const hasSteps = schema.some((f) => Boolean(f.step));
        if (!hasSteps) {
            return [{ label: 'Details', fields: schema }];
        }
        const map = new Map<string, PresenterField[]>();
        for (const field of schema) {
            const label = field.step || 'General';
            if (!map.has(label)) map.set(label, []);
            map.get(label)!.push(field);
        }
        return Array.from(map.entries()).map(([label, fields]) => ({ label, fields }));
    }, [schema]);

    const isMultiStep = steps.length > 1;
    const safeStep = Math.min(currentStep, steps.length - 1);
    const activeFields = steps[safeStep]?.fields ?? schema;

    if (loading) return <div className="p-8 text-center opacity-70">Loading next task…</div>;
    if (error) return <div className="p-6 rounded-xl bg-red-50 text-red-700">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All tasks completed!</h2>
                <p className="text-sm opacity-75">
                    {progress.total === 0
                        ? 'This project has no tasks yet. Import tasks from the Manage page to get started.'
                        : `You have completed ${progress.done} of ${progress.total} tasks.`}
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const raw = info as Record<string, unknown>;
    const pick = (k?: string) => pickInfo(raw, k);
    const imageUrl = pick(display?.image_field) || info.image_url || info.url_b || info.url_m;
    const bodyText = display?.text_field ? pick(display.text_field) : info.text;
    const itemTitle = pick(display?.title_field);
    const questionText = pick(display?.question_field) ?? info.question;
    const extras = (display?.extra_fields ?? [])
        .map((f) => ({ label: f.label || f.key, value: pick(f.key) }))
        .filter((f) => f.value !== undefined);

    const validateFields = (fieldsToCheck: PresenterField[]): boolean => {
        const nextErrors: Record<string, string> = {};
        for (const f of fieldsToCheck) {
            if (!f.required) continue;
            const val = values[f.key];
            const empty =
                f.type === 'multiselect' || f.type === 'tags'
                    ? !Array.isArray(val) || val.length === 0
                    : f.type === 'geopoint'
                      ? !val ||
                        typeof val !== 'object' ||
                        !(val as { lat?: string; lon?: string }).lat ||
                        !(val as { lat?: string; lon?: string }).lon
                      : f.type === 'daterange'
                        ? !val ||
                          typeof val !== 'object' ||
                          !(val as DateRangeValue).start ||
                          !(val as DateRangeValue).end
                        : f.type === 'measurement'
                          ? !val ||
                            typeof val !== 'object' ||
                            String((val as MeasurementValue).amount ?? '').trim() === ''
                          : f.type === 'geonames'
                            ? !val || typeof val !== 'object' || !(val as GeoNamesValue).geonameId
                            : f.type === 'nhle'
                              ? !val || typeof val !== 'object' || !(val as NhleValue).listEntry
                              : val === undefined || val === null || String(val).trim() === '';
            if (empty) {
                nextErrors[f.key] = `${trLabel(f)} is required.`;
            }
        }
        setFieldErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateFields(schema)) return;
        await submitAnswer(values);
        setValues({});
        setFieldErrors({});
        setRotation(0);
        setCurrentStep(0);
    };

    return (
        <div className="space-y-4">
            <TaskProgressIndicator
                label={title}
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />
            <TaskAttribution info={task.info} />

            <div className="grid lg:grid-cols-2 gap-6 items-start">
                {/* Sticky Media Viewer */}
                <div className="lg:sticky lg:top-20 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-3">
                    {display?.blocks && display.blocks.length > 0 ? (
                        <TaskDisplayBlocks blocks={display.blocks} info={raw} taskId={task.id} />
                    ) : (
                        <>
                    {info.manifest_url ? (
                        <IiifMinimalViewer manifestUrl={info.manifest_url} taskInfo={info} height="480px" />
                    ) : imageUrl ? (
                        <ZoomableImageViewer
                            src={imageUrl}
                            alt={`Task ${task.id}`}
                            title="Source Item"
                        />
                    ) : null}
                    {bodyText && (
                        <blockquote className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm leading-relaxed whitespace-pre-wrap">
                            {bodyText}
                        </blockquote>
                    )}
                    {info.provider === 'nhle' && info.source_uri && /^https:\/\/historicengland\.org\.uk\/listing\/the-list\/list-entry\/\d+$/.test(info.source_uri) && (
                        <a className="block text-sm underline" href={info.source_uri} target="_blank" rel="noreferrer">
                            View listing on Historic England
                        </a>
                    )}
                    {info.provider === 'nhle' && info.attribution && <p className="text-xs text-slate-500">{info.attribution}</p>}
                    {extras.length > 0 && (
                        <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                            {extras.map((f) => (
                                <React.Fragment key={f.label}>
                                    <dt className="font-semibold text-slate-500">{f.label}</dt>
                                    <dd className="break-words">{f.value}</dd>
                                </React.Fragment>
                            ))}
                        </dl>
                    )}
                    {!imageUrl && !bodyText && (
                        <div className="p-8 text-center text-xs text-slate-400">
                            No image_url or text on this task
                        </div>
                    )}
                        </>
                    )}
                </div>

                {/* Adaptive Form */}
                <form
                    onSubmit={handleSubmit}
                    className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4"
                >
                    {!display?.blocks?.length && itemTitle && <h3 className="text-base font-semibold text-slate-700">{itemTitle}</h3>}
                    <h2 className="text-lg font-bold">{questionText ?? tr('question', defaultQuestion)}</h2>

                    {isMultiStep && (
                        <div className="border-b border-slate-200 pb-3">
                            <div className="flex flex-wrap gap-1.5">
                                {steps.map((s, idx) => {
                                    const active = idx === safeStep;
                                    const done = idx < safeStep;
                                    return (
                                        <button
                                            key={s.label}
                                            type="button"
                                            onClick={() => setCurrentStep(idx)}
                                            className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer transition ${
                                                active
                                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                                    : done
                                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:border-emerald-400'
                                                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                                            }`}
                                        >
                                            {idx + 1}. {tr(`step.${s.label}`, s.label)}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-4">
                        {activeFields.map((field) => (
                            <div
                                key={field.key}
                                className={field.width === 'half' ? '' : 'sm:col-span-2'}
                            >
                                <label className="block text-xs font-semibold mb-1">
                                    {trLabel(field)}
                                    {field.required && (
                                        <span className="text-red-600 ml-1" aria-hidden="true">
                                            *
                                        </span>
                                    )}
                                </label>
                                {field.type === 'textarea' ? (
                                    <textarea
                                        rows={3}
                                        value={String(values[field.key] ?? '')}
                                        placeholder={trPlaceholder(field)}
                                        onChange={(e) =>
                                            setValues((p) => ({ ...p, [field.key]: e.target.value }))
                                        }
                                        className={inputCls}
                                    />
                                ) : field.type === 'markdown' ? (
                                    <MarkdownTextField
                                        value={String(values[field.key] ?? '')}
                                        placeholder={trPlaceholder(field)}
                                        config={field.markdownConfig}
                                        onChange={(md) =>
                                            setValues((p) => ({ ...p, [field.key]: md }))
                                        }
                                    />
                                ) : field.type === 'select' ? (
                                    <select
                                        value={String(values[field.key] ?? '')}
                                        onChange={(e) =>
                                            setValues((p) => ({ ...p, [field.key]: e.target.value }))
                                        }
                                        className={inputCls}
                                    >
                                        <option value="">Select…</option>
                                        {(field.options ?? []).map((opt) => (
                                            <option key={opt} value={opt}>
                                                {trOption(field, opt)}
                                            </option>
                                        ))}
                                    </select>
                                ) : field.type === 'radio' ? (
                                    <div className="flex flex-wrap gap-2 p-2.5 border border-slate-200 bg-slate-50/60">
                                        {(field.options ?? []).map((opt) => {
                                            const checked = String(values[field.key] ?? '') === opt;
                                            return (
                                                <label
                                                    key={opt}
                                                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold border cursor-pointer transition ${
                                                        checked
                                                            ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                                    }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name={`field-${field.key}`}
                                                        value={opt}
                                                        checked={checked}
                                                        onChange={() =>
                                                            setValues((p) => ({ ...p, [field.key]: opt }))
                                                        }
                                                        className="sr-only"
                                                    />
                                                    <span
                                                        className={`w-2.5 h-2.5 rounded-full border ${
                                                            checked
                                                                ? 'bg-[#f59e0b] border-white'
                                                                : 'border-slate-400 bg-white'
                                                        }`}
                                                    />
                                                    <span>{trOption(field, opt)}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                ) : field.type === 'multiselect' ? (
                                    <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/60">
                                        {(field.options ?? []).map((opt) => {
                                            const selected = Array.isArray(values[field.key])
                                                ? (values[field.key] as string[]).includes(opt)
                                                : false;
                                            return (
                                                <button
                                                    key={opt}
                                                    type="button"
                                                    onClick={() => {
                                                        const prev = Array.isArray(values[field.key])
                                                            ? (values[field.key] as string[])
                                                            : [];
                                                        const next = selected
                                                            ? prev.filter((v) => v !== opt)
                                                            : [...prev, opt];
                                                        setValues((p) => ({ ...p, [field.key]: next }));
                                                    }}
                                                    className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition ${
                                                        selected
                                                            ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-xs'
                                                            : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-400'
                                                    }`}
                                                >
                                                    {trOption(field, opt)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : field.type === 'geopoint' ? (
                                    <GeoMapPicker
                                        value={
                                            (values[field.key] as { lat: string; lon: string }) ?? {
                                                lat: '',
                                                lon: '',
                                            }
                                        }
                                        mapConfig={field.mapConfig}
                                        onChange={(coords) =>
                                            setValues((p) => ({ ...p, [field.key]: coords }))
                                        }
                                    />
                                ) : field.type === 'geonames' ? (
                                    <GeoNamesLookupField
                                        value={(values[field.key] as GeoNamesValue | null) ?? null}
                                        config={field.geonamesConfig}
                                        placeholder={trPlaceholder(field)}
                                        onChange={(place) =>
                                            setValues((p) => ({ ...p, [field.key]: place }))
                                        }
                                    />
                                ) : field.type === 'nhle' ? (
                                    <NhleLookupField
                                        value={(values[field.key] as NhleValue | null) ?? null}
                                        config={field.nhleConfig}
                                        placeholder={trPlaceholder(field)}
                                        onChange={(entry) =>
                                            setValues((p) => ({ ...p, [field.key]: entry }))
                                        }
                                    />
                                ) : field.type === 'date' ? (
                                    <DatePicker
                                        includeTime={field.dateConfig?.includeTime}
                                        min={field.dateConfig?.min}
                                        max={field.dateConfig?.max}
                                        value={String(values[field.key] ?? '')}
                                        onChange={(v) =>
                                            setValues((p) => ({ ...p, [field.key]: v }))
                                        }
                                    />
                                ) : field.type === 'daterange' ? (
                                    <DateRangePicker
                                        value={
                                            (values[field.key] as DateRangeValue) ?? {
                                                start: '',
                                                end: '',
                                            }
                                        }
                                        config={field.dateConfig}
                                        onChange={(range) =>
                                            setValues((p) => ({ ...p, [field.key]: range }))
                                        }
                                    />
                                ) : field.type === 'slider' ? (
                                    <NumericSliderField
                                        label={trLabel(field)}
                                        value={
                                            typeof values[field.key] === 'number'
                                                ? (values[field.key] as number)
                                                : ''
                                        }
                                        config={field.sliderConfig}
                                        onChange={(num) =>
                                            setValues((p) => ({ ...p, [field.key]: num }))
                                        }
                                    />
                                ) : field.type === 'rating' ? (
                                    <RatingScaleField
                                        label={trLabel(field)}
                                        value={
                                            typeof values[field.key] === 'number'
                                                ? (values[field.key] as number)
                                                : ''
                                        }
                                        config={
                                            field.ratingConfig && {
                                                ...field.ratingConfig,
                                                minLabel: field.ratingConfig.minLabel
                                                    ? tr(`field.${field.key}.ratingMin`, field.ratingConfig.minLabel)
                                                    : undefined,
                                                maxLabel: field.ratingConfig.maxLabel
                                                    ? tr(`field.${field.key}.ratingMax`, field.ratingConfig.maxLabel)
                                                    : undefined,
                                            }
                                        }
                                        onChange={(num) =>
                                            setValues((p) => ({ ...p, [field.key]: num }))
                                        }
                                    />
                                ) : field.type === 'tags' ? (
                                    <TagChipsField
                                        value={
                                            Array.isArray(values[field.key])
                                                ? (values[field.key] as string[])
                                                : []
                                        }
                                        config={field.tagsConfig}
                                        placeholder={trPlaceholder(field)}
                                        onChange={(tags) =>
                                            setValues((p) => ({ ...p, [field.key]: tags }))
                                        }
                                    />
                                ) : field.type === 'measurement' ? (
                                    <MeasurementField
                                        value={
                                            (values[field.key] as MeasurementValue) ?? {
                                                amount: '',
                                                unit: field.measurementConfig?.units?.[0] ?? 'mm',
                                            }
                                        }
                                        config={field.measurementConfig}
                                        onChange={(m) =>
                                            setValues((p) => ({ ...p, [field.key]: m }))
                                        }
                                    />
                                ) : field.type === 'color' ? (
                                    <ColorSwatchField
                                        value={String(values[field.key] ?? '')}
                                        config={field.colorConfig}
                                        onChange={(hex) =>
                                            setValues((p) => ({ ...p, [field.key]: hex }))
                                        }
                                    />
                                ) : (
                                    <input
                                        type="text"
                                        value={String(values[field.key] ?? '')}
                                        placeholder={trPlaceholder(field)}
                                        maxLength={field.maxLength ?? 500}
                                        onChange={(e) =>
                                            setValues((p) => ({ ...p, [field.key]: e.target.value }))
                                        }
                                        className={inputCls}
                                    />
                                )}
                                {fieldErrors[field.key] && (
                                    <p className="text-xs font-medium text-red-600 mt-1">
                                        {fieldErrors[field.key]}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                        {isMultiStep && safeStep > 0 && (
                            <button
                                type="button"
                                onClick={() => setCurrentStep((s) => Math.max(0, s - 1))}
                                className="px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                            >
                                ← Back
                            </button>
                        )}
                        {isMultiStep && safeStep < steps.length - 1 ? (
                            <button
                                key="next-step-btn"
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    if (!validateFields(activeFields)) return;
                                    setCurrentStep((s) => Math.min(steps.length - 1, s + 1));
                                }}
                                className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                            >
                                Next Step →
                            </button>
                        ) : (
                            <button
                                key="submit-btn"
                                type="submit"
                                disabled={submitting}
                                className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                            >
                                {submitting ? 'Submitting…' : 'Submit'}
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => {
                                setCurrentStep(0);
                                skipTask();
                            }}
                            className="ml-auto px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                        >
                            Skip
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
