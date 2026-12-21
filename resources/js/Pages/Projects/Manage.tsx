import React, { Suspense, lazy, useState } from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useProjectListUpdates } from '../../hooks/useProjectListUpdates';
import type { SupportedLocale } from '../../hooks/useTranslation';
import {
    type AvailableTemplateOption,
    type ManagedProject,
    type PaginatedProjectTasks,
    primaryBtnClass,
    secondaryBtnClass,
} from '../../Components/Projects/Manage/types';
import { useTranslation } from '../../hooks/useTranslation';

const PresenterStudioSection = lazy(() => import('../../Components/Projects/Manage/PresenterStudioSection'));
const TasksSection = lazy(() => import('../../Components/Projects/Manage/TasksSection'));
const ImportSection = lazy(() => import('../../Components/Projects/Manage/ImportSection'));
const ExportSection = lazy(() => import('../../Components/Projects/Manage/ExportSection'));
const SurveySection = lazy(() => import('../../Components/Projects/Manage/SurveySection'));
const SettingsSection = lazy(() => import('../../Components/Projects/Manage/SettingsSection'));
const OwnershipSection = lazy(() => import('../../Components/Projects/Manage/OwnershipSection'));
const BadgesSection = lazy(() => import('../../Components/Projects/Manage/BadgesSection'));

type SectionKey = 'presenter' | 'tasks' | 'import' | 'export' | 'survey' | 'tour' | 'badges' | 'settings' | 'htr' | 'answers' | 'options' | 'ownership';
type SectionGroupKey = 'build' | 'content' | 'engagement' | 'administration';

const sectionGroups: {
    key: SectionGroupKey;
    label: string;
    description: string;
    sections: { key: SectionKey; label: (project: ManagedProject) => string }[];
}[] = [
    {
        key: 'build',
        label: 'Build',
        description: 'Presenter and task experience',
        sections: [{ key: 'presenter', label: () => 'Presenter Studio' }],
    },
    {
        key: 'content',
        label: 'Content & data',
        description: 'Manage, import, and export project data',
        sections: [
            { key: 'tasks', label: (project) => `Tasks (${project.tasks_count})` },
            { key: 'import', label: () => 'Import' },
            { key: 'export', label: () => 'Export' },
        ],
    },
    {
        key: 'engagement',
        label: 'Engagement',
        description: 'Surveys and volunteer recognition',
        sections: [
            { key: 'survey', label: (project) => `Survey (${project.survey_responses_count ?? 0})` },
            { key: 'tour', label: () => 'Guided tour' },
            { key: 'badges', label: (project) => `Open Badges (${project.badges?.length ?? 0})` },
        ],
    },
    {
        key: 'administration',
        label: 'Administration',
        description: 'Project settings, access, and ownership',
        sections: [
            { key: 'settings', label: () => 'General' },
            { key: 'htr', label: () => 'HTR & enrichment' },
            { key: 'answers', label: () => 'Answers & quality' },
            { key: 'options', label: () => 'Options' },
            { key: 'ownership', label: () => 'Ownership & danger' },
        ],
    },
];

function SectionFallback() {
    const { t } = useTranslation();
    return (
        <div className="p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm text-sm text-slate-500">
            {t("ui.pages.projects.manage.loading_section", "Loading section…")}</div>
    );
}

