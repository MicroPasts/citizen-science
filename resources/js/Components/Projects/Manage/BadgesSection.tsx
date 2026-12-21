import React from 'react';
import { useForm } from '@inertiajs/react';
import BadgeIcon from '../../BadgeIcon';
import type { SupportedLocale } from '../../../hooks/useTranslation';
import { inputClass, primaryBtnClass, secondaryBtnClass, type ManagedProject, type ProjectBadge, type ProjectBadgeTranslationFields } from './types';
import { useTranslation } from '../../../hooks/useTranslation';

function BadgeForm({ project, badge, locales }: { project: ManagedProject; badge?: ProjectBadge; locales: SupportedLocale[] }) {
    const { t } = useTranslation();
    const prefix = badge ? `project-badge-${badge.id}` : 'new-project-badge';
    const form = useForm({
        slug: badge?.slug.replace(`${project.short_name}-`, '') ?? '',
        name: badge?.name ?? '',
        description: badge?.description ?? '',
        criteria: badge?.criteria ?? '',
        icon: badge?.icon ?? '',
        award_mode: badge && badge.threshold_runs > 0 ? 'automatic' : 'manual',
        threshold_runs: badge?.threshold_runs ? String(badge.threshold_runs) : '',
        translations: badge?.translations ?? {} as Record<string, ProjectBadgeTranslationFields>,
    });

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (badge) {
            form.patch(`/projects/${project.short_name}/badges/${badge.id}`, { preserveScroll: true });
        } else {
            form.post(`/projects/${project.short_name}/badges`, {
                preserveScroll: true,
                onSuccess: () => form.reset(),
            });
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            {!badge && (
                <div>
                    <label htmlFor={`${prefix}-slug`} className="block text-sm font-semibold">
                        {t("ui.components.projects.manage.badges_section.badge_identifier", "Badge identifier")}</label>
                    <input
                        id={`${prefix}-slug`}
                        className={inputClass}
                        value={form.data.slug}
                        onChange={(event) => form.setData('slug', event.target.value)}
                        placeholder={t("ui.components.projects.manage.badges_section.participant", "participant")}
                        maxLength={100}
                        required
                    />
                    <p className="text-xs text-slate-500">
                        {t("ui.components.projects.manage.badges_section.lowercase_letters_numbers_and_hyphens_the_", "Lowercase letters, numbers and hyphens. The project name is added automatically.")}</p>
                    {form.errors.slug && <p role="alert" className="text-sm text-red-700">{form.errors.slug}</p>}
                </div>
            )}
            <div>
                <label htmlFor={`${prefix}-name`} className="block text-sm font-semibold">{t("ui.components.projects.manage.badges_section.badge_name", "Badge name")}</label>
                <input id={`${prefix}-name`} className={inputClass} value={form.data.name} onChange={(event) => form.setData('name', event.target.value)} maxLength={255} required />
                {form.errors.name && <p role="alert" className="text-sm text-red-700">{form.errors.name}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-description`} className="block text-sm font-semibold">{t("badge.admin.description", "Description")}</label>
                <textarea id={`${prefix}-description`} className={inputClass} value={form.data.description} onChange={(event) => form.setData('description', event.target.value)} maxLength={5000} required />
                {form.errors.description && <p role="alert" className="text-sm text-red-700">{form.errors.description}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-criteria`} className="block text-sm font-semibold">{t("badge.admin.criteria", "Award criteria")}</label>
                <textarea id={`${prefix}-criteria`} className={inputClass} value={form.data.criteria} onChange={(event) => form.setData('criteria', event.target.value)} maxLength={5000} required />
                <p className="text-xs text-slate-500">{t("ui.components.projects.manage.badges_section.explain_in_plain_language_what_the_recipie", "Explain in plain language what the recipient did to earn this badge.")}</p>
                {form.errors.criteria && <p role="alert" className="text-sm text-red-700">{form.errors.criteria}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-icon`} className="block text-sm font-semibold">{t("badge.admin.image", "Image path or URL (optional)")}</label>
                <input id={`${prefix}-icon`} className={inputClass} value={form.data.icon} onChange={(event) => form.setData('icon', event.target.value)} maxLength={255} placeholder="/images/badge.svg or https://example.org/badge.png" />
                {form.errors.icon && <p role="alert" className="text-sm text-red-700">{form.errors.icon}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-mode`} className="block text-sm font-semibold">{t("badge.admin.method", "Award method")}</label>
                <select id={`${prefix}-mode`} className={inputClass} value={form.data.award_mode} onChange={(event) => form.setData('award_mode', event.target.value)}>
                    <option value="manual">{t("ui.components.projects.manage.badges_section.award_manually", "Award manually")}</option>
                    <option value="automatic">{t("badge.admin.automatic", "Automatic contribution milestone")}</option>
                </select>
                {form.errors.award_mode && <p role="alert" className="text-sm text-red-700">{form.errors.award_mode}</p>}
            </div>
            {form.data.award_mode === 'automatic' && (
                <div>
                    <label htmlFor={`${prefix}-threshold`} className="block text-sm font-semibold">{t("ui.components.projects.manage.badges_section.minimum_contributions_to_this_project", "Minimum contributions to this project")}</label>
                    <input id={`${prefix}-threshold`} type="number" min="1" max="2147483647" className={inputClass} value={form.data.threshold_runs} onChange={(event) => form.setData('threshold_runs', event.target.value)} required />
                    <p className="text-xs text-slate-500">{t("ui.components.projects.manage.badges_section.use_1_for_a_participation_badge_calibratio", "Use 1 for a participation badge. Calibration runs are not counted.")}</p>
                    {form.errors.threshold_runs && <p role="alert" className="text-sm text-red-700">{form.errors.threshold_runs}</p>}
                </div>
            )}
            <fieldset className="border border-slate-300 p-4 space-y-3">
                <legend className="font-semibold">{t("badge.admin.translations", "Translations")}</legend>
                <p className="text-xs text-slate-500">
                    {t("ui.components.projects.manage.badges_section.leave_fields_blank_to_use_built_in_transla", "Leave fields blank to use built-in translations where available, or the original text. Hosted verification uses the original badge text.")}</p>
                {locales.map((locale) => {
                    const fields = form.data.translations[locale.code] ?? {};
                    const hasErrors = Object.keys(form.errors).some((key) => key.startsWith(`translations.${locale.code}.`));
                    const update = (field: keyof ProjectBadgeTranslationFields, value: string) => form.setData('translations', {
                        ...form.data.translations,
                        [locale.code]: { ...fields, [field]: value },
                    });

                    return (
                        <details key={locale.code} open={hasErrors || undefined} className="border border-slate-200 p-3">
                            <summary className="cursor-pointer font-semibold text-sm">{locale.native} ({locale.code.toUpperCase()})</summary>
                            <div className="space-y-3 mt-3" dir={locale.dir}>
                                {(['name', 'description', 'criteria'] as const).map((field) => {
    const { t } = useTranslation();
                                    const id = `${prefix}-${locale.code}-${field}`;
                                    const error = Object.entries(form.errors).find(([key]) => key === `translations.${locale.code}.${field}`)?.[1];

                                    return (
                                        <div key={field}>
                                            <label htmlFor={id} className="block text-sm font-semibold">
                                                {field === 'criteria' ? t("badge.admin.criteria", "Award criteria") : field[0].toUpperCase() + field.slice(1)}
                                            </label>
                                            {field === 'name'
                                                ? <input id={id} className={inputClass} value={fields[field] ?? ''} maxLength={255} onChange={(event) => update(field, event.target.value)} />
                                                : <textarea id={id} className={inputClass} value={fields[field] ?? ''} maxLength={5000} onChange={(event) => update(field, event.target.value)} />}
                                            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                                        </div>
                                    );
                                })}
                            </div>
                        </details>
                    );
                })}
                {form.errors.translations && <p role="alert" className="text-sm text-red-700">{form.errors.translations}</p>}
            </fieldset>
            <button type="submit" className={primaryBtnClass} disabled={form.processing}>
                {badge ? t("badge.admin.save", "Save badge") : t("ui.components.projects.manage.badges_section.create_project_badge", "Create project badge")}
            </button>
        </form>
    );
}

