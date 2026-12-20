import React, { useEffect, useState } from 'react';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import MarkdownEditor from '../../../Components/MarkdownEditor';
import ProjectTranslationsEditor, {
    type ProjectTranslationsMap,
} from '../../../Components/ProjectTranslationsEditor';
import UserAvatar from '../../../Components/UserAvatar';
import type { CustomHelpStep } from '../../../Presenters/ProjectHelpTour';
import {
    type ManagedProject,
    inputClass,
    primaryBtnClass,
    secondaryBtnClass,
} from './types';

type SettingsPanel = 'general' | 'tour' | 'htr' | 'answers' | 'options';

const panelCopy: Record<SettingsPanel, { title: string; description: string }> = {
    general: {
        title: 'General settings',
        description: 'Project identity, translations, branding, publication, and access.',
    },
    tour: {
        title: 'Guided tour',
        description: 'Shape the walkthrough volunteers see before and during contribution.',
    },
    htr: {
        title: 'HTR & enrichment',
        description: 'Configure AI transcription, tagging, and external enrichment integrations.',
    },
    answers: {
        title: 'Answers & quality',
        description: 'Set contribution redundancy and invisible calibration controls.',
    },
    options: {
        title: 'Contributor options',
        description: 'Control anonymous participation, task search, and project feature flags.',
    },
};

