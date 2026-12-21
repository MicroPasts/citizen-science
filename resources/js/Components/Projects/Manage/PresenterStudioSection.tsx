import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import type { PresenterConfig, PresenterTemplateName } from '../../../Presenters/PresenterRenderer';
import { PresenterField, TEMPLATE_PRESETS } from '../../../Presenters/templatePresets';
import { useTranslation } from '../../../hooks/useTranslation';
import FieldConfigPanel, { FieldTranslationsSection } from './FieldConfigPanel';
import TemplatePreviewModal from '../../Presenters/TemplatePreviewModal';
import TaskDisplayEditor from './TaskDisplayEditor';
import OpenHeritageFeeds from './OpenHeritageFeeds';
import {
    type AvailableTemplateOption,
    type ManagedProject,
    STARTER_HTML,
    inputClass,
    primaryBtnClass,
} from './types';

const EXTRA_CONFIG_TYPES = new Set<PresenterField['type']>([
    'select',
    'radio',
    'multiselect',
    'geopoint',
    'geonames',
    'nhle',
    'markdown',
    'date',
    'daterange',
    'slider',
    'rating',
    'tags',
    'measurement',
    'color',
]);

function getExtraConfigSummary(field: PresenterField): string {
    switch (field.type) {
        case 'geopoint':
            return `Map Settings (${field.mapConfig?.center?.[0]?.toFixed(2) ?? '51.51'}, ${field.mapConfig?.center?.[1]?.toFixed(2) ?? '-0.13'} · z${field.mapConfig?.zoom ?? 6})`;
        case 'geonames':
            return `GeoNames (${field.geonamesConfig?.country || 'Worldwide'})`;
        case 'nhle':
            return `NHLE (max ${field.nhleConfig?.limit ?? 10})`;
        case 'markdown':
            return `Markdown (${field.markdownConfig?.rows ?? 5} rows)`;
        case 'date':
        case 'daterange':
            return 'Date Settings';
        case 'slider':
            return `Slider (${field.sliderConfig?.min ?? 0}–${field.sliderConfig?.max ?? 100}${field.sliderConfig?.unit ?? ''})`;
        case 'rating':
            return `Scale (${field.ratingConfig?.min ?? 1}–${field.ratingConfig?.max ?? 5} · ${field.ratingConfig?.style ?? 'numbers'})`;
        case 'tags':
            return `Tag Settings (${(field.tagsConfig?.suggestions ?? []).length} suggestions)`;
        case 'measurement':
            return `Units (${(field.measurementConfig?.units ?? ['mm', 'cm', 'm']).join(', ')})`;
        case 'color':
            return 'Color Swatch Settings';
        default:
            return `Edit Choices (${(field.options ?? []).length})`;
    }
}

