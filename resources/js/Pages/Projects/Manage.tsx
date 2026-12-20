import React, { Suspense, lazy, useState } from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useProjectListUpdates } from '../../hooks/useProjectListUpdates';
import {
    type AvailableTemplateOption,
    type ManagedProject,
    type PaginatedProjectTasks,
    primaryBtnClass,
    secondaryBtnClass,
} from '../../Components/Projects/Manage/types';

const PresenterStudioSection = lazy(() => import('../../Components/Projects/Manage/PresenterStudioSection'));
const TasksSection = lazy(() => import('../../Components/Projects/Manage/TasksSection'));
const ImportSection = lazy(() => import('../../Components/Projects/Manage/ImportSection'));
const ExportSection = lazy(() => import('../../Components/Projects/Manage/ExportSection'));
const SurveySection = lazy(() => import('../../Components/Projects/Manage/SurveySection'));
const SettingsSection = lazy(() => import('../../Components/Projects/Manage/SettingsSection'));
const OwnershipSection = lazy(() => import('../../Components/Projects/Manage/OwnershipSection'));

type SectionKey = 'presenter' | 'tasks' | 'import' | 'export' | 'survey' | 'settings' | 'ownership';

function SectionFallback() {
    return (
        <div className="p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm text-sm text-slate-500">
            Loading section…
        </div>
    );
}

export default function ManageProject({
    project,
    tasks,
    taskSearch: initialTaskSearch = '',
    availableTemplates = [],
    templateCategories = [],
}: {
    project: ManagedProject;
    tasks?: PaginatedProjectTasks;
    taskSearch?: string;
    availableTemplates?: AvailableTemplateOption[];
    templateCategories?: string[];
}) {
    useProjectListUpdates(`project-tasks.${project.id}`, true, 'project,tasks');
    const hasTaskQuery =
        typeof window !== 'undefined' &&
        (window.location.search.includes('tasks_page=') ||
            window.location.search.includes('task_search='));

    const [section, setSection] = useState<SectionKey>(hasTaskQuery ? 'tasks' : 'presenter');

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
                        <Link href={`/projects/${project.short_name}/qa`} className={secondaryBtnClass}>
                            QA Review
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
                            ['tasks', `Tasks & Data (${project.tasks_count})`],
                            ['import', 'Import Tasks'],
                            ['export', 'Export Data'],
                            ['survey', `Survey (${project.survey_responses_count ?? 0})`],
                            ['settings', 'Project Settings'],
                            ['ownership', 'Ownership & Danger'],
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

                <Suspense fallback={<SectionFallback />}>
                    {section === 'presenter' && (
                        <PresenterStudioSection
                            project={project}
                            availableTemplates={availableTemplates}
                            templateCategories={templateCategories}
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
                    {section === 'settings' && <SettingsSection project={project} />}
                    {section === 'ownership' && <OwnershipSection project={project} />}
                </Suspense>
            </div>
        </AppLayout>
    );
}
