import React from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import UserAvatar from '../../Components/UserAvatar';
import { useTranslation } from '../../hooks/useTranslation';

interface RosterEntry {
    id: number;
    name: string;
    email: string;
    avatar_url?: string | null;
    completed_tasks: number;
    target_tasks: number;
    pct: number;
    goal_met: boolean;
}

export default function ClassroomShow({
    classroom,
    isOwner,
    roster,
}: {
    classroom: {
        id: number;
        name: string;
        institution: string | null;
        join_code: string;
        target_tasks: number;
        project: { id: number; name: string; short_name: string };
    };
    isOwner: boolean;
    roster: RosterEntry[];
}) {
    const { t } = useTranslation();
    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            {classroom.institution || 'Classroom Cohort'}
                        </p>
                        <h1 className="text-2xl font-bold text-[#192036] mt-0.5">{classroom.name}</h1>
                        <p className="text-sm text-slate-600 mt-1">
                            {t("ui.pages.classrooms.show.assigned_project", "Assigned Project:")}{' '}
                            <Link
                                href={`/projects/${classroom.project.short_name}/contribute`}
                                className="font-semibold text-[#2c1f6d] underline"
                            >
                                {classroom.project.name} →
                            </Link>
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-2 bg-[#eef4f6] border border-slate-200 text-xs font-mono">
                            {t("ui.pages.classrooms.show.join_code", "Join Code:")}<strong className="text-[#2c1f6d]">{classroom.join_code}</strong>
                        </span>
                        {isOwner && (
                            <a
                                href={`/classrooms/${classroom.id}/export`}
                                className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] transition"
                            >
                                {t("admin.users.export_csv", "Export CSV")}</a>
                        )}
                    </div>
                </div>

                <div className="bg-white border border-slate-200 shadow-xs overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="py-3 px-4">{t("ui.pages.classrooms.show.student", "Student")}</th>
                                <th className="py-3 px-4">{t("ui.pages.classrooms.show.progress", "Progress")}</th>
                                <th className="py-3 px-4">{t("ui.pages.analytics.tasks", "Tasks")}</th>
                                <th className="py-3 px-4">{t("admin.users.status", "Status")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {roster.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                                        {t("ui.pages.classrooms.show.no_students_have_joined_yet_share_join_cod", "No students have joined yet. Share join code")}{' '}
                                        <strong className="font-mono">{classroom.join_code}</strong>.
                                    </td>
                                </tr>
                            ) : (
                                roster.map((s) => (
                                    <tr key={s.id} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-4">
                                            <div className="flex items-center gap-2.5">
                                                <UserAvatar src={s.avatar_url} name={s.name} size="xs" expandable />
                                                <div>
                                                    <div className="font-semibold text-xs">{s.name}</div>
                                                    {isOwner && (
                                                        <div className="text-[11px] text-slate-500">{s.email}</div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 w-48">
                                            <div className="h-2 bg-slate-100 overflow-hidden">
                                                <div
                                                    className="h-full bg-[#2c1f6d]"
                                                    style={{ width: `${s.pct}%` }}
                                                />
                                            </div>
                                        </td>
                                        <td className="py-3 px-4 font-mono text-xs">
                                            {s.completed_tasks} / {s.target_tasks}
                                        </td>
                                        <td className="py-3 px-4">
                                            <span
                                                className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                                                    s.goal_met
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                                }`}
                                            >
                                                {s.goal_met ? t("ui.pages.classrooms.show.goal_met", "Goal Met") : t("ui.pages.classrooms.show.in_progress", "In Progress")}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
