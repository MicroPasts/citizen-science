import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import Pagination, { type Paginated } from '../../Components/Pagination';
import { useTranslation } from '../../hooks/useTranslation';

interface ClassroomItem {
    id: number;
    name: string;
    institution: string | null;
    join_code: string;
    target_tasks: number;
    members_count: number;
    project?: { id: number; name: string; short_name: string } | null;
}

export default function ClassroomsIndex({
    ownedClassrooms: ownedProp,
    joinedClassrooms: joinedProp,
    projects,
}: {
    ownedClassrooms: Paginated<ClassroomItem> | ClassroomItem[];
    joinedClassrooms: Paginated<ClassroomItem> | ClassroomItem[];
    projects: { id: number; name: string; short_name: string }[];
}) {
    const { t } = useTranslation();
    const ownedClassrooms = Array.isArray(ownedProp) ? ownedProp : ownedProp.data;
    const ownedPagination = Array.isArray(ownedProp) ? null : ownedProp;
    const joinedClassrooms = Array.isArray(joinedProp) ? joinedProp : joinedProp.data;
    const joinedPagination = Array.isArray(joinedProp) ? null : joinedProp;
    const createForm = useForm({
        project_id: projects[0]?.id ?? '',
        name: '',
        institution: '',
        target_tasks: 10,
    });

    const joinForm = useForm({ join_code: '' });

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        {t("ui.pages.classrooms.index.education_and_service_learning", "Education & Service-Learning")}</p>
                    <h1 className="text-2xl font-bold text-[#192036] mt-1">
                        {t("ui.pages.classrooms.index.classrooms_and_student_cohorts", "Classrooms & Student Cohorts")}</h1>
                    <p className="text-sm text-slate-600 mt-1">
                        {t("ui.pages.classrooms.index.assign_a_citizen_science_project_to_a_univ", "Assign a citizen science project to a university seminar or school cohort, track student task progress, and export participation CSVs.")}</p>
                </div>

                <div className="grid md:grid-cols-2 gap-6">
                    {/* Join a Classroom */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            joinForm.post('/classrooms/join');
                        }}
                        className="p-6 bg-white border border-slate-200 shadow-xs space-y-4"
                    >
                        <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.classrooms.index.join_a_classroom", "Join a Classroom")}</h2>
                        <p className="text-xs text-slate-500">
                            {t("ui.pages.classrooms.index.enter_the_8_character_join_code_provided_b", "Enter the 8-character join code provided by your lecturer or project coordinator.")}</p>
                        <input
                            type="text"
                            value={joinForm.data.join_code}
                            onChange={(e) => joinForm.setData('join_code', e.target.value.toUpperCase())}
                            placeholder={t('ui.placeholders.classroom_code', 'e.g. A7K9P2QX')}
                            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white font-mono text-sm uppercase tracking-widest"
                            required
                        />
                        {joinForm.errors.join_code && (
                            <p className="text-xs text-red-600">{joinForm.errors.join_code}</p>
                        )}
                        <button
                            type="submit"
                            disabled={joinForm.processing}
                            className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                        >
                            {t("ui.pages.classrooms.index.join_cohort", "Join Cohort")}</button>
                    </form>

                    {/* Create a Classroom */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            createForm.post('/classrooms');
                        }}
                        className="p-6 bg-white border border-slate-200 shadow-xs space-y-3"
                    >
                        <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.classrooms.index.create_a_classroom", "Create a Classroom")}</h2>
                        <input
                            type="text"
                            value={createForm.data.name}
                            onChange={(e) => createForm.setData('name', e.target.value)}
                            placeholder={t("ui.pages.classrooms.index.cohort_name_e_g_arcl0012_digital_heritage", "Cohort name (e.g. ARCL0012 Digital Heritage)")}
                            className="w-full px-3 py-2 border border-slate-300 bg-white text-sm"
                            required
                        />
                        <input
                            type="text"
                            value={createForm.data.institution}
                            onChange={(e) => createForm.setData('institution', e.target.value)}
                            placeholder={t("ui.pages.classrooms.index.institution_e_g_ucl_institute_of_archaeolo", "Institution (e.g. UCL Institute of Archaeology)")}
                            className="w-full px-3 py-2 border border-slate-300 bg-white text-sm"
                        />
                        <div className="grid grid-cols-3 gap-2">
                            <select
                                value={createForm.data.project_id}
                                onChange={(e) => createForm.setData('project_id', Number(e.target.value))}
                                className="col-span-2 px-3 py-2 border border-slate-300 bg-white text-xs"
                                required
                            >
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                            <input
                                type="number"
                                min={1}
                                max={1000}
                                value={createForm.data.target_tasks}
                                onChange={(e) => createForm.setData('target_tasks', Number(e.target.value))}
                                placeholder={t("ui.pages.classrooms.index.target", "Target")}
                                title={t("ui.pages.classrooms.index.target_tasks_per_student", "Target tasks per student")}
                                className="px-3 py-2 border border-slate-300 bg-white text-xs font-mono"
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={createForm.processing}
                            className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                        >
                            {t("ui.pages.classrooms.index.create_classroom", "Create Classroom")}</button>
                    </form>
                </div>

                {ownedClassrooms.length > 0 && (
                    <div className="bg-white border border-slate-200 shadow-xs p-6 space-y-3">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-[#192036]">
                            {t("ui.pages.classrooms.index.classrooms_you_manage", "Classrooms You Manage")}</h2>
                        <div className="grid sm:grid-cols-2 gap-4">
                            {ownedClassrooms.map((c) => (
                                <Link
                                    key={c.id}
                                    href={`/classrooms/${c.id}`}
                                    className="p-4 border border-slate-200 hover:border-[#2c1f6d] transition block space-y-1"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-bold text-sm text-[#192036]">{c.name}</span>
                                        <span className="font-mono text-xs px-2 py-0.5 bg-[#eef4f6] text-[#2c1f6d] border border-slate-200">
                                            {c.join_code}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        {c.project?.name} · {c.members_count} {t("ui.pages.classrooms.index.students_goal", "students · Goal:")}{c.target_tasks} {t("ui.pages.classrooms.index.tasks", "tasks")}</p>
                                </Link>
                            ))}
                        </div>
                        {ownedPagination && (
                            <Pagination
                                links={ownedPagination.links}
                                from={ownedPagination.from}
                                to={ownedPagination.to}
                                total={ownedPagination.total}
                                lastPage={ownedPagination.last_page}
                            />
                        )}
                    </div>
                )}

                {joinedClassrooms.length > 0 && (
                    <div className="bg-white border border-slate-200 shadow-xs p-6 space-y-3">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-[#192036]">
                            {t("ui.pages.classrooms.index.classrooms_you_joined", "Classrooms You Joined")}</h2>
                        <div className="grid sm:grid-cols-2 gap-4">
                            {joinedClassrooms.map((c) => (
                                <Link
                                    key={c.id}
                                    href={`/classrooms/${c.id}`}
                                    className="p-4 border border-slate-200 hover:border-[#2c1f6d] transition block space-y-1"
                                >
                                    <span className="font-bold text-sm text-[#192036]">{c.name}</span>
                                    <p className="text-xs text-slate-500">
                                        {c.project?.name} {t("ui.pages.classrooms.index.target_2", "· Target:")}{c.target_tasks} {t("ui.pages.classrooms.index.tasks", "tasks")}</p>
                                </Link>
                            ))}
                        </div>
                        {joinedPagination && (
                            <Pagination
                                links={joinedPagination.links}
                                from={joinedPagination.from}
                                to={joinedPagination.to}
                                total={joinedPagination.total}
                                lastPage={joinedPagination.last_page}
                            />
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