export default function PresenterStudioSection({
    project,
    availableTemplates,
    templateCategories,
    infoKeys = {},
    sampleInfos = [],
}: {
    project: ManagedProject;
    availableTemplates: AvailableTemplateOption[];
    templateCategories: string[];
    infoKeys?: Record<string, string>;
    sampleInfos?: Record<string, unknown>[];
}) {
    const [tab, setTab] = useState<'setup' | 'source'>('setup');
    const { t } = useTranslation();
    const initialConfig = project.presenter_config ?? {};

    const [rawMode, setRawMode] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [rawJson, setRawJson] = useState('');

    const startStudioTour = () => {
        const tour = driver({
            showProgress: true,
            animate: true,
            steps: [
                {
                    element: '[data-tour="studio-template"]',
                    popover: {
                        title: '1. Choose a Template',
                        description: 'Pick a built-in React Component or Adaptive Schema template, and click "Preview template" to see it with dummy data.',
                    },
                },
                {
                    element: '[data-tour="studio-question"]',
                    popover: {
                        title: '2. Task Question',
                        description: 'Set the prompt shown to volunteers above the form.',
                    },
                },
                {
                    popover: {
                        title: '3. Customize Fields & Save',
                        description: 'Add, reorder, or configure form fields below, then save and test in Draft mode before publishing.',
                    },
                },
            ],
        });
        tour.drive();
    };
    const [rawError, setRawError] = useState<string | null>(null);
    const [expandedFields, setExpandedFields] = useState<Record<number, boolean>>({});
    const [dragIndex, setDragIndex] = useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
    const [choicesText, setChoicesText] = useState(
        (initialConfig.choices ?? ['Yes', 'No', 'Not sure']).join(', ')
    );

    const form = useForm({
        name: project.name,
        n_answers_default: project.n_answers_default,
        presenter_type: project.presenter_type || 'react',
        presenter_config: {
            template: initialConfig.template ?? 'image_classification',
            template_name: initialConfig.template_name ?? '',
            question: initialConfig.question ?? '',
            choices: initialConfig.choices ?? ['Yes', 'No', 'Not sure'],
            fields: initialConfig.fields ?? ['transcription'],
            schema:
                initialConfig.schema ??
                TEMPLATE_PRESETS[initialConfig.template ?? 'bronze_age_index']?.fields ??
                [],
            html: initialConfig.html ?? STARTER_HTML,
            display: initialConfig.display ?? {},
        } as PresenterConfig,
    });
    const templateForm = useForm({
        name: '',
        category: templateCategories[0] ?? '',
        question: '',
        schema: [] as PresenterField[],
    });

    const savePresenter = (e: React.FormEvent) => {
        e.preventDefault();
        form.patch(`/projects/${project.short_name}`);
    };

    const schema = form.data.presenter_config.schema ?? [];

    return (
        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--theme-border)] pb-5">
                <div>
                    <h2 className="text-xl font-bold tracking-tight">{t("ui.components.projects.manage.presenter_studio_section.presenter_studio", "Presenter Studio")}</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                        {t("ui.components.projects.manage.presenter_studio_section.configure_how_volunteers_see_and_answer_ea", "Configure how volunteers see and answer each task in the browser.")}</p>
                </div>
                <div className="flex gap-2 p-1 rounded-xl bg-slate-100 text-xs font-semibold">
                    <button
                        type="button"
                        onClick={() => form.setData('presenter_type', 'react')}
                        className={`px-3.5 py-2 rounded-lg cursor-pointer transition ${
                            form.data.presenter_type === 'react'
                                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        {t("ui.components.projects.manage.presenter_studio_section.react_template", "React Template")}</button>
                    <button
                        type="button"
                        onClick={() => form.setData('presenter_type', 'custom_html')}
                        className={`px-3.5 py-2 rounded-lg cursor-pointer transition ${
                            form.data.presenter_type === 'custom_html'
                                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        {t("ui.pages.docs.custom_html_js", "Custom HTML / JS")}</button>
                </div>
            </div>

            {/* Danger Warning: Schema changes after campaign launch */}
            <div
                role="alert"
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                    project.task_runs_count > 0 || project.published
                        ? 'bg-red-50 border-red-300 text-red-900'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
            >
                <span className="text-lg leading-none mt-0.5 shrink-0" aria-hidden="true">
                    ⚠
                </span>
                <div className="space-y-1 text-xs sm:text-sm leading-relaxed flex-1">
                    <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">
                            {project.task_runs_count > 0
                                ? `Danger — Active Campaign (${project.task_runs_count} task run${project.task_runs_count === 1 ? '' : 's'} recorded): Changing fields now will create inconsistent result frames.`
                                : t("ui.components.projects.manage.presenter_studio_section.important_finalize_your_form_fields_before", "Important — Finalize your form fields before going live.")}
                        </p>
                        <button
                            type="button"
                            onClick={startStudioTour}
                            className="shrink-0 px-2.5 py-1 text-xs font-semibold rounded border border-current/30 hover:bg-white/60 cursor-pointer"
                        >
                            {t("ui.components.projects.manage.presenter_studio_section.take_a_tour", "Take a tour")}</button>
                    </div>
                    <p className="opacity-90">
                        {t("ui.components.projects.manage.presenter_studio_section.adding_removing_or_renaming_presenter_fiel", "Adding, removing, or renaming presenter fields after volunteers have started submitting answers will result in")}<strong>{t("ui.components.projects.manage.presenter_studio_section.inconsistent_result_frames", "inconsistent result frames")}</strong> {t("ui.components.projects.manage.presenter_studio_section.across_exported_csv_json_json_ld_datasets_", "across exported CSV/JSON/JSON-LD datasets (earlier runs will lack the new keys). Test your presenter in")}<strong>{t("ui.pages.projects.manage.draft", "Draft")}</strong> {t("ui.components.projects.manage.presenter_studio_section.mode_and_clear_test_task_runs_in_settings_", "mode and clear test task runs in Settings before publishing.")}</p>
                </div>
            </div>

            {form.data.presenter_type === 'react' && (
                <div className="flex gap-1 border-b border-[var(--theme-border)] text-sm font-semibold" role="tablist">
                    {([['setup', 'Template & Fields'], ['source', 'Source Panel (visual)']] as const).map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={tab === k}
                            onClick={() => setTab(k)}
                            className={`px-4 py-2 -mb-px border-b-2 cursor-pointer ${tab === k ? 'border-[var(--theme-accent)]' : 'border-transparent text-slate-500'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            {form.data.presenter_type === 'react' && tab === 'source' && (
                <TaskDisplayEditor
                    infoKeys={infoKeys}
                    samples={sampleInfos}
                    question={form.data.presenter_config.question ?? ''}
                    schema={schema}
                    value={form.data.presenter_config.display ?? {}}
                    onChange={(display) => form.setData('presenter_config', { ...form.data.presenter_config, display })}
                />
            )}

            {(form.data.presenter_type !== 'react' || tab === 'setup') && (
                <>
            {form.data.presenter_type === 'react' ? (
                <div className="grid sm:grid-cols-2 gap-5">
                    <div data-tour="studio-template">
                        <label className="block text-sm font-semibold mb-1.5">{t("ui.pages.admin.templates.template", "Template")}</label>
                        <select
                            value={form.data.presenter_config.template}
                            onChange={(e) => {
                                const nextTemplate = e.target.value as PresenterTemplateName;
                                const custom = availableTemplates.find((tpl) => tpl.slug === nextTemplate && tpl.is_custom);
                                const preset = TEMPLATE_PRESETS[nextTemplate] ?? (custom ? {
                                    question: custom.question ?? '',
                                    fields: custom.schema ?? [],
                                } : undefined);
                                form.setData('presenter_config', {
                                    ...form.data.presenter_config,
                                    template: nextTemplate,
                                    template_name: custom?.name ?? '',
                                    question: preset?.question ?? form.data.presenter_config.question,
                                    schema: preset ? preset.fields.map((f) => ({ ...f })) : [],
                                });
                            }}
                            className={inputClass}
                        >
                            {availableTemplates.map((tpl) => (
                                <option key={tpl.slug} value={tpl.slug}>
                                    {tpl.name}
                                </option>
                            ))}
                            {form.data.presenter_config.template &&
                                !availableTemplates.some(
                                    (tpl) => tpl.slug === form.data.presenter_config.template
                                ) && (
                                    <option value={form.data.presenter_config.template}>
                                        {form.data.presenter_config.template} {t("ui.components.projects.manage.presenter_studio_section.disabled_by_admin", "(Disabled by Admin)")}</option>
                                )}
                        </select>
                        <button
                            type="button"
                            onClick={() => form.setData('presenter_config', {
                                ...form.data.presenter_config,
                                template: 'text_transcription',
                                template_name: '',
                                question: '',
                                schema: [],
                            })}
                            className="block mt-1.5 text-xs font-semibold text-[#2c1f6d] hover:underline cursor-pointer"
                        >
                            {t("ui.pages.docs.start_a_new_adaptive_template", "Start a new adaptive template")}</button>
                        {form.data.presenter_config.template && (
                            <button
                                type="button"
                                onClick={() => setPreviewOpen(true)}
                                className="mt-1.5 text-xs font-semibold text-[#2c1f6d] hover:underline cursor-pointer"
                            >
                                {t("ui.components.projects.manage.presenter_studio_section.preview_template", "Preview template →")}</button>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold mb-1.5">
                            {t("ui.components.projects.manage.presenter_studio_section.default_question_prompt", "Default Question / Prompt")}</label>
                        <input
                            type="text"
                            value={form.data.presenter_config.question ?? ''}
                            onChange={(e) =>
                                form.setData('presenter_config', {
                                    ...form.data.presenter_config,
                                    question: e.target.value,
                                })
                            }
                            placeholder="e.g. What object is shown in this photograph?"
                            className={inputClass}
                        />
                    </div>

                    {form.data.presenter_config.template === 'image_classification' ? (
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-semibold mb-1.5">
                                {t("ui.components.projects.manage.presenter_studio_section.choice_buttons_comma_separated", "Choice Buttons (comma-separated)")}</label>
                            <input
                                type="text"
                                value={choicesText}
                                onChange={(e) => {
                                    setChoicesText(e.target.value);
                                    form.setData('presenter_config', {
                                        ...form.data.presenter_config,
                                        choices: e.target.value
                                            .split(',')
                                            .map((s) => s.trim())
                                            .filter(Boolean),
                                    });
                                }}
                                className={inputClass}
                            />
                        </div>
                    ) : (
                        <div className="sm:col-span-2 space-y-3 pt-2 border-t border-slate-200">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-bold">{t("ui.components.projects.manage.presenter_studio_section.adapt_template_fields", "Adapt Template Fields")}</h3>
                                    <p className="text-xs text-slate-500">
                                        {t("ui.components.projects.manage.presenter_studio_section.rename_change_type_remove_or_add_custom_fi", "Rename, change type, remove, or add custom fields for this project.")}</p>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!rawMode) {
                                                setRawJson(JSON.stringify(schema, null, 2));
                                                setRawError(null);
                                            }
                                            setRawMode((v) => !v);
                                        }}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                                    >
                                        {rawMode ? t("ui.components.projects.manage.presenter_studio_section.visual_editor", "Visual Editor") : t("ui.pages.docs.edit_raw_json", "Edit Raw JSON")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const tpl =
                                                form.data.presenter_config.template || 'text_transcription';
                                            const custom = availableTemplates.find((item) => item.slug === tpl && item.is_custom);
                                            const preset = TEMPLATE_PRESETS[tpl] ?? (custom?.schema ? { fields: custom.schema } : undefined);
                                            if (preset) {
                                                const next = preset.fields.map((f) => ({ ...f }));
                                                form.setData('presenter_config', {
                                                    ...form.data.presenter_config,
                                                    schema: next,
                                                });
                                                if (rawMode) {
                                                    setRawJson(JSON.stringify(next, null, 2));
                                                    setRawError(null);
                                                }
                                            }
                                        }}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                                    >
                                        {t("ui.components.projects.manage.presenter_studio_section.reset_to_preset", "Reset to Preset")}</button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            let number = schema.length + 1;
                                            while (schema.some((field) => field.key === `field_${number}`)) number++;
                                            const nextField: PresenterField = {
                                                key: `field_${number}`,
                                                label: `Custom Field ${number}`,
                                                type: 'text',
                                                width: 'full',
                                            };
                                            form.setData('presenter_config', {
                                                ...form.data.presenter_config,
                                                schema: [...schema, nextField],
                                            });
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] text-xs font-semibold shadow-xs cursor-pointer"
                                    >
                                        {t("ui.components.projects.manage.presenter_studio_section.add_field", "+ Add Field")}</button>
                                </div>
                            </div>

                            {rawMode ? (
                                <div className="space-y-2">
                                    <textarea
                                        rows={14}
                                        value={rawJson}
                                        onChange={(e) => {
                                            const text = e.target.value;
                                            setRawJson(text);
                                            try {
                                                const parsed = JSON.parse(text);
                                                if (!Array.isArray(parsed)) {
                                                    setRawError('Schema must be a JSON array of field objects.');
                                                    return;
                                                }
                                                setRawError(null);
                                                form.setData('presenter_config', {
                                                    ...form.data.presenter_config,
                                                    schema: parsed,
                                                });
                                            } catch (err) {
                                                setRawError(
                                                    err instanceof Error ? err.message : 'Invalid JSON'
                                                );
                                            }
                                        }}
                                        className="w-full p-4 rounded-xl border border-slate-200 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/40"
                                    />
                                    {rawError && (
                                        <p className="text-xs font-medium text-red-600">{rawError}</p>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {schema.length > 0 && (
                                        <div
                                            aria-hidden="true"
                                            className="grid grid-cols-12 gap-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 bg-white sticky top-0 z-10"
                                        >
                                            <div className="col-span-4 pl-5">
                                                {t('studio.legend.field_name', 'Field name')}
                                            </div>
                                            <div className="col-span-3">
                                                {t('studio.legend.input_type', 'Input type')}
                                            </div>
                                            <div className="col-span-2">
                                                {t('studio.legend.display_width', 'Display width')}
                                            </div>
                                            <div className="col-span-2">
                                                {t('studio.legend.step', 'Step')}
                                            </div>
                                            <div className="col-span-1 text-right">
                                                <span className="sr-only">
                                                    {t('studio.legend.actions', 'Actions')}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                    {schema.map((field, idx) => {
    const { t } = useTranslation();
                                        const updateField = (patch: Partial<PresenterField>) => {
                                            const updated = [...schema];
                                            updated[idx] = { ...field, ...patch };
                                            form.setData('presenter_config', {
                                                ...form.data.presenter_config,
                                                schema: updated,
                                            });
                                        };
                                        const hasExtraConfig = EXTRA_CONFIG_TYPES.has(field.type);
                                        const isExpanded = Boolean(expandedFields[idx]);

                                        return (
                                            <div
                                                key={`${field.key}-${idx}`}
                                                draggable
                                                onDragStart={(e) => {
                                                    setDragIndex(idx);
                                                    e.dataTransfer.effectAllowed = 'move';
                                                }}
                                                onDragOver={(e) => {
                                                    e.preventDefault();
                                                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                                                }}
                                                onDrop={(e) => {
                                                    e.preventDefault();
                                                    if (dragIndex === null || dragIndex === idx) return;
                                                    const next = [...schema];
                                                    const [moved] = next.splice(dragIndex, 1);
                                                    next.splice(idx, 0, moved);
                                                    form.setData('presenter_config', {
                                                        ...form.data.presenter_config,
                                                        schema: next,
                                                    });
                                                    setExpandedFields({});
                                                    setDragIndex(null);
                                                    setDragOverIndex(null);
                                                }}
                                                onDragEnd={() => {
                                                    setDragIndex(null);
                                                    setDragOverIndex(null);
                                                }}
                                                className={`p-3 bg-slate-50 border space-y-2.5 transition ${
                                                    dragIndex === idx
                                                        ? 'opacity-50 border-[#2c1f6d] border-dashed'
                                                        : dragOverIndex === idx
                                                          ? 'border-t-2 border-t-[#f59e0b] border-slate-300 bg-[#fafbf9]'
                                                          : 'border-slate-200'
                                                }`}
                                            >
                                                <div className="grid grid-cols-12 gap-2 items-center">
                                                    <div className="col-span-4 flex items-center gap-1.5">
                                                        <span
                                                            title={t("ui.components.projects.manage.presenter_studio_section.drag_to_reorder_field", "Drag to reorder field")}
                                                            className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-[#2c1f6d] select-none px-1 text-sm leading-none"
                                                            aria-hidden="true"
                                                        >
                                                            ⋮⋮
                                                        </span>
                                                        <input
                                                            type="text"
                                                            value={field.label}
                                                            onChange={(e) =>
                                                                updateField({ label: e.target.value })
                                                            }
                                                            placeholder={t("ui.components.projects.manage.presenter_studio_section.field_label", "Field label")}
                                                            className="w-full px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                                                        />
                                                    </div>
                                                    <select
                                                        value={field.type}
                                                        onChange={(e) => {
                                                            const nextType = e.target
                                                                .value as PresenterField['type'];
                                                            const patch: Partial<PresenterField> = {
                                                                type: nextType,
                                                            };
                                                            if (
                                                                (nextType === 'select' ||
                                                                    nextType === 'radio' ||
                                                                    nextType === 'multiselect') &&
                                                                (!field.options || field.options.length === 0)
                                                            ) {
                                                                patch.options = ['Option 1', 'Option 2'];
                                                            }
                                                            updateField(patch);
                                                            if (EXTRA_CONFIG_TYPES.has(nextType)) {
                                                                setExpandedFields((prev) => ({
                                                                    ...prev,
                                                                    [idx]: true,
                                                                }));
                                                            }
                                                        }}
                                                        className="col-span-3 px-2 py-1.5 border border-slate-200 bg-white text-xs"
                                                    >
                                                        <option value="text">{t('studio.field_type.text', 'Text')}</option>
                                                        <option value="textarea">{t('studio.field_type.textarea', 'Textarea')}</option>
                                                        <option value="markdown">{t('studio.field_type.markdown', 'Markdown Editor')}</option>
                                                        <option value="select">{t('studio.field_type.select', 'Select Dropdown')}</option>
                                                        <option value="radio">{t('studio.field_type.radio', 'Radio Buttons')}</option>
                                                        <option value="multiselect">{t('studio.field_type.multiselect', 'Multi-Select')}</option>
                                                        <option value="geopoint">{t('studio.field_type.geopoint', 'Geo Map')}</option>
                                                        <option value="geonames">{t('studio.field_type.geonames', 'GeoNames Lookup')}</option>
                                                        <option value="nhle">{t('studio.field_type.nhle', 'Historic England NHLE')}</option>
                                                        <option value="date">{t('studio.field_type.date', 'Date Picker')}</option>
                                                        <option value="daterange">{t('studio.field_type.daterange', 'Date Range (Start / End)')}</option>
                                                        <option value="slider">{t('studio.field_type.slider', 'Numerical Slider')}</option>
                                                        <option value="rating">{t('studio.field_type.rating', 'Rating / Confidence Scale')}</option>
                                                        <option value="tags">{t('studio.field_type.tags', 'Tag Chips')}</option>
                                                        <option value="measurement">{t('studio.field_type.measurement', 'Measurement + Unit')}</option>
                                                        <option value="color">{t('studio.field_type.color', 'Color Swatches')}</option>
                                                    </select>
                                                    <select
                                                        value={field.width ?? 'full'}
                                                        onChange={(e) =>
                                                            updateField({
                                                                width: e.target.value as 'half' | 'full',
                                                            })
                                                        }
                                                        className="col-span-2 px-2 py-1.5 border border-slate-200 bg-white text-xs"
                                                    >
                                                        <option value="full">{t("ui.components.projects.manage.presenter_studio_section.full", "Full")}</option>
                                                        <option value="half">{t("ui.components.projects.manage.presenter_studio_section.half", "Half")}</option>
                                                    </select>
                                                    <input
                                                        type="text"
                                                        value={field.step ?? ''}
                                                        onChange={(e) =>
                                                            updateField({
                                                                step: e.target.value || undefined,
                                                            })
                                                        }
                                                        placeholder={t("ui.components.projects.manage.presenter_studio_section.step_optional", "Step (optional)")}
                                                        className="col-span-2 px-2 py-1.5 border border-slate-200 bg-white text-xs"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            form.setData('presenter_config', {
                                                                ...form.data.presenter_config,
                                                                schema: schema.filter((_, i) => i !== idx),
                                                            })
                                                        }
                                                        className="col-span-1 min-w-7 min-h-7 inline-flex items-center justify-center px-1.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                                                        aria-label={t("ui.components.projects.manage.presenter_studio_section.remove_field", "Remove field")}
                                                    >
                                                        <span aria-hidden="true">×</span>
                                                    </button>
                                                </div>

                                                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(field.required)}
                                                            onChange={(e) =>
                                                                updateField({ required: e.target.checked })
                                                            }
                                                        />
                                                        <span>{t("ui.components.projects.manage.presenter_studio_section.required_field", "Required field")}</span>
                                                    </label>

                                                    {hasExtraConfig && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExpandedFields((prev) => ({
                                                                    ...prev,
                                                                    [idx]: !prev[idx],
                                                                }))
                                                            }
                                                            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2c1f6d] hover:underline cursor-pointer"
                                                        >
                                                            <span>{getExtraConfigSummary(field)}</span>
                                                            <span>{isExpanded ? '▴' : '▾'}</span>
                                                        </button>
                                                    )}
                                                </div>

                                                {isExpanded && (
                                                    <FieldConfigPanel field={field} updateField={updateField} />
                                                )}

                                                <FieldTranslationsSection field={field} updateField={updateField} />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            ) : (
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                            {t("ui.components.projects.manage.presenter_studio_section.globals", "Globals:")}<code className="px-1.5 py-0.5 rounded bg-slate-100">window.CITSCI_TASK</code>,{' '}
                            <code className="px-1.5 py-0.5 rounded bg-slate-100">window.citsciSave(answer)</code>,{' '}
                            <code className="px-1.5 py-0.5 rounded bg-slate-100">window.citsciSkip()</code>
                        </span>
                        <button
                            type="button"
                            onClick={() =>
                                form.setData('presenter_config', {
                                    ...form.data.presenter_config,
                                    html: STARTER_HTML,
                                })
                            }
                            className="font-semibold text-[var(--theme-accent)] hover:underline cursor-pointer"
                        >
                            {t("ui.components.projects.manage.presenter_studio_section.reset_to_starter_html", "Reset to starter HTML")}</button>
                    </div>
                    <textarea
                        rows={12}
                        value={form.data.presenter_config.html ?? ''}
                        onChange={(e) =>
                            form.setData('presenter_config', {
                                ...form.data.presenter_config,
                                html: e.target.value,
                            })
                        }
                        className="w-full p-4 rounded-xl border border-slate-200 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/40"
                    />
                </div>
            )}

            {form.data.presenter_type === 'react' && form.data.presenter_config.template !== 'image_classification' && (
                <div className="p-4 border border-slate-200 bg-slate-50 space-y-3">
                    <div>
                        <h3 className="text-sm font-bold">{t("ui.components.projects.manage.presenter_studio_section.save_as_a_reusable_adaptive_template", "Save as a reusable adaptive template")}</h3>
                        <p className="text-xs text-slate-500">{t("ui.components.projects.manage.presenter_studio_section.save_the_current_fields_and_question_for_p", "Save the current fields and question for projects you manage. Its category is used for Open Badges.")}</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                        <label className="text-sm">
                            {t("ui.components.projects.manage.presenter_studio_section.template_name", "Template name")}<input className={inputClass} value={templateForm.data.name} onChange={(e) => templateForm.setData('name', e.target.value)} />
                        </label>
                        <label className="text-sm">
                            {t("ui.components.projects.manage.presenter_studio_section.badge_category", "Badge category")}<select className={inputClass} value={templateForm.data.category} onChange={(e) => templateForm.setData('category', e.target.value)}>
                                {templateCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                            </select>
                        </label>
                    </div>
                    {Object.entries(templateForm.errors).map(([key, message]) => (
                        <p key={key} className="text-xs text-red-700">{key}: {message}</p>
                    ))}
                    <button
                        type="button"
                        disabled={templateForm.processing || !templateForm.data.name.trim() || Boolean(rawError)}
                        onClick={() => {
                            templateForm.transform((data) => ({
                                ...data,
                                schema,
                                question: form.data.presenter_config.question ?? '',
                            }));
                            templateForm.post(`/projects/${project.short_name}/presenter-templates`, {
                                preserveScroll: true,
                                onSuccess: () => templateForm.reset('name'),
                            });
                        }}
                        className={primaryBtnClass}
                    >
                        {templateForm.processing ? t("admin.common.saving", "Saving…") : t("ui.components.projects.manage.presenter_studio_section.save_new_template", "Save new template")}
                    </button>
                </div>
            )}

            {Object.keys(form.errors).length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 space-y-1">
                    {Object.entries(form.errors).map(([k, msg]) => (
                        <p key={k}>
                            <strong>{k}:</strong> {msg}
                        </p>
                    ))}
                </div>
            )}

                </>
            )}

            <div className="pt-2">
                <button
                    type="button"
                    onClick={savePresenter}
                    disabled={form.processing}
                    className={primaryBtnClass}
                >
                    {form.processing ? t("admin.common.saving", "Saving…") : t("ui.pages.docs.save_presenter", "Save Presenter")}
                </button>
            </div>

            <OpenHeritageFeeds shortName={project.short_name} />
            {previewOpen && form.data.presenter_config.template && (
                <TemplatePreviewModal
                    slug={form.data.presenter_config.template}
                    schema={form.data.presenter_config.schema}
                    question={form.data.presenter_config.question}
                    onClose={() => setPreviewOpen(false)}
                />
            )}
        </section>
    );
}