export default function SettingsSection({ project, panel = 'general' }: { project: ManagedProject; panel?: SettingsPanel }) {
    const { auth } = usePage<{ auth?: { user?: { is_admin?: boolean } | null } }>().props;
    const settingsForm = useForm({
        name: project.name,
        description: project.description ?? '',
        logo_url: project.logo_url ?? '',
        website_url: project.website_url ?? '',
        intro_media_url: project.intro_media_url ?? '',
        attribution: project.attribution ?? '',
        goal_description: project.goal_description ?? '',
        help_steps: (project.help_steps ?? []) as CustomHelpStep[],
        pre_enrichment: {
            gemini_htr: Boolean(project.info?.pre_enrichment?.gemini_htr),
            gemini_vision_tags: Boolean(project.info?.pre_enrichment?.gemini_vision_tags),
            htr_prompt: project.info?.pre_enrichment?.htr_prompt ?? '',
            webhook_url: project.info?.pre_enrichment?.webhook_url ?? '',
        },
        theme: project.theme || 'default',
        default_locale: project.default_locale || 'en',
        translations: (project.translations ?? {}) as ProjectTranslationsMap,
        visibility: project.visibility ?? (project.published ? 'public' : 'draft'),
        featured: Boolean((project as { featured?: boolean }).featured),
        n_answers_default: project.n_answers_default,
        allow_anonymous_contributors: project.allow_anonymous_contributors,
        task_search_enabled: Boolean(project.info?.task_search_enabled),
        honeypots: {
            enabled: Boolean(project.info?.honeypots?.enabled),
            initial_window: project.info?.honeypots?.initial_window ?? 5,
            ongoing_rate: project.info?.honeypots?.ongoing_rate ?? 0.05,
            max_per_user: project.info?.honeypots?.max_per_user ?? 20,
        },
        published: project.published,
    });

    const logoForm = useForm<{ logo: File | null }>({ logo: null });
    const featureImageForm = useForm<{ feature_image: File | null }>({ feature_image: null });
    const collaboratorForm = useForm({ email: '' });
    const inviteForm = useForm({ email: '' });

    useEffect(() => {
        settingsForm.setData('logo_url', project.logo_url ?? '');
    }, [project.logo_url]);

    const saveSettings = (e: React.FormEvent) => {
        e.preventDefault();
        settingsForm.patch(`/projects/${project.short_name}`);
    };

    return (
        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
            <div>
                <h2 className="text-xl font-bold tracking-tight">{panelCopy[panel].title}</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                    {panelCopy[panel].description}
                </p>
            </div>

            <form onSubmit={saveSettings} className="space-y-5 max-w-xl">
                {panel === 'general' && <>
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
                <ProjectTranslationsEditor
                    defaultLocale={settingsForm.data.default_locale}
                    onDefaultLocaleChange={(loc) => settingsForm.setData('default_locale', loc)}
                    translations={settingsForm.data.translations}
                    onChange={(next) => settingsForm.setData('translations', next)}
                    showExtendedFields
                />

                {/* Project Logo Upload & Preview */}
                <div className="p-4 border border-slate-200 bg-slate-50/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            {project.logo_url ? (
                                <div className="px-3 py-2 bg-white border border-slate-300">
                                    <img
                                        src={project.logo_url}
                                        alt={`${project.name} logo`}
                                        className="h-10 max-w-[140px] w-auto object-contain rounded-none"
                                    />
                                </div>
                            ) : (
                                <div className="px-3 py-2 bg-white border border-dashed border-slate-300 text-xs text-slate-400">
                                    No logo
                                </div>
                            )}
                            <div>
                                <p className="text-sm font-bold text-[#192036]">Project Logo</p>
                                <p className="text-[11px] text-slate-500">
                                    Upload a safe PNG, JPG, or WebP logo (max 2 MB) or enter a URL below.
                                </p>
                            </div>
                        </div>
                        {project.logo_url && (
                            <button
                                type="button"
                                onClick={() =>
                                    router.delete(`/projects/${project.short_name}/logo`, {
                                        preserveScroll: true,
                                    })
                                }
                                className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-white border border-red-200 hover:bg-red-50 cursor-pointer"
                            >
                                Remove Logo
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => logoForm.setData('logo', e.target.files?.[0] ?? null)}
                            className="text-xs text-slate-600 file:mr-2 file:px-3 file:py-1.5 file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold file:text-[#192036] hover:file:bg-slate-100 file:cursor-pointer"
                        />
                        <button
                            type="button"
                            disabled={logoForm.processing || !logoForm.data.logo}
                            onClick={() => {
                                if (!logoForm.data.logo) return;
                                logoForm.post(`/projects/${project.short_name}/logo`, {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => logoForm.reset(),
                                });
                            }}
                            className={secondaryBtnClass}
                        >
                            {logoForm.processing ? 'Uploading…' : 'Upload Logo File'}
                        </button>
                        {logoForm.errors.logo && (
                            <p className="w-full text-xs text-red-600">{logoForm.errors.logo}</p>
                        )}
                    </div>
                </div>

                {/* Project Feature Image */}
                <div className="p-4 border border-slate-200 bg-slate-50/60 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            {(project as { feature_image_url?: string | null }).feature_image_url ? (
                                <img
                                    src={(project as { feature_image_url?: string | null }).feature_image_url!}
                                    alt="Feature preview"
                                    className="w-24 h-14 object-cover border border-slate-200 bg-white"
                                />
                            ) : (
                                <div className="w-24 h-14 border border-dashed border-slate-300 bg-white flex items-center justify-center text-[10px] font-mono text-slate-400">
                                    NO IMAGE
                                </div>
                            )}
                            <div>
                                <h3 className="text-sm font-bold text-[#192036]">Project Feature Image</h3>
                                <p className="text-xs text-slate-500">
                                    Displayed on Home, Discover, and QR Share cards (PNG/JPG/WebP, max 2 MB).
                                </p>
                            </div>
                        </div>
                        {(project as { feature_image_url?: string | null }).feature_image_url && (
                            <button
                                type="button"
                                onClick={() =>
                                    router.delete(`/projects/${project.short_name}/feature-image`, {
                                        preserveScroll: true,
                                    })
                                }
                                className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-white border border-red-200 hover:bg-red-50 cursor-pointer"
                            >
                                Remove Feature Image
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => featureImageForm.setData('feature_image', e.target.files?.[0] ?? null)}
                            className="text-xs file:mr-3 file:py-1.5 file:px-3 file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-50"
                        />
                        <button
                            type="button"
                            disabled={featureImageForm.processing || !featureImageForm.data.feature_image}
                            onClick={() => {
                                if (!featureImageForm.data.feature_image) return;
                                featureImageForm.post(`/projects/${project.short_name}/feature-image`, {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => featureImageForm.reset(),
                                });
                            }}
                            className={secondaryBtnClass}
                        >
                            {featureImageForm.processing ? 'Uploading…' : 'Upload Feature Image'}
                        </button>
                        {featureImageForm.errors.feature_image && (
                            <p className="w-full text-xs text-red-600">{featureImageForm.errors.feature_image}</p>
                        )}
                    </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-semibold mb-1.5">Project Logo URL</label>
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
                        Intro Video or Audio URL (Plays in Modal)
                    </label>
                    <input
                        type="url"
                        value={settingsForm.data.intro_media_url}
                        onChange={(e) => settingsForm.setData('intro_media_url', e.target.value)}
                        placeholder="https://youtu.be/... or https://example.org/intro.mp4 or .mp3"
                        className={inputClass}
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                        Supports YouTube, Vimeo, or direct <code>.mp4</code>, <code>.webm</code>, <code>.mp3</code>, <code>.ogg</code>, <code>.wav</code>, <code>.m4a</code> URLs.
                    </p>
                    {settingsForm.errors.intro_media_url && (
                        <p className="text-xs text-red-600 mt-1">
                            {settingsForm.errors.intro_media_url}
                        </p>
                    )}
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
                        <option value="public">Public (Listed in Discover)</option>
                        <option value="unlisted">Hidden / Unlisted (Direct link only)</option>
                        <option value="invite_only">Invite-Only (Restricted to invited emails)</option>
                        <option value="draft">Draft (Owner &amp; Admins only)</option>
                    </select>
                </div>
                </>}

                {panel === 'tour' && (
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
                                <div key={idx} className="p-3 bg-white border border-slate-200 space-y-2">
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
                )}

                {panel === 'answers' && <>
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
                <div className="p-4 border border-slate-200 bg-slate-50/60 space-y-3">
                    <label className="flex items-center gap-2.5 text-sm font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={settingsForm.data.honeypots.enabled}
                            onChange={(e) =>
                                settingsForm.setData('honeypots', {
                                    ...settingsForm.data.honeypots,
                                    enabled: e.target.checked,
                                })
                            }
                        />
                        Enable invisible calibration tasks
                    </label>
                    <p className="text-xs text-slate-500">
                        Gold answers and calibration metadata are never included in contributor task payloads or public exports.
                    </p>
                    {settingsForm.data.honeypots.enabled && (
                        <div className="grid sm:grid-cols-3 gap-3">
                            <label className="text-xs font-semibold">
                                Initial window
                                <input
                                    type="number"
                                    min={1}
                                    max={100}
                                    value={settingsForm.data.honeypots.initial_window}
                                    onChange={(e) => settingsForm.setData('honeypots', {
                                        ...settingsForm.data.honeypots,
                                        initial_window: Number(e.target.value),
                                    })}
                                    className={`${inputClass} mt-1`}
                                />
                            </label>
                            <label className="text-xs font-semibold">
                                Ongoing rate
                                <input
                                    type="number"
                                    min={0}
                                    max={1}
                                    step={0.01}
                                    value={settingsForm.data.honeypots.ongoing_rate}
                                    onChange={(e) => settingsForm.setData('honeypots', {
                                        ...settingsForm.data.honeypots,
                                        ongoing_rate: Number(e.target.value),
                                    })}
                                    className={`${inputClass} mt-1`}
                                />
                            </label>
                            <label className="text-xs font-semibold">
                                Max per contributor
                                <input
                                    type="number"
                                    min={1}
                                    max={1000}
                                    value={settingsForm.data.honeypots.max_per_user}
                                    onChange={(e) => settingsForm.setData('honeypots', {
                                        ...settingsForm.data.honeypots,
                                        max_per_user: Number(e.target.value),
                                    })}
                                    className={`${inputClass} mt-1`}
                                />
                            </label>
                        </div>
                    )}
                </div>
                </>}

                {panel === 'options' && <>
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
                    <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                        <input
                            type="checkbox"
                            checked={settingsForm.data.task_search_enabled}
                            onChange={(e) => settingsForm.setData('task_search_enabled', e.target.checked)}
                        />
                        Allow contributors to search incomplete tasks
                    </label>
                    {auth?.user?.is_admin && settingsForm.data.visibility === 'public' && (
                        <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.featured}
                                onChange={(e) => settingsForm.setData('featured', e.target.checked)}
                            />
                            Feature on Front Page (Admin only)
                        </label>
                    )}
                </div>
                <p className="text-xs text-slate-500">
                    Task search uses the title, description, place and text in task metadata. Enable it only when these fields are suitable for contributors to see.
                </p>
                </>}

                {panel === 'htr' && (
                <div className="p-4 border border-slate-200 bg-slate-50/60 space-y-3">
                    <div>
                        <h3 className="text-sm font-bold text-[#192036]">
                            Opt-In Pre-Enrichment on Import (AI / HTR / Webhook)
                        </h3>
                        <p className="text-xs text-slate-500">
                            Runs once per newly imported task inside the Horizon queue worker. Requires{' '}
                            <code className="px-1 py-0.5 bg-white border border-slate-200">GEMINI_API_KEY</code>{' '}
                            in <code>.env</code> for Gemini Vision features.
                        </p>
                    </div>

                    <div className="space-y-2 text-xs">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.pre_enrichment.gemini_htr}
                                onChange={(e) =>
                                    settingsForm.setData('pre_enrichment', {
                                        ...settingsForm.data.pre_enrichment,
                                        gemini_htr: e.target.checked,
                                    })
                                }
                                className="mt-0.5"
                            />
                            <span>
                                <strong className="text-slate-800">Gemini Vision HTR / OCR Draft</strong> — automatically transcribes incoming archival images into{' '}
                                <code>ocr_draft</code> for volunteers to proofread.
                            </span>
                        </label>

                        {settingsForm.data.pre_enrichment.gemini_htr && (
                            <div className="pl-6">
                                <input
                                    type="text"
                                    value={settingsForm.data.pre_enrichment.htr_prompt}
                                    onChange={(e) =>
                                        settingsForm.setData('pre_enrichment', {
                                            ...settingsForm.data.pre_enrichment,
                                            htr_prompt: e.target.value,
                                        })
                                    }
                                    placeholder="Optional custom HTR prompt (e.g. 'Transcribe 17th-century Latin charter line-by-line')"
                                    className={inputClass}
                                />
                            </div>
                        )}

                        <label className="flex items-start gap-2.5 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.pre_enrichment.gemini_vision_tags}
                                onChange={(e) =>
                                    settingsForm.setData('pre_enrichment', {
                                        ...settingsForm.data.pre_enrichment,
                                        gemini_vision_tags: e.target.checked,
                                    })
                                }
                                className="mt-0.5"
                            />
                            <span>
                                <strong className="text-slate-800">Gemini Vision Archival Caption &amp; Tags</strong> — generates{' '}
                                <code>ai_caption</code> and <code>ai_tags</code> metadata for discovery &amp; triage.
                            </span>
                        </label>

                        <div className="pt-1">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                                External Pre-Enrichment Webhook URL (Optional — Transkribus / eScriptorium / Custom CV)
                            </label>
                            <input
                                type="url"
                                value={settingsForm.data.pre_enrichment.webhook_url}
                                onChange={(e) =>
                                    settingsForm.setData('pre_enrichment', {
                                        ...settingsForm.data.pre_enrichment,
                                        webhook_url: e.target.value,
                                    })
                                }
                                placeholder="https://htr-sidecar.internal/enrich"
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>
                )}

                <button type="submit" disabled={settingsForm.processing} className={primaryBtnClass}>
                    {settingsForm.processing ? 'Saving…' : 'Save Settings'}
                </button>
            </form>

        </section>
    );
}
