import React from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import UserAvatar from '../../../Components/UserAvatar';
import { inputClass, primaryBtnClass, type ManagedProject } from './types';
import { useTranslation } from '../../../hooks/useTranslation';

interface Props {
    project: ManagedProject;
}

export default function OwnershipSection({ project }: Props) {
    const { t } = useTranslation();
    const collaboratorForm = useForm({ email: '' });
    const inviteForm = useForm({ email: '' });

    return (
        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
            {/* Co-Creators & Shared Ownership */}
            <div className="pt-6 border-t border-slate-200 space-y-4 max-w-xl">
                <div>
                    <h3 className="text-base font-bold">{t("ui.components.projects.manage.ownership_section.co_creators_and_shared_ownership", "Co-Creators & Shared Ownership")}</h3>
                    <p className="text-xs text-slate-500">
                        {t("ui.components.projects.manage.ownership_section.add_registered_curators_as_co_creators_co_", "Add registered curators as co-creators. Co-creators can manage presenters, import tasks, export data, edit tour steps, and see this project in their Workspace.")}</p>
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
                        placeholder={t("ui.components.projects.manage.ownership_section.co_creator_museum_org", "co-creator@museum.org")}
                        className={inputClass}
                        required
                    />
                    <button
                        type="submit"
                        disabled={collaboratorForm.processing}
                        className={primaryBtnClass}
                    >
                        {t("ui.components.projects.manage.ownership_section.add_co_creator", "Add Co-Creator")}</button>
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
                                    {t("ui.components.project_translations_editor.remove", "Remove")}</button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Invite-Only Access List */}
            <div className="pt-6 border-t border-slate-200 space-y-4 max-w-xl">
                <div>
                    <h3 className="text-base font-bold">{t("ui.components.projects.manage.ownership_section.invited_contributors", "Invited Contributors")}</h3>
                    <p className="text-xs text-slate-500">
                        {t("ui.components.projects.manage.ownership_section.when_visibility_is_set_to", "When visibility is set to")}<strong>{t("ui.pages.admin.site_settings.invite_only", "Invite-Only")}</strong>{t("ui.components.projects.manage.ownership_section.only_the_project_owner_admins_and_emails_l", ", only the project owner, admins, and emails listed below can access or contribute to this project.")}</p>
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
                        placeholder={t("ui.components.projects.manage.ownership_section.researcher_university_edu", "researcher@university.edu")}
                        className={inputClass}
                        required
                    />
                    <button type="submit" disabled={inviteForm.processing} className={primaryBtnClass}>
                        {t("ui.components.projects.manage.ownership_section.invite", "Invite")}</button>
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
                                    {t("ui.pages.admin.invites.revoke", "Revoke")}</button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Pre-Launch Testing & Clear Test Task Runs */}
            <div className="pt-6 border-t border-amber-200 space-y-3 max-w-xl">
                <h3 className="text-base font-bold text-amber-900">
                    {t("ui.components.projects.manage.ownership_section.pre_launch_testing_and_reset_test_runs", "Pre-Launch Testing & Reset Test Runs")}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                    {t("ui.components.projects.manage.ownership_section.you_can_test_your_project_in", "You can test your project in")}<strong>{t("ui.pages.projects.manage.draft", "Draft")}</strong> {t("ui.components.projects.manage.ownership_section.mode_via_the_contributor_view_before_publi", "mode via the contributor view before publishing. Once you are happy with the presenter and form fields, clear all test task runs and consensus results below to reset every task back to")}<code>{t("ui.components.projects.manage.ownership_section.ongoing", "ongoing")}</code> {t("ui.components.projects.manage.ownership_section.without_deleting_your_imported_tasks", "without deleting your imported tasks.")}</p>
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        href={`/projects/${project.short_name}/contribute`}
                        className="px-4 py-2 bg-white text-[#2c1f6d] border border-[#2c1f6d]/30 text-xs font-semibold hover:bg-indigo-50 transition"
                    >
                        {t("ui.components.projects.manage.ownership_section.preview_and_test_presenter", "Preview & Test Presenter →")}</Link>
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
                        {t("ui.components.projects.manage.ownership_section.clear_test_task_runs", "Clear Test Task Runs (")}{project.task_runs_count})
                    </button>
                </div>
            </div>

            {/* Danger Zone */}
            <div className="pt-6 border-t border-red-200 space-y-3 max-w-xl">
                <h3 className="text-base font-bold text-red-700">{t("ui.components.projects.manage.ownership_section.danger_zone", "Danger Zone")}</h3>
                <p className="text-xs text-slate-600">
                    {t("ui.components.projects.manage.ownership_section.delete_all_tasks_and_their_task_runs_resul", "Delete all tasks (and their task runs/results) for this project, or permanently delete the entire project. This cannot be undone.")}</p>
                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        disabled={project.tasks_count === 0}
                        onClick={() => {
                            if (
                                confirm(
                                    `Delete all ${project.tasks_count} tasks (and their runs/results) from "${project.name}"?`
                                )
                            ) {
                                router.delete(`/projects/${project.short_name}/tasks`, {
                                    preserveScroll: true,
                                });
                            }
                        }}
                        className="px-4 py-2 bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                    >
                        {t("ui.components.projects.manage.ownership_section.delete_all_tasks", "Delete All Tasks (")}{project.tasks_count})
                    </button>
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
                        className="px-4 py-2 bg-red-700 text-white text-xs font-semibold hover:bg-red-800 cursor-pointer transition"
                    >
                        {t("ui.components.projects.manage.ownership_section.delete_project_permanently", "Delete Project Permanently")}</button>
                </div>
            </div>
        </section>
    );
}
