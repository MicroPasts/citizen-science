import React, { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import TemplatePreviewModal from '../../Components/Presenters/TemplatePreviewModal';
import ProjectTranslationsEditor, {
    type ProjectTranslationsMap,
} from '../../Components/ProjectTranslationsEditor';
import type { PresenterTemplateName } from '../../Presenters/PresenterRenderer';

interface AvailableTemplate {
    slug: string;
    name: string;
    category: string;
    kind: string;
    description: string;
    question?: string;
}

const STEPS = [
    '1. Project & Source',
    '2. Pre-Enrich',
    '3. Select Presenter',
    '4. Consensus & License',
    '5. Publish',
];

const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm shadow-2xs focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]/30';

export default function CreateProject({
    availableTemplates = [],
}: {
    availableTemplates?: AvailableTemplate[];
}) {
    const [step, setStep] = useState(0);

    const defaultTemplate = availableTemplates[0]?.slug ?? 'iiif_annotator';
    const [previewSlug, setPreviewSlug] = useState<string | null>(null);

    const { data, setData, post, processing, errors } = useForm({
        name: '',
        short_name: '',
        description: '',
        theme: 'micropasts',
        license: 'CC-BY-4.0',
        presenter_type: 'react' as 'react' | 'custom_html',
        presenter_config: {
            template: defaultTemplate as PresenterTemplateName,
            question: '',
            pre_enricher_url: '',
        },
        n_answers_default: 3,
        allow_anonymous_contributors: true,
        published: true,
        default_locale: 'en',
        translations: {} as ProjectTranslationsMap,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/projects');
    };

    return (
        <AppLayout>
            <div className="max-w-3xl mx-auto space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Five-Step Project Builder
                        </p>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                            Launch a Crowdsourcing Project
                        </h1>
                    </div>
                    <Link href="/dashboard" className="text-sm text-slate-500 hover:underline">
                        ← Workspace
                    </Link>
                </div>

                {/* Stepper */}
                <div className="grid grid-cols-5 gap-2">
                    {STEPS.map((label, idx) => (
                        <button
                            key={label}
                            type="button"
                            onClick={() => setStep(idx)}
                            className={`px-2 py-2 rounded-xl text-[11px] font-semibold text-center cursor-pointer transition ${
                                step === idx
                                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm'
                                    : idx < step
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-500'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <form
                    onSubmit={submit}
                    className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6"
                >
                    {step === 0 && (
                        <div className="space-y-4">
                            <h2 className="text-lg font-bold">1. Project Identity &amp; Source</h2>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">Project Name</label>
                                <input
                                    type="text"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    className={inputCls}
                                    placeholder="e.g. Bronze Age Index Transcription"
                                    required
                                />
                                {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    URL Slug (optional)
                                </label>
                                <input
                                    type="text"
                                    value={data.short_name}
                                    onChange={(e) => setData('short_name', e.target.value)}
                                    className={inputCls}
                                    placeholder="bronze-age-index"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">Description</label>
                                <textarea
                                    rows={3}
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    className={inputCls}
                                    placeholder="Explain the research goal and how volunteers help."
                                />
                            </div>
                            <ProjectTranslationsEditor
                                defaultLocale={data.default_locale}
                                onDefaultLocaleChange={(loc) => setData('default_locale', loc)}
                                translations={data.translations}
                                onChange={(next) => setData('translations', next)}
                            />
                        </div>
                    )}

                    {step === 1 && (
                        <div className="space-y-4">
                            <h2 className="text-lg font-bold">2. Optional Pre-Enrichment (HTR / VLM)</h2>
                            <p className="text-sm text-slate-500">
                                Optionally connect an external HTR or vision-language webhook to pre-populate draft transcriptions or bounding boxes during task import.
                            </p>
                            <div>
                                <label className="block text-sm font-semibold mb-1.5">
                                    Pre-Enricher Webhook URL (optional)
                                </label>
                                <input
                                    type="url"
                                    value={data.presenter_config.pre_enricher_url}
                                    onChange={(e) =>
                                        setData('presenter_config', {
                                            ...data.presenter_config,
                                            pre_enricher_url: e.target.value,
                                        })
                                    }
                                    placeholder="https://htr.example.org/enrich"
                                    className={inputCls}
                                />
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-lg font-bold">3. Select Heritage Presenter</h2>
                                <span className="text-xs font-mono text-slate-500">
                                    {availableTemplates.length} templates enabled
                                </span>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-3">
                                {availableTemplates.map((tpl) => (
                                    <button
                                        key={tpl.slug}
                                        type="button"
                                        onClick={() =>
                                            setData('presenter_config', {
                                                ...data.presenter_config,
                                                template: tpl.slug,
                                                question: tpl.question || data.presenter_config.question,
                                            })
                                        }
                                        className={`p-4 border text-left cursor-pointer transition ${
                                            data.presenter_config.template === tpl.slug
                                                ? 'border-[#2c1f6d] bg-[#2c1f6d]/5 ring-2 ring-[#2c1f6d]/20'
                                                : 'border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-sm font-bold text-[#192036]">
                                                {tpl.name}
                                            </span>
                                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-slate-100 text-slate-600 shrink-0">
                                                {tpl.category}
                                            </span>
                                        </div>
                                        <span className="block text-xs text-slate-500 mt-1">
                                            {tpl.description}
                                        </span>
                                        <span
                                            role="button"
                                            tabIndex={0}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setPreviewSlug(tpl.slug);
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    setPreviewSlug(tpl.slug);
                                                }
                                            }}
                                            className="inline-block mt-2 text-[11px] font-semibold text-[#2c1f6d] hover:underline"
                                        >
                                            Preview →
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="space-y-4">
                            <h2 className="text-lg font-bold">4. Consensus &amp; Open Licensing</h2>
                            <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Redundancy (Answers per Task)
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={1000}
                                        value={data.n_answers_default}
                                        onChange={(e) =>
                                            setData('n_answers_default', Number(e.target.value))
                                        }
                                        className={inputCls}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold mb-1.5">
                                        Output Data License
                                    </label>
                                    <select
                                        value={data.license}
                                        onChange={(e) => setData('license', e.target.value)}
                                        className={inputCls}
                                    >
                                        <option value="CC0-1.0">CC0 1.0 (Public Domain)</option>
                                        <option value="CC-BY-4.0">CC BY 4.0 (Attribution)</option>
                                        <option value="CC-BY-SA-4.0">CC BY-SA 4.0 (ShareAlike)</option>
                                        <option value="CC-BY-NC-4.0">CC BY-NC 4.0 (Non-Commercial)</option>
                                    </select>
                                </div>
                            </div>
                            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={data.allow_anonymous_contributors}
                                    onChange={(e) =>
                                        setData('allow_anonymous_contributors', e.target.checked)
                                    }
                                />
                                Enable anonymous "try-a-task" onboarding before sign-up
                            </label>
                        </div>
                    )}

                    {step === 4 && (
                        <div className="space-y-4">
                            <h2 className="text-lg font-bold">5. Review &amp; Publish</h2>
                            {Object.keys(errors).length > 0 && (
                                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm space-y-1">
                                    {Object.values(errors).map((msg, i) => (
                                        <p key={i}>{msg}</p>
                                    ))}
                                </div>
                            )}
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm space-y-1.5">
                                <p><strong>Name:</strong> {data.name || 'Untitled'}</p>
                                <p><strong>Presenter:</strong> {data.presenter_config.template}</p>
                                <p><strong>Redundancy:</strong> {data.n_answers_default} answers / task</p>
                                <p><strong>License:</strong> {data.license}</p>
                            </div>
                            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.published}
                                    onChange={(e) => setData('published', e.target.checked)}
                                />
                                Publish immediately on the homepage
                            </label>
                        </div>
                    )}

                    {/* Wizard Footer Navigation */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                        <button
                            type="button"
                            disabled={step === 0}
                            onClick={() => setStep((s) => Math.max(0, s - 1))}
                            className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                        >
                            ← Previous
                        </button>

                        {step < STEPS.length - 1 ? (
                            <button
                                type="button"
                                onClick={() => {
                                    if (step === 0 && !data.name.trim()) {
                                        alert('Please enter a project name first.');
                                        return;
                                    }
                                    setStep((s) => Math.min(STEPS.length - 1, s + 1));
                                }}
                                className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg cursor-pointer"
                            >
                                Next Step →
                            </button>
                        ) : (
                            <button
                                type="submit"
                                disabled={processing}
                                className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-md hover:shadow-lg disabled:opacity-50 cursor-pointer"
                            >
                                {processing ? 'Launching…' : 'Create & Open Studio'}
                            </button>
                        )}
                    </div>
                </form>
            </div>
            {previewSlug && (
                <TemplatePreviewModal
                    slug={previewSlug}
                    onClose={() => setPreviewSlug(null)}
                    onSelect={(slug) => {
                        const tpl = availableTemplates.find((t) => t.slug === slug);
                        setData('presenter_config', {
                            ...data.presenter_config,
                            template: slug,
                            question: tpl?.question || data.presenter_config.question,
                        });
                    }}
                />
            )}
        </AppLayout>
    );
}
