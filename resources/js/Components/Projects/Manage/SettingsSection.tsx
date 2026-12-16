import React, { useEffect } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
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

export default function SettingsSection({ project }: { project: ManagedProject }) {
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
        n_answers_default: project.n_answers_default,
        allow_anonymous_contributors: project.allow_anonymous_contributors,
        published: project.published,
    });

    const logoForm = useForm<{ logo: File | null }>({ logo: null });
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

                {/* Opt-In Pre-Enrichment (Gemini Vision HTR / AI Tagging / Webhook) */}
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

                <button type="submit" disabled={settingsForm.processing} className={primaryBtnClass}>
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
                    <button type="submit" disabled={inviteForm.processing} className={primaryBtnClass}>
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

            {/* Pre-Launch Testing & Clear Test Task Runs */}
            <div className="pt-6 border-t border-amber-200 space-y-3 max-w-xl">
                <h3 className="text-base font-bold text-amber-900">
                    Pre-Launch Testing &amp; Reset Test Runs
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                    You can test your project in <strong>Draft</strong> mode via the contributor view before publishing. Once you are happy with the presenter and form fields, clear all test task runs and consensus results below to reset every task back to <code>ongoing</code> without deleting your imported tasks.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        href={`/projects/${project.short_name}/contribute`}
                        className="px-4 py-2 bg-white text-[#2c1f6d] border border-[#2c1f6d]/30 text-xs font-semibold hover:bg-indigo-50 transition"
                    >
                        Preview &amp; Test Presenter →
                    </Link>
                    <button
                        type="button"
                        disabled={project.task_runs_count === 0}
                        onClick={() => {
                            if (
                                confirm(
                                    `Clear all ${project.task_runs_count} task run(s) and consensus results for "${project.name}" and reset all tasks to ongoing? This cannot be undone.`
                                )
                            ) {
                                router.delete(`/projects/${project.short_name}/task-runs/reset`, {
                                    preserveScroll: true,
                                });
                            }
                        }}
                        className="px-4 py-2 bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                    >
                        Clear Test Task Runs ({project.task_runs_count})
                    </button>
                </div>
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
    );
}
