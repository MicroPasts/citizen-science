import React, { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import ProjectMediaModal from '../../Components/ProjectMediaModal';
import ProjectSurveyModal from '../../Components/ProjectSurveyModal';
import PresenterRenderer, { PresenterConfig } from '../../Presenters/PresenterRenderer';
import ProjectHelpTour, { CustomHelpStep } from '../../Presenters/ProjectHelpTour';
import TaskSearch from '../../Components/Projects/TaskSearch';
import ExportDrawer from '../../Components/Projects/ExportDrawer';
import { CitSciTask } from '../../sdk/citsci';
import { SelectedTaskContext } from '../../sdk/useTaskPresenter';
import { useTranslation } from '../../hooks/useTranslation';

interface ContributeProject {
    id: number;
    owner_id: number;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
    feature_image_url?: string | null;
    website_url?: string | null;
    intro_media_url?: string | null;
    attribution?: string | null;
    goal_description?: string | null;
    announcement_message?: string | null;
    announcement_level?: 'info' | 'warning' | 'success' | null;
    help_steps?: CustomHelpStep[] | null;
    theme: string;
    presenter_type: 'react' | 'custom_html';
    presenter_config?: PresenterConfig | null;
    info?: {
        task_search_enabled?: boolean;
        theme_tokens?: { bg?: string; fg?: string; accent?: string; surface?: string } | null;
    } | null;
}

interface CompletedSample {
    id: number;
    info: Record<string, unknown> | null;
    submissions: { id: number; info: Record<string, unknown> | null }[];
    qaApproved: boolean;
    consensus: Record<string, unknown> | null;
}

function RecordFields({ fields }: { fields: Record<string, unknown> | null }) {
    const { t } = useTranslation();
    if (!fields || Object.keys(fields).length === 0) {
        return <p className="text-sm text-slate-500">{t("ui.pages.projects.contribute.no_details_available", "No details available.")}</p>;
    }

    return (
        <dl className="space-y-2">
            {Object.entries(fields).map(([key, value]) => (
                <div key={key}>
                    <dt className="text-xs font-semibold text-slate-600 break-words">{key.replace(/[_-]/g, ' ')}</dt>
                    <dd className="text-sm text-slate-900">
                        <pre className="font-sans whitespace-pre-wrap break-words">{value !== null && typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '—')}</pre>
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export default function Contribute({ project, projectCompleted, completedSamples }: { project: ContributeProject; projectCompleted: boolean; completedSamples: CompletedSample[] }) {
    const { t } = useTranslation();
    const { auth } = usePage<{ auth: { user: { id: number; is_admin?: boolean } | null } }>().props;
    const [selection, setSelection] = useState<{ task: CitSciTask; revision: number } | null>(null);
    const [trainingFeedback, setTrainingFeedback] = useState<Record<string, unknown> | null>(null);
    const [contributorCompleted, setContributorCompleted] = useState(false);
    const showCompletion = projectCompleted || contributorCompleted;

    useEffect(() => {
        const handleSubmission = (event: Event) => {
            const detail = (event as CustomEvent<{
                projectShortName: string;
                calibrationFeedback?: { reference?: Record<string, unknown> };
            }>).detail;
            if (detail?.projectShortName === project.short_name) {
                if (detail.calibrationFeedback?.reference) {
                    setTrainingFeedback(detail.calibrationFeedback.reference);
                }
                router.reload({ only: ['projectCompleted', 'completedSamples'] });
            }
        };
        const handleTasksCompleted = (event: Event) => {
            const detail = (event as CustomEvent<{ projectShortName: string }>).detail;
            if (detail?.projectShortName === project.short_name) {
                setContributorCompleted(true);
                router.reload({ only: ['projectCompleted', 'completedSamples'] });
            }
        };
        window.addEventListener('citsci:task-submitted', handleSubmission);
        window.addEventListener('citsci:tasks-completed', handleTasksCompleted);
        return () => {
            window.removeEventListener('citsci:task-submitted', handleSubmission);
            window.removeEventListener('citsci:tasks-completed', handleTasksCompleted);
        };
    }, [project.short_name]);

    const logoElement = project.logo_url ? (
        <div className="relative group shrink-0">
            {/* Offset architectural accent back-layer */}
            <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-1.5 translate-y-1.5 bg-[#2c1f6d]/15 border border-[#2c1f6d]/30 transition-transform duration-200 group-hover:translate-x-2 group-hover:translate-y-2"
            />
            {/* Elevated white institutional plaque */}
            <div className="relative z-10 px-4 py-3 bg-white border border-slate-300 shadow-sm flex items-center justify-center transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5">
                <img
                    src={project.logo_url}
                    alt={`${project.name} logo`}
                    className="h-12 max-w-[150px] w-auto object-contain rounded-none"
                />
            </div>
        </div>
    ) : null;

    return (
        <AppLayout theme={project.theme} themeTokens={project.info?.theme_tokens}>
            <div className="max-w-6xl mx-auto space-y-6">
                {trainingFeedback && (
                    <div className="p-4 bg-violet-50 border border-violet-200 space-y-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-violet-800">
                            {t("ui.pages.projects.contribute.training_reference", "Training reference")}</p>
                        <pre className="text-xs text-slate-800 whitespace-pre-wrap">
                            {JSON.stringify(trainingFeedback, null, 2)}
                        </pre>
                        <button
                            type="button"
                            onClick={() => setTrainingFeedback(null)}
                            className="text-xs font-semibold text-violet-700 underline"
                        >
                            {t("ui.pages.projects.contribute.dismiss", "Dismiss")}</button>
                    </div>
                )}
                {/* Project Header with Hyperlinked Logo, Attribution & Guided Tour */}
                <div
                    id="tour-project-header"
                    className="p-5 sm:p-6 bg-white border border-slate-200 shadow-xs space-y-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            {logoElement &&
                                (project.website_url ? (
                                    <a
                                        href={project.website_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        title={`Visit ${project.name} website`}
                                        className="hover:opacity-85 transition"
                                    >
                                        {logoElement}
                                    </a>
                                ) : (
                                    logoElement
                                ))}

                            <div>
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <Link href="/" className="hover:underline font-medium">
                                        {t("nav.projects", "Projects")}</Link>
                                    <span>/</span>
                                    <span className="font-mono">{project.short_name}</span>
                                </div>
                                <h1 className="text-2xl font-bold tracking-tight text-[#192036] mt-0.5">
                                    {project.name}
                                </h1>
                                {(project.attribution || project.website_url) && (
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                                        {project.attribution && (
                                            <span>
                                                {t("ui.pages.projects.contribute.attribution", "Attribution:")}{' '}
                                                <strong className="text-slate-700">
                                                    {project.attribution}
                                                </strong>
                                            </span>
                                        )}
                                        {project.website_url && (
                                            <a
                                                href={project.website_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-semibold text-[#2c1f6d] hover:underline"
                                            >
                                                {t("ui.pages.projects.contribute.project_website", "Project Website ↗")}</a>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {project.intro_media_url && (
                                <ProjectMediaModal
                                    url={project.intro_media_url}
                                    projectName={project.name}
                                />
                            )}
                            {!showCompletion && (
                                <ProjectHelpTour
                                    projectName={project.name}
                                    goalDescription={project.goal_description || project.description}
                                    customSteps={project.help_steps}
                                />
                            )}
                            {(auth.user?.id === project.owner_id || auth.user?.is_admin) && (
                                <Link
                                    href={`/projects/${project.short_name}/manage`}
                                    className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] hover:border-[#192036] transition"
                                >
                                    {t("ui.pages.projects.contribute.manage_and_import", "Manage & Import")}</Link>
                            )}
                            <ExportDrawer
                                projectShortName={project.short_name}
                                projectName={project.name}
                            />
                            <Link
                                href={`/projects/${project.short_name}/share-card`}
                                className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] transition"
                            >
                                {t("ui.pages.projects.contribute.share_qr_card", "Share / QR Card")}</Link>
                            <Link
                                href="/"
                                className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] transition"
                            >
                                {t("ui.pages.projects.contribute.all_projects", "All Projects")}</Link>
                        </div>
                    </div>

                    {(project.goal_description || project.description) && (
                        <div className="pt-3 border-t border-slate-100 text-sm text-slate-600 leading-relaxed">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#2c1f6d] mr-2">
                                {t("ui.pages.projects.contribute.what_we_are_trying_to_achieve", "What we are trying to achieve:")}</span>
                            {project.goal_description || project.description}
                        </div>
                    )}

                    {project.announcement_message && (
                        <div
                            role="status"
                            className={`mt-3 rounded-lg border px-4 py-2.5 text-sm font-medium ${
                                project.announcement_level === 'warning'
                                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                                    : project.announcement_level === 'success'
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                    : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                            }`}
                        >
                            {project.announcement_message}
                        </div>
                    )}
                </div>

                {/* Main Presenter Stage */}
                <div id="tour-presenter-stage">
                    {!showCompletion && project.info?.task_search_enabled && (
                        <TaskSearch
                            projectShortName={project.short_name}
                            onSelect={(task) => setSelection((previous) => ({
                                task,
                                revision: (previous?.revision ?? 0) + 1,
                            }))}
                        />
                    )}
                    {showCompletion ? (
                        <>
                        <section aria-labelledby="project-complete-heading" className="overflow-hidden border border-indigo-200 bg-white shadow-sm">
                            <div className="grid md:grid-cols-2">
                                <div className="relative flex min-h-56 items-center justify-center overflow-hidden bg-indigo-950">
                                    {project.feature_image_url && (
                                        <img
                                            src={project.feature_image_url}
                                            alt=""
                                            className="absolute inset-0 h-full w-full object-cover opacity-50"
                                        />
                                    )}
                                    <svg aria-hidden="true" viewBox="0 0 240 180" className="relative h-44 w-60 max-w-full drop-shadow-lg" fill="none">
                                        <path d="M37 39l8 9m-4-16v20M195 38l7 8m-3-15v18M52 126l8 9m-4-16v20M186 121l8 9m-4-16v20" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" />
                                        <path d="M67 28l5 8M174 31l-5 8M28 92l10 2M203 91l10-2M70 154l6-8M170 154l-6-8" stroke="#F9A8D4" strokeWidth="4" strokeLinecap="round" />
                                        <circle cx="27" cy="61" r="3" fill="#A5F3FC" /><circle cx="211" cy="59" r="3" fill="#A5F3FC" />
                                        <circle cx="91" cy="23" r="3" fill="#FDE68A" /><circle cx="149" cy="23" r="3" fill="#FDE68A" />
                                        <path d="M91 53H67v10c0 23 14 35 29 35m53-45h24v10c0 23-14 35-29 35" stroke="#FBBF24" strokeWidth="8" strokeLinejoin="round" />
                                        <path d="M88 43h64v30c0 27-12 44-32 44S88 100 88 73V43z" fill="#FCD34D" stroke="#FBBF24" strokeWidth="4" />
                                        <path d="M120 59l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2 5-10z" fill="#FFFBEB" />
                                        <path d="M120 117v17m-20 0h40m-48 12h56" stroke="#FBBF24" strokeWidth="8" strokeLinecap="round" />
                                    </svg>
                                </div>
                                <div className="flex flex-col items-start justify-center gap-4 p-7 sm:p-10">
                                    <p className="text-xs font-bold uppercase tracking-widest text-indigo-700">
                                        {projectCompleted ? t("ui.pages.projects.contribute.a_shared_achievement", "A shared achievement") : t("ui.pages.projects.contribute.thank_you_for_contributing", "Thank you for contributing")}
                                    </p>
                                    <h2 id="project-complete-heading" className="text-3xl font-bold tracking-tight text-slate-900">
                                        {projectCompleted ? t("ui.pages.projects.contribute.project_complete", "Project complete!") : t("ui.pages.projects.contribute.all_tasks_completed", "All tasks completed!")}
                                    </h2>
                                    <p className="leading-relaxed text-slate-600">
                                        {projectCompleted
                                            ? t("ui.pages.projects.contribute.every_task_has_received_its_required_numbe", "Every task has received its required number of contributions. Thank you to everyone who helped make this possible.")
                                            : t("ui.pages.projects.contribute.you_have_completed_every_task_currently_av", "You have completed every task currently available to you. Explore completed work below while the wider project continues.")}
                                    </p>
                                    <p className="text-sm text-slate-500">{t("ui.pages.projects.contribute.quality_assurance_may_still_be_underway", "Quality assurance may still be underway.")}</p>
                                    <Link href="/" className="inline-flex bg-indigo-900 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-800">
                                        {t("ui.pages.projects.contribute.explore_more_projects", "Explore more projects")}</Link>
                                </div>
                            </div>
                        </section>
                        <section aria-labelledby="completed-samples-heading" className="mt-6 border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                            <h2 id="completed-samples-heading" className="text-xl font-bold text-slate-900">{t("ui.pages.projects.contribute.a_sample_of_completed_records", "A sample of completed records")}</h2>
                            <p className="mt-2 text-sm text-slate-600">{t("ui.pages.projects.contribute.up_to_three_tasks_and_their_volunteer_subm", "Up to three tasks and their volunteer submissions are shown. Individual submissions can differ from the reviewed consensus.")}</p>
                            {completedSamples.length === 0 ? (
                                <p className="mt-4 text-sm text-slate-500">{t("ui.pages.projects.contribute.no_completed_records_with_submissions_are_", "No completed records with submissions are available yet.")}</p>
                            ) : (
                                <div className="mt-4 space-y-4">
                                    {completedSamples.map((sample) => {
    const { t } = useTranslation();
                                        const title = typeof sample.info?.title === 'string' ? sample.info.title : typeof sample.info?.question === 'string' ? sample.info.question : `Task #${sample.id}`;
                                        const imageUrl = [sample.info?.image_url, sample.info?.url_b, sample.info?.url_m]
                                            .find((url): url is string => typeof url === 'string' && /^(https?:\/\/|\/(?!\/))/i.test(url));
                                        return (
                                            <article key={sample.id} className="flex min-w-0 flex-col border border-slate-200 p-4 space-y-4">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <h3 className="font-semibold text-slate-900 break-words">{title}</h3>
                                                    <span className={`border px-2 py-1 text-xs font-semibold ${sample.qaApproved ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                                                        {sample.qaApproved ? t("ui.pages.projects.contribute.consensus_qa_approved", "Consensus QA approved") : t("ui.pages.projects.contribute.not_qa_reviewed", "Not QA reviewed")}
                                                    </span>
                                                </div>
                                                {!sample.qaApproved && <p className="text-sm text-amber-900">{t("ui.pages.projects.contribute.these_submissions_have_not_been_reviewed_a", "These submissions have not been reviewed and may be inaccurate.")}</p>}
                                                <div className={`grid min-w-0 gap-4 ${imageUrl ? 'md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]' : ''}`}>
                                                    {imageUrl && <img src={imageUrl} alt="" loading="lazy" className="max-h-64 w-full object-contain" />}
                                                    <div className="min-w-0 space-y-3">
                                                        <details className="border border-slate-200 bg-slate-50 p-3">
                                                            <summary className="cursor-pointer text-sm font-semibold text-indigo-800">
                                                                {t("ui.pages.projects.contribute.volunteer_submissions", "Volunteer submissions (")}{sample.submissions.length})
                                                            </summary>
                                                            <div className="mt-3 space-y-3">
                                                                {sample.submissions.map((submission, index) => (
                                                                    <div key={submission.id} className="border border-slate-200 bg-white p-3">
                                                                        <p className="mb-2 text-xs font-semibold text-slate-600">{t("ui.pages.projects.contribute.submission", "Submission")}{index + 1}</p>
                                                                        <RecordFields fields={submission.info} />
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </details>
                                                        <details className="border border-slate-200 bg-slate-50 p-3">
                                                            <summary className="cursor-pointer text-sm font-semibold text-indigo-800">{t("ui.pages.projects.contribute.task_details", "Task details")}</summary>
                                                            <div className="mt-3 border border-slate-200 bg-white p-3"><RecordFields fields={sample.info} /></div>
                                                        </details>
                                                    </div>
                                                </div>
                                                {sample.qaApproved && sample.consensus && <div>
                                                    <h4 className="mb-2 text-sm font-semibold text-slate-800">{t("ui.pages.projects.contribute.reviewed_consensus", "Reviewed consensus")}</h4>
                                                    <RecordFields fields={sample.consensus} />
                                                </div>}
                                            </article>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                        </>
                    ) : (
                        <SelectedTaskContext.Provider value={selection?.task ?? null}>
                            <PresenterRenderer
                                key={selection?.revision ?? 0}
                                projectShortName={project.short_name}
                                presenterType={project.presenter_type || 'react'}
                                presenterConfig={project.presenter_config}
                            />
                        </SelectedTaskContext.Provider>
                    )}
                </div>
                {/* Opt-in Milestone Survey Modal */}
                <ProjectSurveyModal projectShortName={project.short_name} />
            </div>
        </AppLayout>
    );
}
