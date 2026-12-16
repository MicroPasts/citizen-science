import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import ProjectMediaModal from '../../Components/ProjectMediaModal';
import ProjectSurveyModal from '../../Components/ProjectSurveyModal';
import PresenterRenderer, { PresenterConfig } from '../../Presenters/PresenterRenderer';
import ProjectHelpTour, { CustomHelpStep } from '../../Presenters/ProjectHelpTour';

interface ContributeProject {
    id: number;
    owner_id: number;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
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
        theme_tokens?: { bg?: string; fg?: string; accent?: string; surface?: string } | null;
    } | null;
}

export default function Contribute({ project }: { project: ContributeProject }) {
    const { auth } = usePage<{ auth: { user: { id: number; is_admin?: boolean } | null } }>().props;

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
                                        Projects
                                    </Link>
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
                                                Attribution:{' '}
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
                                                Project Website ↗
                                            </a>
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
                            <ProjectHelpTour
                                projectName={project.name}
                                goalDescription={project.goal_description || project.description}
                                customSteps={project.help_steps}
                            />
                            {(auth.user?.id === project.owner_id || auth.user?.is_admin) && (
                                <Link
                                    href={`/projects/${project.short_name}/manage`}
                                    className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] hover:border-[#192036] transition"
                                >
                                    Manage &amp; Import
                                </Link>
                            )}
                            <Link
                                href={`/projects/${project.short_name}/share-card`}
                                className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] transition"
                            >
                                Share / QR Card
                            </Link>
                            <Link
                                href="/"
                                className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] transition"
                            >
                                All Projects
                            </Link>
                        </div>
                    </div>

                    {(project.goal_description || project.description) && (
                        <div className="pt-3 border-t border-slate-100 text-sm text-slate-600 leading-relaxed">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#2c1f6d] mr-2">
                                What we are trying to achieve:
                            </span>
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
                    <PresenterRenderer
                        projectShortName={project.short_name}
                        presenterType={project.presenter_type || 'react'}
                        presenterConfig={project.presenter_config}
                    />
                </div>
                {/* Opt-in Milestone Survey Modal */}
                <ProjectSurveyModal projectShortName={project.short_name} />
            </div>
        </AppLayout>
    );
}
