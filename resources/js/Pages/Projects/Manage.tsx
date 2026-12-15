import React, { useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import MarkdownEditor from '../../Components/MarkdownEditor';
import UserAvatar from '../../Components/UserAvatar';
import { PresenterConfig, PresenterTemplateName } from '../../Presenters/PresenterRenderer';
import { PresenterField, TEMPLATE_PRESETS } from '../../Presenters/templatePresets';
import type { CustomHelpStep } from '../../Presenters/ProjectHelpTour';

interface ProjectCollaborator {
    id: number;
    name: string;
    email: string;
    avatar_url?: string | null;
}

interface ProjectInvitation {
    id: number;
    email: string;
    created_at: string;
}

interface ManagedProject {
    id: number;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
    website_url?: string | null;
    attribution?: string | null;
    goal_description?: string | null;
    help_steps?: CustomHelpStep[] | null;
    theme: string;
    visibility?: 'public' | 'unlisted' | 'invite_only' | 'draft';
    presenter_type: 'react' | 'custom_html';
    presenter_config?: PresenterConfig | null;
    published: boolean;
    allow_anonymous_contributors: boolean;
    n_answers_default: number;
    tasks_count: number;
    completed_tasks_count: number;
    task_runs_count: number;
    results_count: number;
    invitations?: ProjectInvitation[];
    collaborators?: ProjectCollaborator[];
}

const STARTER_HTML = `<div style="max-width:600px;margin:0 auto;">
  <h2 id="question">Loading…</h2>
  <img id="photo" style="max-width:100%;border-radius:8px;margin:12px 0;display:none;" />
  <div style="display:flex;gap:8px;margin-top:16px;">
    <button onclick="window.pybossaSave({ choice: 'Yes' })" style="padding:8px 16px;background:#2c1f6d;color:#fff;border:none;border-radius:8px;">Yes</button>
    <button onclick="window.pybossaSave({ choice: 'No' })" style="padding:8px 16px;background:#475569;color:#fff;border:none;border-radius:8px;">No</button>
    <button onclick="window.pybossaSkip()" style="padding:8px 16px;margin-left:auto;">Skip</button>
  </div>
</div>
<script>
  const info = (window.PYBOSSA_TASK && window.PYBOSSA_TASK.info) || {};
  document.getElementById('question').textContent = info.question || 'Classify this task';
  if (info.image_url) {
    const img = document.getElementById('photo');
    img.src = info.image_url;
    img.style.display = 'block';
  }
</script>`;

const inputClass =
    'w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2c1f6d]/20 focus:border-[#2c1f6d] transition';

const primaryBtnClass =
    'inline-flex items-center justify-center px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] hover:border-[#192036] disabled:opacity-50 cursor-pointer transition';

const secondaryBtnClass =
    'inline-flex items-center justify-center px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] hover:bg-[#fafbf9] cursor-pointer transition';

export default function ManageProject({ project }: { project: ManagedProject }) {
    const [section, setSection] = useState<'presenter' | 'import' | 'export' | 'settings'>('presenter');
    const [rawMode, setRawMode] = useState(false);
    const [rawJson, setRawJson] = useState('');
    const [rawError, setRawError] = useState<string | null>(null);
    const [importTab, setImportTab] = useState<
        'museum' | 'iiif' | 'change_discovery' | 'linked_art' | 'csv' | 'json' | 'google' | 'url_list' | 'api'
    >('museum');

    const initialConfig = project.presenter_config ?? {};
    const [choicesText, setChoicesText] = useState(
        (initialConfig.choices ?? ['Yes', 'No', 'Not sure']).join(', ')
    );
    const [fieldsText, setFieldsText] = useState(
        (initialConfig.fields ?? ['transcription']).join(', ')
    );

    const settingsForm = useForm({
        name: project.name,
        description: project.description ?? '',
        logo_url: project.logo_url ?? '',
        website_url: project.website_url ?? '',
        attribution: project.attribution ?? '',
        goal_description: project.goal_description ?? '',
        help_steps: (project.help_steps ?? []) as CustomHelpStep[],
        theme: project.theme || 'default',
        visibility: project.visibility ?? (project.published ? 'public' : 'draft'),
        presenter_type: project.presenter_type || 'react',
        presenter_config: {
            template: initialConfig.template ?? 'image_classification',
            question: initialConfig.question ?? '',
            choices: initialConfig.choices ?? ['Yes', 'No', 'Not sure'],
            fields: initialConfig.fields ?? ['transcription'],
            schema:
                initialConfig.schema ??
                TEMPLATE_PRESETS[initialConfig.template ?? 'bronze_age_index']?.fields ??
                [],
            html: initialConfig.html ?? STARTER_HTML,
        } as PresenterConfig,
        n_answers_default: project.n_answers_default,
        allow_anonymous_contributors: project.allow_anonymous_contributors,
        published: project.published,
    });
    const collaboratorForm = useForm({ email: '' });

    const csvForm = useForm<{ file: File | null; n_answers: string }>({ file: null, n_answers: '' });
    const jsonForm = useForm<{ file: File | null; n_answers: string }>({ file: null, n_answers: '' });
    const googleForm = useForm({
        source_type: 'sheet' as 'sheet' | 'doc',
        document_id: '',
        gid: '',
        access_token: '',
        n_answers: '',
    });
    const iiifForm = useForm({ manifest_url: '', question: '' });
    const linkedArtForm = useForm<{ url: string; files: File[]; question: string }>({
        url: '',
        files: [],
        question: '',
    });
    const inviteForm = useForm({ email: '' });
    const urlListForm = useForm({ urls: '', question: '' });
    const apiForm = useForm({ url: '', items_path: '', auth_header: '', question: '' });
    const museumForm = useForm({
        provider: 'vna' as 'vna' | 'aic' | 'cleveland' | 'rijksmuseum' | 'smithsonian' | 'europeana',
        query: '',
        limit: 25,
        api_key: '',
        question: '',
    });
    const discoveryForm = useForm({
        stream_url: '',
        max_manifests: 10,
        question: '',
    });

    const saveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.patch(`/projects/${project.short_name}`);
    };

    const completionPct =
        project.tasks_count > 0
            ? Math.round((project.completed_tasks_count / project.tasks_count) * 100)
            : 0;

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-8">
                {/* Project Header Banner */}
                <div className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <Link href="/dashboard" className="hover:underline font-medium">
                                Workspace
                            </Link>
                            <span>/</span>
                            <span className="font-mono">{project.short_name}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                                {project.name}
                            </h1>
                            <span
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                                    project.published
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                            >
                                <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                        project.published ? 'bg-emerald-500' : 'bg-amber-500'
                                    }`}
                                />
                                {project.published ? 'Published' : 'Draft'}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <Link
                            href={`/projects/${project.short_name}/dashboard`}
                            className={secondaryBtnClass}
                        >
                            Project Analytics
                        </Link>
                        <Link href={`/projects/${project.short_name}/contribute`} className={primaryBtnClass}>
                            Open Presenter →
                        </Link>
                    </div>
                </div>

                {/* KPI Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                        { label: 'Total Tasks', value: project.tasks_count, sub: 'Imported items' },
                        { label: 'Completed', value: project.completed_tasks_count, sub: `${completionPct}% complete` },
                        { label: 'Task Runs', value: project.task_runs_count, sub: 'Volunteer answers' },
                        { label: 'Results', value: project.results_count, sub: 'Ready to export' },
                    ].map((stat) => (
                        <div
                            key={stat.label}
                            className="p-5 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs"
                        >
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {stat.label}
                            </p>
                            <p className="text-3xl font-bold mt-2 tracking-tight">{stat.value}</p>
                            <p className="text-xs text-slate-500 mt-1">{stat.sub}</p>
                        </div>
                    ))}
                </div>

                {/* Main Section Tabs (Editorial Underline Style) */}
                <div className="flex flex-wrap gap-6 border-b border-slate-200">
                    {(
                        [
                            ['presenter', 'Presenter Studio'],
                            ['import', 'Import Tasks'],
                            ['export', 'Export Data'],
                            ['settings', 'Project Settings'],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setSection(key)}
                            className={`pb-3 text-xs uppercase tracking-wider font-semibold border-b-2 -mb-px cursor-pointer transition ${
                                section === key
                                    ? 'border-[#2c1f6d] text-[#192036]'
                                    : 'border-transparent text-slate-500 hover:text-[#192036] hover:border-slate-300'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* SECTION 1: PRESENTER STUDIO */}
                {section === 'presenter' && (
                    <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--theme-border)] pb-5">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight">Presenter Studio</h2>
                                <p className="text-sm text-slate-500 mt-0.5">
                                    Configure how volunteers see and answer each task in the browser.
                                </p>
                            </div>
                            <div className="flex gap-2 p-1 rounded-xl bg-slate-100 text-xs font-semibold">
                                <button
                                    type="button"
                                    onClick={() => settingsForm.setData('presenter_type', 'react')}
                                    className={`px-3.5 py-2 rounded-lg cursor-pointer transition ${
                                        settingsForm.data.presenter_type === 'react'
                                            ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    React Template
                                </button>
                                <button
                                    type="button"
                                    onClick={() => settingsForm.setData('presenter_type', 'custom_html')}
                                    className={`px-3.5 py-2 rounded-lg cursor-pointer transition ${
                                        settingsForm.data.presenter_type === 'custom_html'
                                            ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Custom HTML / JS
                                </button>
                            </div>
                        </div>

                        {settingsForm.data.presenter_type === 'react' ? (
                            <div className="grid sm:grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">Template</label>
                                    <select
                                        value={settingsForm.data.presenter_config.template}
                                        onChange={(e) => {
                                            const nextTemplate = e.target.value as PresenterTemplateName;
                                            const preset = TEMPLATE_PRESETS[nextTemplate];
                                            settingsForm.setData('presenter_config', {
                                                ...settingsForm.data.presenter_config,
                                                template: nextTemplate,
                                                question: preset?.question ?? settingsForm.data.presenter_config.question,
                                                schema: preset ? preset.fields.map((f) => ({ ...f })) : [],
                                            });
                                        }}
                                        className={inputClass}
                                    >
                                        <option value="image_classification">Image Classification</option>
                                        <option value="iiif_annotator">2D IIIF Region Annotator (W3C)</option>
                                        <option value="heritage_3d">3D GLB / Gaussian Splat Viewer</option>
                                        <option value="text_transcription">Text / Image Transcription</option>
                                        <option value="bronze_age_index">MicroPasts: Bronze Age Index</option>
                                        <option value="middle_east_postcards">MicroPasts: Middle East Postcards</option>
                                        <option value="horsfield">MicroPasts: Horsfield Archive</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Default Question / Prompt
                                    </label>
                                    <input
                                        type="text"
                                        value={settingsForm.data.presenter_config.question ?? ''}
                                        onChange={(e) =>
                                            settingsForm.setData('presenter_config', {
                                                ...settingsForm.data.presenter_config,
                                                question: e.target.value,
                                            })
                                        }
                                        placeholder="e.g. What object is shown in this photograph?"
                                        className={inputClass}
                                    />
                                </div>

                                {settingsForm.data.presenter_config.template === 'image_classification' && (
                                    <div className="sm:col-span-2">
                                        <label className="block text-sm font-semibold mb-1.5">
                                            Choice Buttons (comma-separated)
                                        </label>
                                        <input
                                            type="text"
                                            value={choicesText}
                                            onChange={(e) => {
                                                setChoicesText(e.target.value);
                                                settingsForm.setData('presenter_config', {
                                                    ...settingsForm.data.presenter_config,
                                                    choices: e.target.value
                                                        .split(',')
                                                        .map((s) => s.trim())
                                                        .filter(Boolean),
                                                });
                                            }}
                                            className={inputClass}
                                        />
                                    </div>
                                )}
                                {settingsForm.data.presenter_config.template !== 'image_classification' && (
                                    <div className="sm:col-span-2 space-y-3 pt-2 border-t border-slate-200">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <h3 className="text-sm font-bold">Adapt Template Fields</h3>
                                                <p className="text-xs text-slate-500">
                                                    Rename, change type, remove, or add custom fields for this project.
                                                </p>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (!rawMode) {
                                                            setRawJson(
                                                                JSON.stringify(
                                                                    settingsForm.data.presenter_config.schema ?? [],
                                                                    null,
                                                                    2
                                                                )
                                                            );
                                                            setRawError(null);
                                                        }
                                                        setRawMode((v) => !v);
                                                    }}
                                                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                                                >
                                                    {rawMode ? 'Visual Editor' : 'Edit Raw JSON'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const tpl = settingsForm.data.presenter_config.template || 'text_transcription';
                                                        const preset = TEMPLATE_PRESETS[tpl];
                                                        if (preset) {
                                                            const next = preset.fields.map((f) => ({ ...f }));
                                                            settingsForm.setData('presenter_config', {
                                                                ...settingsForm.data.presenter_config,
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
                                                    Reset to Preset
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const current = settingsForm.data.presenter_config.schema ?? [];
                                                        const nextField: PresenterField = {
                                                            key: `field_${current.length + 1}`,
                                                            label: `Custom Field ${current.length + 1}`,
                                                            type: 'text',
                                                            width: 'full',
                                                        };
                                                        settingsForm.setData('presenter_config', {
                                                            ...settingsForm.data.presenter_config,
                                                            schema: [...current, nextField],
                                                        });
                                                    }}
                                                    className="px-3 py-1.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] text-xs font-semibold shadow-xs cursor-pointer"
                                                >
                                                    + Add Field
                                                </button>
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
                                                            settingsForm.setData('presenter_config', {
                                                                ...settingsForm.data.presenter_config,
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
                                        <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                                            {(settingsForm.data.presenter_config.schema ?? []).map(
                                                (field, idx) => {
                                                    const updateField = (patch: Partial<PresenterField>) => {
                                                        const updated = [
                                                            ...(settingsForm.data.presenter_config.schema ?? []),
                                                        ];
                                                        updated[idx] = { ...field, ...patch };
                                                        settingsForm.setData('presenter_config', {
                                                            ...settingsForm.data.presenter_config,
                                                            schema: updated,
                                                        });
                                                    };
                                                    const needsOptions =
                                                        field.type === 'select' ||
                                                        field.type === 'radio' ||
                                                        field.type === 'multiselect';

                                                    return (
                                                        <div
                                                            key={`${field.key}-${idx}`}
                                                            className="p-3 bg-slate-50 border border-slate-200 space-y-2.5"
                                                        >
                                                            <div className="grid grid-cols-12 gap-2 items-center">
                                                                <input
                                                                    type="text"
                                                                    value={field.label}
                                                                    onChange={(e) => updateField({ label: e.target.value })}
                                                                    placeholder="Field label"
                                                                    className="col-span-4 px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                                                                />
                                                                <select
                                                                    value={field.type}
                                                                    onChange={(e) => {
                                                                        const nextType = e.target.value as PresenterField['type'];
                                                                        const patch: Partial<PresenterField> = { type: nextType };
                                                                        if (
                                                                            (nextType === 'select' ||
                                                                                nextType === 'radio' ||
                                                                                nextType === 'multiselect') &&
                                                                            (!field.options || field.options.length === 0)
                                                                        ) {
                                                                            patch.options = ['Option 1', 'Option 2'];
                                                                        }
                                                                        updateField(patch);
                                                                    }}
                                                                    className="col-span-3 px-2 py-1.5 border border-slate-200 bg-white text-xs"
                                                                >
                                                                    <option value="text">Text</option>
                                                                    <option value="textarea">Textarea</option>
                                                                    <option value="select">Select Dropdown</option>
                                                                    <option value="radio">Radio Buttons</option>
                                                                    <option value="multiselect">Multi-Select</option>
                                                                    <option value="geopoint">Geo Map</option>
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
                                                                    <option value="full">Full</option>
                                                                    <option value="half">Half</option>
                                                                </select>
                                                                <input
                                                                    type="text"
                                                                    value={field.step ?? ''}
                                                                    onChange={(e) =>
                                                                        updateField({
                                                                            step: e.target.value || undefined,
                                                                        })
                                                                    }
                                                                    placeholder="Step (optional)"
                                                                    className="col-span-2 px-2 py-1.5 border border-slate-200 bg-white text-xs"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        const updated = (
                                                                            settingsForm.data.presenter_config.schema ?? []
                                                                        ).filter((_, i) => i !== idx);
                                                                        settingsForm.setData('presenter_config', {
                                                                            ...settingsForm.data.presenter_config,
                                                                            schema: updated,
                                                                        });
                                                                    }}
                                                                    className="col-span-1 px-1.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                                                                    title="Remove field"
                                                                >
                                                                    ×
                                                                </button>
                                                            </div>

                                                            {needsOptions && (
                                                                <div className="pt-2 border-t border-slate-200/80 space-y-2">
                                                                    <div className="flex flex-wrap gap-1.5">
                                                                        {(field.options ?? []).map((opt, optIdx) => (
                                                                            <span
                                                                                key={`${opt}-${optIdx}`}
                                                                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-300 text-xs font-medium text-slate-800"
                                                                            >
                                                                                <span>{opt}</span>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        updateField({
                                                                                            options: (field.options ?? []).filter(
                                                                                                (_, i) => i !== optIdx
                                                                                            ),
                                                                                        })
                                                                                    }
                                                                                    className="text-slate-400 hover:text-red-600 font-bold cursor-pointer"
                                                                                    aria-label={`Remove ${opt}`}
                                                                                >
                                                                                    ×
                                                                                </button>
                                                                            </span>
                                                                        ))}
                                                                    </div>
                                                                    <div className="flex gap-2">
                                                                        <input
                                                                            type="text"
                                                                            placeholder="Add option(s) — press Enter (comma-separated supported)"
                                                                            onKeyDown={(e) => {
                                                                                if (e.key !== 'Enter') return;
                                                                                e.preventDefault();
                                                                                const raw = e.currentTarget.value.trim();
                                                                                if (!raw) return;
                                                                                const additions = raw
                                                                                    .split(',')
                                                                                    .map((s) => s.trim())
                                                                                    .filter(Boolean);
                                                                                if (additions.length === 0) return;
                                                                                updateField({
                                                                                    options: [
                                                                                        ...(field.options ?? []),
                                                                                        ...additions,
                                                                                    ],
                                                                                });
                                                                                e.currentTarget.value = '';
                                                                            }}
                                                                            className="flex-1 px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            )}
                                                            {field.type === 'geopoint' && (
                                                                <div className="pt-2 border-t border-slate-200/80 space-y-2">
                                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#2c1f6d]">
                                                                            Geo Map Settings
                                                                        </span>
                                                                        <select
                                                                            value=""
                                                                            onChange={(e) => {
                                                                                const presets: Record<string, { center: [number, number]; zoom: number }> = {
                                                                                    uk: { center: [54.0, -2.5], zoom: 6 },
                                                                                    london: { center: [51.5074, -0.1278], zoom: 10 },
                                                                                    jordan: { center: [30.3285, 35.4444], zoom: 7 },
                                                                                    mediterranean: { center: [37.9838, 23.7275], zoom: 5 },
                                                                                    europe: { center: [48.8566, 10.0], zoom: 4 },
                                                                                    world: { center: [20.0, 0.0], zoom: 2 },
                                                                                };
                                                                                const p = presets[e.target.value];
                                                                                if (!p) return;
                                                                                updateField({
                                                                                    mapConfig: {
                                                                                        ...field.mapConfig,
                                                                                        center: p.center,
                                                                                        zoom: p.zoom,
                                                                                    },
                                                                                });
                                                                            }}
                                                                            className="px-2 py-1 border border-slate-200 bg-white text-[11px]"
                                                                        >
                                                                            <option value="">Jump to region preset…</option>
                                                                            <option value="uk">United Kingdom (54.0, -2.5)</option>
                                                                            <option value="london">London (51.51, -0.13)</option>
                                                                            <option value="jordan">Jordan / Petra (30.33, 35.44)</option>
                                                                            <option value="mediterranean">Mediterranean (37.98, 23.73)</option>
                                                                            <option value="europe">Europe (48.86, 10.0)</option>
                                                                            <option value="world">World View (20.0, 0.0)</option>
                                                                        </select>
                                                                    </div>

                                                                    <div className="grid grid-cols-3 gap-2">
                                                                        <div>
                                                                            <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                                                                                Center Lat
                                                                            </label>
                                                                            <input
                                                                                type="number"
                                                                                step="0.0001"
                                                                                value={field.mapConfig?.center?.[0] ?? 51.5074}
                                                                                onChange={(e) =>
                                                                                    updateField({
                                                                                        mapConfig: {
                                                                                            ...field.mapConfig,
                                                                                            center: [
                                                                                                parseFloat(e.target.value) || 0,
                                                                                                field.mapConfig?.center?.[1] ?? 0,
                                                                                            ],
                                                                                        },
                                                                                    })
                                                                                }
                                                                                className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                                                                            />
                                                                        </div>
                                                                        <div>
                                                                            <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                                                                                Center Lng
                                                                            </label>
                                                                            <input
                                                                                type="number"
                                                                                step="0.0001"
                                                                                value={field.mapConfig?.center?.[1] ?? -0.1278}
                                                                                onChange={(e) =>
                                                                                    updateField({
                                                                                        mapConfig: {
                                                                                            ...field.mapConfig,
                                                                                            center: [
                                                                                                field.mapConfig?.center?.[0] ?? 0,
                                                                                                parseFloat(e.target.value) || 0,
                                                                                            ],
                                                                                        },
                                                                                    })
                                                                                }
                                                                                className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                                                                            />
                                                                        </div>
                                                                        <div>
                                                                            <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                                                                                Zoom (1–18)
                                                                            </label>
                                                                            <input
                                                                                type="number"
                                                                                min={1}
                                                                                max={18}
                                                                                value={field.mapConfig?.zoom ?? 6}
                                                                                onChange={(e) =>
                                                                                    updateField({
                                                                                        mapConfig: {
                                                                                            ...field.mapConfig,
                                                                                            zoom: Math.min(18, Math.max(1, parseInt(e.target.value, 10) || 6)),
                                                                                        },
                                                                                    })
                                                                                }
                                                                                className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                                                                            />
                                                                        </div>
                                                                    </div>

                                                                    <div className="grid sm:grid-cols-12 gap-2 items-end">
                                                                        <div className="sm:col-span-8">
                                                                            <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                                                                                Basemap Tile URL
                                                                            </label>
                                                                            <input
                                                                                type="text"
                                                                                value={
                                                                                    field.mapConfig?.tileUrl ??
                                                                                    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                                                                                }
                                                                                onChange={(e) =>
                                                                                    updateField({
                                                                                        mapConfig: {
                                                                                            ...field.mapConfig,
                                                                                            tileUrl: e.target.value,
                                                                                        },
                                                                                    })
                                                                                }
                                                                                className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                                                                            />
                                                                        </div>
                                                                        <div className="sm:col-span-4 flex items-center gap-2 pb-1">
                                                                            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={field.mapConfig?.enableSearch ?? true}
                                                                                    onChange={(e) =>
                                                                                        updateField({
                                                                                            mapConfig: {
                                                                                                ...field.mapConfig,
                                                                                                enableSearch: e.target.checked,
                                                                                            },
                                                                                        })
                                                                                    }
                                                                                />
                                                                                Place search
                                                                            </label>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                }
                                            )}
                                        </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                                    <span>
                                        Globals: <code className="px-1.5 py-0.5 rounded bg-slate-100">window.PYBOSSA_TASK</code>,{' '}
                                        <code className="px-1.5 py-0.5 rounded bg-slate-100">window.pybossaSave(answer)</code>,{' '}
                                        <code className="px-1.5 py-0.5 rounded bg-slate-100">window.pybossaSkip()</code>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            settingsForm.setData('presenter_config', {
                                                ...settingsForm.data.presenter_config,
                                                html: STARTER_HTML,
                                            })
                                        }
                                        className="font-semibold text-[var(--theme-accent)] hover:underline cursor-pointer"
                                    >
                                        Reset to starter HTML
                                    </button>
                                </div>
                                <textarea
                                    rows={12}
                                    value={settingsForm.data.presenter_config.html ?? ''}
                                    onChange={(e) =>
                                        settingsForm.setData('presenter_config', {
                                            ...settingsForm.data.presenter_config,
                                            html: e.target.value,
                                        })
                                    }
                                    className="w-full p-4 rounded-xl border border-slate-200 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/40"
                                />
                            </div>
                        )}

                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={saveSettings}
                                disabled={settingsForm.processing}
                                className={primaryBtnClass}
                            >
                                {settingsForm.processing ? 'Saving…' : 'Save Presenter'}
                            </button>
                        </div>

                        {/* Scholarly Feeds & Citable Dataset */}
                        <div className="pt-4 border-t border-slate-200 space-y-3">
                            <h3 className="text-sm font-bold">Open-Heritage Feeds &amp; Citable Dataset</h3>
                            <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
                                <a
                                    href={`/api/v1/projects/${project.short_name}/annotations.jsonld`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                                >
                                    W3C Annotations (JSON-LD) ↗
                                </a>
                                <a
                                    href={`/api/v1/projects/${project.short_name}/consensus-geojson`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                                >
                                    Consensus GeoJSON ↗
                                </a>
                                <a
                                    href={`/api/v1/projects/${project.short_name}/citation.json`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                                >
                                    DataCite / Citation Metadata ↗
                                </a>
                            </div>
                        </div>
                    </section>
                )}

                {/* SECTION 2: IMPORT TASKS */}
                {section === 'import' && (
                    <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-bold tracking-tight">Import Tasks</h2>
                                <p className="text-sm text-slate-500 mt-0.5">
                                    All imports run asynchronously in the background queue.
                                </p>
                            </div>
                            <Link
                                href="/docs"
                                className="px-3.5 py-2 border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 transition"
                            >
                                Field Mapping &amp; Sample Templates →
                            </Link>
                        </div>

                        <div className="flex flex-wrap gap-1.5 bg-[#fafbf9] p-2 border border-slate-200 text-xs">
                            {(
                                [
                                    ['museum', 'Museum APIs'],
                                    ['iiif', 'IIIF Manifest'],
                                    ['change_discovery', 'IIIF Discovery'],
                                    ['linked_art', 'Linked Art'],
                                    ['csv', 'CSV'],
                                    ['json', 'JSON'],
                                    ['google', 'Google Docs / Sheets'],
                                    ['url_list', 'URL List'],
                                    ['api', 'REST API'],
                                ] as const
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => setImportTab(key)}
                                    className={`px-3 py-1.5 font-semibold cursor-pointer transition border ${
                                        importTab === key
                                            ? 'bg-[#192036] text-[#fcbb00] border-[#192036]'
                                            : 'bg-white text-slate-700 border-slate-200 hover:border-[#2c1f6d] hover:text-[#2c1f6d]'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {importTab === 'museum' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    museumForm.post(`/projects/${project.short_name}/import/museum-api`);
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-1.5">Museum Provider</label>
                                        <select
                                            value={museumForm.data.provider}
                                            onChange={(e) =>
                                                museumForm.setData(
                                                    'provider',
                                                    e.target.value as typeof museumForm.data.provider
                                                )
                                            }
                                            className={inputClass}
                                        >
                                            <option value="vna">V&amp;A (No key needed)</option>
                                            <option value="aic">Art Institute of Chicago (No key)</option>
                                            <option value="cleveland">Cleveland Museum of Art (No key)</option>
                                            <option value="rijksmuseum">Rijksmuseum (API key)</option>
                                            <option value="smithsonian">Smithsonian Open Access (API key)</option>
                                            <option value="europeana">Europeana (API key)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-1.5">Max Items</label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={100}
                                            value={museumForm.data.limit}
                                            onChange={(e) => museumForm.setData('limit', Number(e.target.value))}
                                            className={inputClass}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">Search Query</label>
                                    <input
                                        type="text"
                                        value={museumForm.data.query}
                                        onChange={(e) => museumForm.setData('query', e.target.value)}
                                        placeholder="e.g. Bronze Age axe, Roman coin, Petra"
                                        className={inputClass}
                                        required
                                    />
                                </div>
                                {['rijksmuseum', 'smithsonian', 'europeana'].includes(museumForm.data.provider) && (
                                    <div>
                                        <label className="block text-sm font-semibold mb-1.5">API Key</label>
                                        <input
                                            type="password"
                                            value={museumForm.data.api_key}
                                            onChange={(e) => museumForm.setData('api_key', e.target.value)}
                                            placeholder="Optional if set in server .env"
                                            className={inputClass}
                                        />
                                    </div>
                                )}
                                <button type="submit" disabled={museumForm.processing} className={primaryBtnClass}>
                                    {museumForm.processing ? 'Queuing…' : 'Queue Museum API Sync'}
                                </button>
                            </form>
                        )}

                        {importTab === 'change_discovery' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    discoveryForm.post(
                                        `/projects/${project.short_name}/import/change-discovery`
                                    );
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        IIIF Change Discovery Stream URL
                                    </label>
                                    <input
                                        type="url"
                                        value={discoveryForm.data.stream_url}
                                        onChange={(e) =>
                                            discoveryForm.setData('stream_url', e.target.value)
                                        }
                                        placeholder="https://example.org/activity/all"
                                        className={inputClass}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Max Manifests to Harvest
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={50}
                                        value={discoveryForm.data.max_manifests}
                                        onChange={(e) =>
                                            discoveryForm.setData('max_manifests', Number(e.target.value))
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={discoveryForm.processing}
                                    className={primaryBtnClass}
                                >
                                    {discoveryForm.processing ? 'Queuing…' : 'Queue Discovery Sync'}
                                </button>
                            </form>
                        )}

                        {importTab === 'csv' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    csvForm.post(`/projects/${project.short_name}/import/csv`, {
                                        forceFormData: true,
                                    });
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <label className="block p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[var(--theme-accent)]/50 bg-slate-50/70 text-center cursor-pointer transition">
                                    <span className="block text-sm font-semibold mb-1">
                                        {csvForm.data.file ? csvForm.data.file.name : 'Choose a CSV file'}
                                    </span>
                                    <span className="block text-xs text-slate-500">
                                        First row should contain column headers (e.g. question, image_url)
                                    </span>
                                    <input
                                        type="file"
                                        accept=".csv,text/csv"
                                        className="hidden"
                                        onChange={(e) =>
                                            csvForm.setData('file', e.target.files?.[0] ?? null)
                                        }
                                        required
                                    />
                                </label>
                                <button type="submit" disabled={csvForm.processing} className={primaryBtnClass}>
                                    {csvForm.processing ? 'Uploading…' : 'Queue CSV Import'}
                                </button>
                            </form>
                        )}

                        {importTab === 'json' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    jsonForm.post(`/projects/${project.short_name}/import/json`, {
                                        forceFormData: true,
                                    });
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <label className="block p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[var(--theme-accent)]/50 bg-slate-50/70 text-center cursor-pointer transition">
                                    <span className="block text-sm font-semibold mb-1">
                                        {jsonForm.data.file ? jsonForm.data.file.name : 'Choose a JSON file'}
                                    </span>
                                    <span className="block text-xs text-slate-500">
                                        Expects a JSON array of task objects
                                    </span>
                                    <input
                                        type="file"
                                        accept=".json,application/json"
                                        className="hidden"
                                        onChange={(e) =>
                                            jsonForm.setData('file', e.target.files?.[0] ?? null)
                                        }
                                        required
                                    />
                                </label>
                                <button type="submit" disabled={jsonForm.processing} className={primaryBtnClass}>
                                    {jsonForm.processing ? 'Uploading…' : 'Queue JSON Import'}
                                </button>
                            </form>
                        )}

                        {importTab === 'google' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    googleForm.post(`/projects/${project.short_name}/import/google`);
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">Source Type</label>
                                    <select
                                        value={googleForm.data.source_type}
                                        onChange={(e) =>
                                            googleForm.setData('source_type', e.target.value as 'sheet' | 'doc')
                                        }
                                        className={inputClass}
                                    >
                                        <option value="sheet">Google Sheet</option>
                                        <option value="doc">Google Doc</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Google Document / Sheet ID
                                    </label>
                                    <input
                                        type="text"
                                        value={googleForm.data.document_id}
                                        onChange={(e) => googleForm.setData('document_id', e.target.value)}
                                        placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                                        className={inputClass}
                                        required
                                    />
                                </div>
                                {googleForm.data.source_type === 'sheet' && (
                                    <div>
                                        <label className="block text-sm font-semibold mb-1.5">
                                            Sheet Tab GID (optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={googleForm.data.gid}
                                            onChange={(e) => googleForm.setData('gid', e.target.value)}
                                            placeholder="0"
                                            className={inputClass}
                                        />
                                    </div>
                                )}
                                <button type="submit" disabled={googleForm.processing} className={primaryBtnClass}>
                                    {googleForm.processing ? 'Queuing…' : 'Queue Google Import'}
                                </button>
                            </form>
                        )}

                        {importTab === 'iiif' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    iiifForm.post(`/projects/${project.short_name}/import/iiif`);
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        IIIF Manifest URL (v2 or v3)
                                    </label>
                                    <input
                                        type="url"
                                        value={iiifForm.data.manifest_url}
                                        onChange={(e) => iiifForm.setData('manifest_url', e.target.value)}
                                        placeholder="https://iiif.io/api/cookbook/recipe/0001-mvm-image/manifest.json"
                                        className={inputClass}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Default Question (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={iiifForm.data.question}
                                        onChange={(e) => iiifForm.setData('question', e.target.value)}
                                        placeholder="Annotate or classify this canvas"
                                        className={inputClass}
                                    />
                                </div>
                                <button type="submit" disabled={iiifForm.processing} className={primaryBtnClass}>
                                    {iiifForm.processing ? 'Queuing…' : 'Queue IIIF Import'}
                                </button>
                            </form>
                        )}

                        {importTab === 'linked_art' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    linkedArtForm.post(`/projects/${project.short_name}/import/linked-art`, {
                                        forceFormData: true,
                                    });
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Linked Art JSON-LD URL (Set or Object)
                                    </label>
                                    <input
                                        type="url"
                                        value={linkedArtForm.data.url}
                                        onChange={(e) => linkedArtForm.setData('url', e.target.value)}
                                        placeholder="https://linked.art/example/object/0.json"
                                        className={inputClass}
                                    />
                                </div>
                                <label className="block p-6 rounded-xl border-2 border-dashed border-slate-200 hover:border-[var(--theme-accent)]/50 bg-slate-50/70 text-center cursor-pointer transition">
                                    <span className="block text-sm font-semibold mb-1">
                                        {linkedArtForm.data.files.length > 0
                                            ? `${linkedArtForm.data.files.length} Linked Art file(s) selected`
                                            : 'Or batch upload Linked Art JSON-LD files'}
                                    </span>
                                    <span className="block text-xs text-slate-500">
                                        Select one or multiple .json / .jsonld files
                                    </span>
                                    <input
                                        type="file"
                                        multiple
                                        accept=".json,.jsonld,application/json"
                                        className="hidden"
                                        onChange={(e) =>
                                            linkedArtForm.setData('files', Array.from(e.target.files ?? []))
                                        }
                                    />
                                </label>
                                <button
                                    type="submit"
                                    disabled={linkedArtForm.processing}
                                    className={primaryBtnClass}
                                >
                                    {linkedArtForm.processing ? 'Queuing…' : 'Queue Linked Art Import'}
                                </button>
                            </form>
                        )}

                        {importTab === 'url_list' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    urlListForm.post(`/projects/${project.short_name}/import/url-list`);
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Image URLs (one per line)
                                    </label>
                                    <textarea
                                        rows={5}
                                        value={urlListForm.data.urls}
                                        onChange={(e) => urlListForm.setData('urls', e.target.value)}
                                        placeholder={"https://example.org/item-1.jpg\nhttps://example.org/item-2.jpg"}
                                        className={`${inputClass} font-mono text-xs`}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Default Question (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={urlListForm.data.question}
                                        onChange={(e) => urlListForm.setData('question', e.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                                <button type="submit" disabled={urlListForm.processing} className={primaryBtnClass}>
                                    {urlListForm.processing ? 'Queuing…' : 'Queue URL List Import'}
                                </button>
                            </form>
                        )}

                        {importTab === 'api' && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    apiForm.post(`/projects/${project.short_name}/import/api`);
                                }}
                                className="space-y-4 max-w-xl"
                            >
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        JSON API Endpoint URL
                                    </label>
                                    <input
                                        type="url"
                                        value={apiForm.data.url}
                                        onChange={(e) => apiForm.setData('url', e.target.value)}
                                        placeholder="https://api.example.org/v1/objects?limit=100"
                                        className={inputClass}
                                        required
                                    />
                                </div>
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-1.5">
                                            Items Path (dot notation)
                                        </label>
                                        <input
                                            type="text"
                                            value={apiForm.data.items_path}
                                            onChange={(e) => apiForm.setData('items_path', e.target.value)}
                                            placeholder="data.objects"
                                            className={inputClass}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-1.5">
                                            Authorization Header
                                        </label>
                                        <input
                                            type="text"
                                            value={apiForm.data.auth_header}
                                            onChange={(e) => apiForm.setData('auth_header', e.target.value)}
                                            placeholder="Bearer ..."
                                            className={inputClass}
                                        />
                                    </div>
                                </div>
                                <button type="submit" disabled={apiForm.processing} className={primaryBtnClass}>
                                    {apiForm.processing ? 'Queuing…' : 'Queue REST API Import'}
                                </button>
                            </form>
                        )}
                    </section>
                )}

                {/* SECTION 3: EXPORT DATA */}
                {section === 'export' && (
                    <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
                        <div>
                            <h2 className="text-xl font-bold tracking-tight">Export Data</h2>
                            <p className="text-sm text-slate-500 mt-0.5">
                                Download streamed CSV or JSON datasets for offline analysis.
                            </p>
                        </div>

                        <div className="grid sm:grid-cols-3 gap-5">
                            {[
                                {
                                    label: 'Tasks',
                                    desc: 'All imported task definitions and metadata.',
                                    slug: 'tasks',
                                    count: project.tasks_count,
                                },
                                {
                                    label: 'Task Runs',
                                    desc: 'Every individual volunteer submission.',
                                    slug: 'task-runs',
                                    count: project.task_runs_count,
                                },
                                {
                                    label: 'Results',
                                    desc: 'Aggregated outputs for completed tasks.',
                                    slug: 'results',
                                    count: project.results_count,
                                },
                            ].map((item) => (
                                <div
                                    key={item.slug}
                                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-5"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-bold text-base">{item.label}</h3>
                                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                                                {item.count}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                                    </div>
                                    <div className="flex gap-2.5">
                                        <a
                                            href={`/projects/${project.short_name}/export/${item.slug}/csv`}
                                            className="flex-1 text-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 shadow-sm hover:shadow-md transition"
                                        >
                                            Download CSV
                                        </a>
                                        <a
                                            href={`/projects/${project.short_name}/export/${item.slug}/json`}
                                            className="flex-1 text-center px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm hover:shadow-md transition"
                                        >
                                            Download JSON
                                        </a>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Scholarly Feeds & Citable Dataset */}
                        <div className="pt-4 border-t border-slate-200 space-y-3">
                            <h3 className="text-sm font-bold">Open-Heritage Feeds &amp; Citable Dataset</h3>
                            <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
                                <a
                                    href={`/api/v1/projects/${project.short_name}/annotations.jsonld`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                                >
                                    W3C Annotations (JSON-LD) ↗
                                </a>
                                <a
                                    href={`/api/v1/projects/${project.short_name}/consensus-geojson`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                                >
                                    Consensus GeoJSON ↗
                                </a>
                                <a
                                    href={`/api/v1/projects/${project.short_name}/citation.json`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                                >
                                    DataCite / Citation Metadata ↗
                                </a>
                            </div>
                        </div>
                    </section>
                )}

                {/* SECTION 4: PROJECT SETTINGS */}
                {section === 'settings' && (
                    <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
                        <div>
                            <h2 className="text-xl font-bold tracking-tight">Project Settings</h2>
                            <p className="text-sm text-slate-500 mt-0.5">
                                Update project visibility, redundancy, and contributor permissions.
                            </p>
                        </div>

                        <form onSubmit={saveSettings} className="space-y-5 max-w-xl">
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">Project Name</label>
                                <input
                                    type="text"
                                    value={settingsForm.data.name}
                                    onChange={(e) => settingsForm.setData('name', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <MarkdownEditor
                                label="Description (Markdown supported)"
                                rows={3}
                                value={settingsForm.data.description}
                                onChange={(val) => settingsForm.setData('description', val)}
                                placeholder="Summarize this project for volunteers…"
                            />
                            <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Project Logo URL
                                    </label>
                                    <input
                                        type="text"
                                        value={settingsForm.data.logo_url}
                                        onChange={(e) => settingsForm.setData('logo_url', e.target.value)}
                                        placeholder="/themes/micropasts/logos/british-museum-logo-vector.png"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Project Website URL (logo hyperlink)
                                    </label>
                                    <input
                                        type="url"
                                        value={settingsForm.data.website_url}
                                        onChange={(e) => settingsForm.setData('website_url', e.target.value)}
                                        placeholder="https://micropasts.org"
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    Attribution / Partner Credit
                                </label>
                                <input
                                    type="text"
                                    value={settingsForm.data.attribution}
                                    onChange={(e) => settingsForm.setData('attribution', e.target.value)}
                                    placeholder="e.g. British Museum & UCL Institute of Archaeology"
                                    className={inputClass}
                                />
                            </div>
                            <MarkdownEditor
                                label="What We Are Trying to Achieve (Goal & Guided Tour Intro — Markdown)"
                                rows={4}
                                value={settingsForm.data.goal_description}
                                onChange={(val) => settingsForm.setData('goal_description', val)}
                                placeholder="Describe the research objective and how volunteer contributions will be used…"
                            />

                            {/* Per-Project Guided Tour Builder */}
                            <div className="p-4 border border-slate-200 bg-slate-50/60 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-bold text-[#192036]">
                                            Custom Guided Tour Steps (Driver.js)
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Define step-by-step walkthrough callouts for volunteers on the Contribute page. Leave empty to use the automatic default tour.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            settingsForm.setData('help_steps', [
                                                ...(settingsForm.data.help_steps ?? []),
                                                {
                                                    element: '#tour-presenter-stage',
                                                    title: 'Step Title',
                                                    description: 'Explain what the volunteer should do here.',
                                                },
                                            ])
                                        }
                                        className={secondaryBtnClass}
                                    >
                                        + Add Tour Step
                                    </button>
                                </div>

                                {(settingsForm.data.help_steps ?? []).length > 0 && (
                                    <div className="space-y-2.5">
                                        {(settingsForm.data.help_steps ?? []).map((step, idx) => (
                                            <div
                                                key={idx}
                                                className="p-3 bg-white border border-slate-200 space-y-2"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2c1f6d]">
                                                        Step {idx + 1}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            settingsForm.setData(
                                                                'help_steps',
                                                                (settingsForm.data.help_steps ?? []).filter(
                                                                    (_, i) => i !== idx
                                                                )
                                                            )
                                                        }
                                                        className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                                    >
                                                        Remove
                                                    </button>
                                                </div>
                                                <div className="grid sm:grid-cols-2 gap-2">
                                                    <select
                                                        value={step.element ?? ''}
                                                        onChange={(e) => {
                                                            const next = [...(settingsForm.data.help_steps ?? [])];
                                                            next[idx] = {
                                                                ...next[idx],
                                                                element: e.target.value || undefined,
                                                            };
                                                            settingsForm.setData('help_steps', next);
                                                        }}
                                                        className={inputClass}
                                                    >
                                                        <option value="">Centred Modal (no target)</option>
                                                        <option value="#tour-project-header">
                                                            Project Header &amp; Logo (#tour-project-header)
                                                        </option>
                                                        <option value="#tour-presenter-stage">
                                                            Task Presenter Stage (#tour-presenter-stage)
                                                        </option>
                                                        <option value="#tour-progress-indicator">
                                                            Progress Indicator (#tour-progress-indicator)
                                                        </option>
                                                    </select>
                                                    <input
                                                        type="text"
                                                        value={step.title}
                                                        placeholder="Step heading"
                                                        onChange={(e) => {
                                                            const next = [...(settingsForm.data.help_steps ?? [])];
                                                            next[idx] = { ...next[idx], title: e.target.value };
                                                            settingsForm.setData('help_steps', next);
                                                        }}
                                                        className={inputClass}
                                                    />
                                                </div>
                                                <input
                                                    type="text"
                                                    value={step.description}
                                                    placeholder="Step instructions shown to the volunteer…"
                                                    onChange={(e) => {
                                                        const next = [...(settingsForm.data.help_steps ?? [])];
                                                        next[idx] = { ...next[idx], description: e.target.value };
                                                        settingsForm.setData('help_steps', next);
                                                    }}
                                                    className={inputClass}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    Answers per Task (Redundancy)
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    value={settingsForm.data.n_answers_default}
                                    onChange={(e) =>
                                        settingsForm.setData('n_answers_default', Number(e.target.value))
                                    }
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    Visibility &amp; Access Control
                                </label>
                                <select
                                    value={settingsForm.data.visibility}
                                    onChange={(e) =>
                                        settingsForm.setData(
                                            'visibility',
                                            e.target.value as 'public' | 'unlisted' | 'invite_only' | 'draft'
                                        )
                                    }
                                    className={inputClass}
                                >
                                    <option value="public">Public (Listed on homepage)</option>
                                    <option value="unlisted">Hidden / Unlisted (Direct link only)</option>
                                    <option value="invite_only">Invite-Only (Restricted to invited emails)</option>
                                    <option value="draft">Draft (Owner &amp; Admins only)</option>
                                </select>
                            </div>
                            <div className="flex flex-wrap gap-6 pt-1">
                                <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={settingsForm.data.allow_anonymous_contributors}
                                        onChange={(e) =>
                                            settingsForm.setData(
                                                'allow_anonymous_contributors',
                                                e.target.checked
                                            )
                                        }
                                    />
                                    Allow anonymous contributors
                                </label>
                            </div>
                            <button
                                type="submit"
                                disabled={settingsForm.processing}
                                className={primaryBtnClass}
                            >
                                {settingsForm.processing ? 'Saving…' : 'Save Settings'}
                            </button>
                        </form>

                        {/* Co-Creators & Shared Ownership */}
                        <div className="pt-6 border-t border-slate-200 space-y-4 max-w-xl">
                            <div>
                                <h3 className="text-base font-bold">Co-Creators &amp; Shared Ownership</h3>
                                <p className="text-xs text-slate-500">
                                    Add registered curators as co-creators. Co-creators can manage presenters, import tasks, export data, edit tour steps, and see this project in their Workspace.
                                </p>
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    collaboratorForm.post(`/projects/${project.short_name}/collaborators`, {
                                        preserveScroll: true,
                                        onSuccess: () => collaboratorForm.reset(),
                                    });
                                }}
                                className="flex gap-2"
                            >
                                <input
                                    type="email"
                                    value={collaboratorForm.data.email}
                                    onChange={(e) => collaboratorForm.setData('email', e.target.value)}
                                    placeholder="co-creator@museum.org"
                                    className={inputClass}
                                    required
                                />
                                <button
                                    type="submit"
                                    disabled={collaboratorForm.processing}
                                    className={primaryBtnClass}
                                >
                                    Add Co-Creator
                                </button>
                            </form>
                            {(project.collaborators ?? []).length > 0 && (
                                <ul className="divide-y divide-slate-100 border border-slate-200 bg-slate-50/50">
                                    {(project.collaborators ?? []).map((c) => (
                                        <li
                                            key={c.id}
                                            className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <UserAvatar src={c.avatar_url} name={c.name} size="xs" expandable />
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-slate-800 truncate">{c.name}</p>
                                                    <p className="text-[11px] font-mono text-slate-500 truncate">{c.email}</p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.delete(
                                                        `/projects/${project.short_name}/collaborators/${c.id}`,
                                                        { preserveScroll: true }
                                                    )
                                                }
                                                className="text-red-600 font-semibold hover:underline cursor-pointer shrink-0"
                                            >
                                                Remove
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        {/* Invite-Only Access List */}
                        <div className="pt-6 border-t border-slate-200 space-y-4 max-w-xl">
                            <div>
                                <h3 className="text-base font-bold">Invited Contributors</h3>
                                <p className="text-xs text-slate-500">
                                    When visibility is set to <strong>Invite-Only</strong>, only the project owner, admins, and emails listed below can access or contribute to this project.
                                </p>
                            </div>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    inviteForm.post(`/projects/${project.short_name}/invitations`, {
                                        preserveScroll: true,
                                        onSuccess: () => inviteForm.reset(),
                                    });
                                }}
                                className="flex gap-2"
                            >
                                <input
                                    type="email"
                                    value={inviteForm.data.email}
                                    onChange={(e) => inviteForm.setData('email', e.target.value)}
                                    placeholder="researcher@university.edu"
                                    className={inputClass}
                                    required
                                />
                                <button
                                    type="submit"
                                    disabled={inviteForm.processing}
                                    className={primaryBtnClass}
                                >
                                    Invite
                                </button>
                            </form>
                            {(project.invitations ?? []).length > 0 && (
                                <ul className="divide-y divide-slate-100 border border-slate-200 bg-slate-50/50">
                                    {(project.invitations ?? []).map((inv) => (
                                        <li
                                            key={inv.id}
                                            className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                                        >
                                            <span className="font-mono font-medium">{inv.email}</span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.delete(
                                                        `/projects/${project.short_name}/invitations/${inv.id}`,
                                                        { preserveScroll: true }
                                                    )
                                                }
                                                className="text-red-600 font-semibold hover:underline cursor-pointer"
                                            >
                                                Revoke
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        {/* Danger Zone */}
                        <div className="pt-6 border-t border-red-200 space-y-3 max-w-xl">
                            <h3 className="text-base font-bold text-red-700">Danger Zone</h3>
                            <p className="text-xs text-slate-600">
                                Permanently delete this project along with all its tasks, task runs, annotations, and results. This cannot be undone.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    if (
                                        confirm(
                                            `Permanently delete "${project.name}" and all its tasks & results?`
                                        )
                                    ) {
                                        router.delete(`/projects/${project.short_name}`);
                                    }
                                }}
                                className="px-4 py-2 bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer transition"
                            >
                                Delete Project Permanently
                            </button>
                        </div>
                    </section>
                )}
            </div>
        </AppLayout>
    );
}