function AwardForm({ project, badge }: { project: ManagedProject; badge: ProjectBadge }) {
    const { t } = useTranslation();
    const form = useForm({ email: '' });
    const id = `award-project-badge-${badge.id}`;

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/projects/${project.short_name}/badges/${badge.id}/awards`, {
                    preserveScroll: true,
                    onSuccess: () => form.reset(),
                });
            }}
            className="flex flex-wrap items-end gap-3"
        >
            <div className="grow">
                <label htmlFor={id} className="block text-sm font-semibold">{t("badge.admin.award_email", "Award to a user by email")}</label>
                <input id={id} type="email" className={inputClass} value={form.data.email} onChange={(event) => form.setData('email', event.target.value)} maxLength={255} required />
                {form.errors.email && <p role="alert" className="text-sm text-red-700">{form.errors.email}</p>}
            </div>
            <button type="submit" className={secondaryBtnClass} disabled={form.processing}>{t("badge.admin.award", "Award badge")}</button>
        </form>
    );
}

export default function BadgesSection({ project, locales }: { project: ManagedProject; locales: SupportedLocale[] }) {
    const { t } = useTranslation();
    const badges = project.badges ?? [];

    return (
        <div className="space-y-6">
            <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-3">
                <h2 className="text-xl font-bold">{t("menu.admin_badges", "Open Badges")}</h2>
                <p className="text-sm text-slate-600">
                    {t("ui.components.projects.manage.badges_section.issue_verifiable_open_badges_for_participa", "Issue verifiable Open Badges for participation in this project or for completing a set number of tasks. Automatic milestones are checked after each authenticated contribution.")}</p>
            </section>
            <details className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm">
                <summary className="cursor-pointer font-bold text-lg">{t("ui.components.projects.manage.badges_section.create_a_project_badge", "Create a project badge")}</summary>
                <div className="mt-5"><BadgeForm project={project} locales={locales} /></div>
            </details>
            <section className="space-y-4">
                {badges.length === 0 && (
                    <p className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] text-sm text-slate-500">
                        {t("ui.components.projects.manage.badges_section.no_project_badges_yet", "No project badges yet.")}</p>
                )}
                {badges.map((badge) => (
                    <article key={badge.id} className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                        <div className="flex items-center gap-4">
                            <BadgeIcon icon={badge.icon} name={badge.name} />
                            <div>
                                <h3 className="text-lg font-bold">{badge.name}</h3>
                                <p className="text-sm text-slate-500">
                                    {t("ui.components.projects.manage.badges_section.awards", "Awards:")}{badge.assertions_count} · {badge.threshold_runs > 0 ? `${badge.threshold_runs} project contribution${badge.threshold_runs === 1 ? '' : 's'}` : t("badge.admin.manual_award", "Manual award")}
                                </p>
                            </div>
                        </div>
                        <p className="text-sm">{badge.description}</p>
                        <details>
                            <summary className="cursor-pointer font-semibold">{t("badge.admin.edit", "Edit badge")}</summary>
                            <div className="mt-4"><BadgeForm project={project} badge={badge} locales={locales} /></div>
                        </details>
                        <AwardForm project={project} badge={badge} />
                    </article>
                ))}
            </section>
        </div>
    );
}
