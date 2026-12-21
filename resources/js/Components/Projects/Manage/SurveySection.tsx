import React from 'react';
import { useForm } from '@inertiajs/react';
import {
    type ManagedProject,
    type ProjectSurveyConfig,
    type SurveyQuestionConfig,
    inputClass,
    primaryBtnClass,
    secondaryBtnClass,
} from './types';
import { useTranslation } from '../../../hooks/useTranslation';

export default function SurveySection({ project }: { project: ManagedProject }) {
    const { t } = useTranslation();
    const surveyForm = useForm<ProjectSurveyConfig>({
        enabled: Boolean(project.survey?.enabled),
        title: project.survey?.title ?? 'Volunteer Feedback Survey',
        intro_text:
            project.survey?.intro_text ??
            'Thank you for contributing! Participation in this short survey is completely optional and helps our research team improve the project.',
        milestones: project.survey?.milestones ?? [1, 25, 50, 100, 500],
        questions: project.survey?.questions ?? [
            {
                key: 'experience_rating',
                label: 'How clear were the task instructions?',
                type: 'scale',
                required: true,
            },
            {
                key: 'motivation',
                label: 'What motivated you to take part in this project?',
                type: 'select',
                options: [
                    'Interest in heritage/science',
                    'Classroom / university assignment',
                    'Volunteering / community',
                    'Other',
                ],
                required: false,
            },
            {
                key: 'suggestions',
                label: 'Any suggestions or issues you noticed?',
                type: 'textarea',
                required: false,
            },
        ],
    });

    return (
        <section className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold tracking-tight">{t("ui.components.projects.manage.survey_section.opt_in_volunteer_milestone_survey", "Opt-In Volunteer Milestone Survey")}</h2>
                    <p className="text-sm text-slate-500 mt-0.5">
                        {t("ui.components.projects.manage.survey_section.automatically_prompt_volunteers_with_an_op", "Automatically prompt volunteers with an optional feedback survey after completing 1, 25, 50, 100, or 500 tasks.")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono px-3 py-1.5 bg-slate-50 border border-slate-200">
                        {project.survey_responses_count ?? 0} {t("ui.components.projects.manage.survey_section.responses", "responses")}</span>
                    <a
                        href={`/projects/${project.short_name}/survey/export/csv`}
                        className={primaryBtnClass}
                    >
                        {t("admin.users.export_csv", "Export CSV")}</a>
                    <a
                        href={`/projects/${project.short_name}/survey/export/json`}
                        className={secondaryBtnClass}
                    >
                        {t("admin.users.export_json", "Export JSON")}</a>
                </div>
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    surveyForm.put(`/projects/${project.short_name}/survey`, {
                        preserveScroll: true,
                    });
                }}
                className="space-y-5 max-w-2xl"
            >
                <label className="flex items-center gap-2.5 text-sm font-bold text-[#192036] cursor-pointer">
                    <input
                        type="checkbox"
                        checked={surveyForm.data.enabled}
                        onChange={(e) => surveyForm.setData('enabled', e.target.checked)}
                    />
                    {t("ui.components.projects.manage.survey_section.enable_opt_in_milestone_survey_for_this_pr", "Enable opt-in milestone survey for this project")}</label>

                <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                        {t("ui.components.projects.manage.survey_section.trigger_milestones_tasks_completed", "Trigger Milestones (Tasks Completed)")}</label>
                    <div className="flex flex-wrap gap-2">
                        {[1, 25, 50, 100, 500].map((m) => {
    const { t } = useTranslation();
                            const active = surveyForm.data.milestones.includes(m);
                            return (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => {
                                        const next = active
                                            ? surveyForm.data.milestones.filter((x) => x !== m)
                                            : [...surveyForm.data.milestones, m].sort((a, b) => a - b);
                                        if (next.length > 0) {
                                            surveyForm.setData('milestones', next);
                                        }
                                    }}
                                    className={`px-3.5 py-1.5 text-xs font-mono font-bold border cursor-pointer transition ${
                                        active
                                            ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                            : 'bg-white text-slate-600 border-slate-300 hover:border-[#2c1f6d]'
                                    }`}
                                >
                                    {m} {m === 1 ? t("ui.components.projects.manage.survey_section.task", "task") : t("ui.pages.classrooms.index.tasks", "tasks")}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-semibold mb-1">{t("ui.components.projects.manage.survey_section.survey_title", "Survey Title")}</label>
                    <input
                        type="text"
                        value={surveyForm.data.title}
                        onChange={(e) => surveyForm.setData('title', e.target.value)}
                        className={inputClass}
                        required
                    />
                </div>

                <div>
                    <label className="block text-sm font-semibold mb-1">{t("ui.components.projects.manage.survey_section.intro_consent_note", "Intro / Consent Note")}</label>
                    <textarea
                        rows={2}
                        value={surveyForm.data.intro_text ?? ''}
                        onChange={(e) => surveyForm.setData('intro_text', e.target.value)}
                        className={inputClass}
                    />
                </div>

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#192036]">
                            {t("ui.components.projects.manage.survey_section.survey_questions", "Survey Questions (")}{surveyForm.data.questions.length})
                        </h3>
                        <button
                            type="button"
                            onClick={() =>
                                surveyForm.setData('questions', [
                                    ...surveyForm.data.questions,
                                    {
                                        key: `q_${surveyForm.data.questions.length + 1}`,
                                        label: 'New question',
                                        type: 'text',
                                        required: false,
                                    },
                                ])
                            }
                            className={secondaryBtnClass}
                        >
                            {t("ui.components.projects.manage.survey_section.add_question", "+ Add Question")}</button>
                    </div>

                    {surveyForm.data.questions.map((q, idx) => (
                        <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 space-y-2">
                            <div className="grid grid-cols-12 gap-2 items-center">
                                <input
                                    type="text"
                                    value={q.label}
                                    onChange={(e) => {
                                        const next = [...surveyForm.data.questions];
                                        next[idx] = { ...q, label: e.target.value };
                                        surveyForm.setData('questions', next);
                                    }}
                                    placeholder={t("ui.components.projects.manage.survey_section.question_prompt", "Question prompt")}
                                    className="col-span-6 px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                                />
                                <select
                                    value={q.type}
                                    onChange={(e) => {
                                        const next = [...surveyForm.data.questions];
                                        const nextType = e.target.value as SurveyQuestionConfig['type'];
                                        next[idx] = {
                                            ...q,
                                            type: nextType,
                                            options:
                                                (nextType === 'select' || nextType === 'radio') &&
                                                (!q.options || q.options.length === 0)
                                                    ? ['Option 1', 'Option 2']
                                                    : q.options,
                                        };
                                        surveyForm.setData('questions', next);
                                    }}
                                    className="col-span-3 px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                                >
                                    <option value="text">{t("ui.components.projects.manage.survey_section.short_text", "Short Text")}</option>
                                    <option value="textarea">{t("ui.components.projects.manage.survey_section.long_text", "Long Text")}</option>
                                    <option value="scale">{t("ui.components.projects.manage.survey_section.1_5_rating_scale", "1–5 Rating Scale")}</option>
                                    <option value="select">{t("studio.field_type.select", "Select Dropdown")}</option>
                                    <option value="radio">{t("studio.field_type.radio", "Radio Buttons")}</option>
                                </select>
                                <label className="col-span-2 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(q.required)}
                                        onChange={(e) => {
                                            const next = [...surveyForm.data.questions];
                                            next[idx] = { ...q, required: e.target.checked };
                                            surveyForm.setData('questions', next);
                                        }}
                                    />
                                    {t("ui.components.projects.manage.survey_section.req", "Req")}</label>
                                <button
                                    type="button"
                                    onClick={() =>
                                        surveyForm.setData(
                                            'questions',
                                            surveyForm.data.questions.filter((_, i) => i !== idx)
                                        )
                                    }
                                    className="col-span-1 text-red-600 font-bold text-xs cursor-pointer"
                                    title={t("ui.components.projects.manage.survey_section.remove_question", "Remove question")}
                                >
                                    ×
                                </button>
                            </div>

                            {(q.type === 'select' || q.type === 'radio') && (
                                <input
                                    type="text"
                                    value={(q.options ?? []).join(', ')}
                                    onChange={(e) => {
                                        const next = [...surveyForm.data.questions];
                                        next[idx] = {
                                            ...q,
                                            options: e.target.value
                                                .split(',')
                                                .map((s) => s.trim())
                                                .filter(Boolean),
                                        };
                                        surveyForm.setData('questions', next);
                                    }}
                                    placeholder={t("ui.components.projects.manage.survey_section.comma_separated_choices_e_g_yes_no_unsure", "Comma-separated choices (e.g. Yes, No, Unsure)")}
                                    className="w-full px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                                />
                            )}
                        </div>
                    ))}
                </div>

                <button type="submit" disabled={surveyForm.processing} className={primaryBtnClass}>
                    {surveyForm.processing ? t("admin.common.saving", "Saving…") : t("ui.components.projects.manage.survey_section.save_survey_settings", "Save Survey Settings")}
                </button>
            </form>
        </section>
    );
}