export default function ManageProject({
    project,
    tasks,
    taskSearch: initialTaskSearch = '',
    availableTemplates = [],
    templateCategories = [],
    locales = [],
    infoKeys = {},
}: {
    project: ManagedProject;
    tasks?: PaginatedProjectTasks;
    taskSearch?: string;
    availableTemplates?: AvailableTemplateOption[];
    templateCategories?: string[];
    locales?: SupportedLocale[];
    infoKeys?: Record<string, string>;
}) {
    const { t } = useTranslation();
    useProjectListUpdates(`project-tasks.${project.id}`, true, 'project,tasks');
    const hasTaskQuery =
        typeof window !== 'undefined' &&
        (window.location.search.includes('tasks_page=') ||
            window.location.search.includes('task_search='));

    const [section, setSection] = useState<SectionKey>(hasTaskQuery ? 'tasks' : 'presenter');
    const activeGroup =
        sectionGroups.find((group) => group.sections.some((item) => item.key === section)) ?? sectionGroups[0];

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
                                {t("nav.workspace", "Workspace")}</Link>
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
                                {project.published ? t("ui.pages.projects.manage.published", "Published") : t("ui.pages.projects.manage.draft", "Draft")}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <Link
                            href={`/projects/${project.short_name}/dashboard`}
                            className={secondaryBtnClass}
                        >
                            {t("ui.pages.projects.manage.project_analytics", "Project Analytics")}</Link>
                        <Link href={`/projects/${project.short_name}/qa`} className={secondaryBtnClass}>
                            {t("ui.pages.projects.manage.qa_review", "QA Review")}</Link>
                        <Link href={`/projects/${project.short_name}/contribute`} className={primaryBtnClass}>
                            {t("ui.pages.projects.manage.open_presenter", "Open Presenter →")}</Link>
                    </div>
                </div>

                {/* KPI Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                        { label: 'Total Tasks', value: project.tasks_count, sub: 'Imported items' },
                        {
                            label: 'Completed',
                            value: project.completed_tasks_count,
                            sub: `${completionPct}% complete`,
                        },
                        { label: 'Task Runs', value: project.task_runs_count, sub: 'Volunteer answers' },
                        { label: 'Results', value: project.results_count, sub: 'Ready to export' },
                    ].map((stat) => (
                        <div
                            key={stat.label}
                            className="p-5 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-xs"
                        >
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                {t(
                                    stat.label === 'Total Tasks'
                                        ? 'ui.pages.projects.manage.total_tasks'
                                        : stat.label === 'Completed'
                                          ? 'ui.pages.projects.manage.completed'
                                          : stat.label === 'Task Runs'
                                            ? 'ui.pages.projects.manage.task_runs'
                                            : 'ui.pages.projects.manage.results',
                                    stat.label
                                )}
                            </p>
                            <p className="text-3xl font-bold mt-2 tracking-tight">{stat.value}</p>
                            <p className="text-xs text-slate-500 mt-1">{stat.sub}</p>
                        </div>
                    ))}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[var(--theme-surface)] shadow-sm">
                    <nav aria-label={t("ui.pages.projects.manage.project_workspace_areas", "Project workspace areas")} className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200">
                        {sectionGroups.map((group) => {
                            const isActive = activeGroup.key === group.key;

                            return (
                                <button
                                    key={group.key}
                                    type="button"
                                    onClick={() => setSection(group.sections[0].key)}
                                    className={`min-h-20 px-4 py-3.5 flex flex-col justify-start items-start self-stretch text-left transition cursor-pointer ${
                                        isActive
                                            ? 'bg-[#2c1f6d] text-white'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-[#192036]'
                                    }`}
                                >
                                    <span className="block text-sm font-bold">
                                        {t(`ui.projects.manage.group.${group.key}`, group.label)}
                                    </span>
                                    <span className={`hidden sm:block mt-0.5 text-xs ${isActive ? 'text-white/70' : 'text-slate-500'}`}>
                                        {t(`ui.projects.manage.group.${group.key}_description`, group.description)}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>

                    <nav aria-label={`${activeGroup.label} sections`} className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch gap-2 p-3 bg-slate-50/70">
                        {activeGroup.sections.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setSection(item.key)}
                                aria-current={section === item.key ? 'page' : undefined}
                                className={`min-h-10 px-3.5 py-2 inline-flex items-center justify-center sm:justify-start text-center sm:text-left text-xs font-semibold leading-tight transition cursor-pointer ${
                                    section === item.key
                                        ? 'bg-white text-[#2c1f6d] shadow-sm ring-1 ring-slate-200'
                                        : 'text-slate-500 hover:bg-white hover:text-[#192036]'
                                }`}
                            >
                                {item.label(project)}
                            </button>
                        ))}
                    </nav>
                </div>

                <Suspense fallback={<SectionFallback />}>
                    {section === 'presenter' && (
                        <PresenterStudioSection
                            project={project}
                            availableTemplates={availableTemplates}
                            templateCategories={templateCategories}
                            infoKeys={infoKeys}
                            sampleInfos={(tasks?.data ?? []).map((t) => (t.info ?? {}) as Record<string, unknown>)}
                        />
                    )}
                    {section === 'tasks' && (
                        <TasksSection
                            shortName={project.short_name}
                            tasks={tasks}
                            initialTaskSearch={initialTaskSearch}
                        />
                    )}
                    {section === 'import' && <ImportSection shortName={project.short_name} />}
                    {section === 'export' && <ExportSection project={project} />}
                    {section === 'survey' && <SurveySection project={project} />}
                    {section === 'badges' && <BadgesSection project={project} locales={locales} />}
                    {section === 'tour' && <SettingsSection project={project} panel="tour" />}
                    {section === 'settings' && <SettingsSection project={project} panel="general" />}
                    {section === 'htr' && <SettingsSection project={project} panel="htr" />}
                    {section === 'answers' && <SettingsSection project={project} panel="answers" />}
                    {section === 'options' && <SettingsSection project={project} panel="options" />}
                    {section === 'ownership' && <OwnershipSection project={project} />}
                </Suspense>
            </div>
        </AppLayout>
    );
}
