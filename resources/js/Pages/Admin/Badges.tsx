import React from 'react';
import { router, useForm } from '@inertiajs/react';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import BadgeIcon from '../../Components/BadgeIcon';
import AppLayout from '../../Layouts/AppLayout';
import { useTranslation, type SupportedLocale } from '../../hooks/useTranslation';

type TranslationFields = { name?: string | null; description?: string | null; criteria?: string | null };
type BadgeTranslations = Record<string, TranslationFields>;

interface Badge {
    id: number;
    slug: string;
    name: string;
    description: string;
    criteria: string;
    icon: string | null;
    threshold_runs: number;
    rule_type: string;
    template_category: string | null;
    template_slugs: string[] | null;
    translations: BadgeTranslations | null;
    assertions_count: number;
}

interface Template {
    slug: string;
    name: string;
    category: string;
}

const fieldClass = 'w-full border border-slate-300 px-3 py-2 text-sm';
const buttonClass = 'px-4 py-2 text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] disabled:opacity-50 cursor-pointer';

function BadgeForm({ badge, templates, locales }: { badge?: Badge; templates: Template[]; locales: SupportedLocale[] }) {
    const { t } = useTranslation();
    const form = useForm({
        slug: badge?.slug ?? '',
        name: badge?.name ?? '',
        description: badge?.description ?? '',
        criteria: badge?.criteria ?? '',
        icon: badge?.icon ?? '',
        award_mode: badge && badge.threshold_runs > 0 ? 'automatic' : 'manual',
        threshold_runs: badge && badge.threshold_runs > 0 ? String(badge.threshold_runs) : '',
        rule_type: badge?.rule_type ?? 'contributions',
        template_category: badge?.template_category ?? '',
        template_slugs: badge?.template_slugs ?? [] as string[],
        translations: badge?.translations ?? {} as BadgeTranslations,
    });
    const categories = [...new Set(templates.map(template => template.category))].sort();
    const selectedTemplates = form.data.template_slugs.filter(slug => !templates.some(template => template.slug === slug));
    const prefix = badge ? `badge-${badge.id}` : 'new-badge';
    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (badge) {
            form.patch(`/admin/badges/${badge.id}`, { preserveScroll: true });
        } else {
            form.post('/admin/badges', { preserveScroll: true, onSuccess: () => form.reset() });
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            {!badge && <div>
                <label htmlFor={`${prefix}-slug`} className="block text-sm font-semibold">{t('badge.admin.slug', 'Slug')}</label>
                <input id={`${prefix}-slug`} className={fieldClass} value={form.data.slug} onChange={event => form.setData('slug', event.target.value)} required maxLength={100} />
                <p className="text-xs text-slate-500">{t('badge.admin.slug_help', 'Lowercase letters, numbers and hyphens; cannot be changed later.')}</p>
                {form.errors.slug && <p role="alert" className="text-sm text-red-700">{form.errors.slug}</p>}
            </div>}
            {badge && <p className="text-xs text-slate-500">{t('badge.admin.permanent_slug', 'Permanent slug')}: <code>{badge.slug}</code></p>}
            <div>
                <label htmlFor={`${prefix}-name`} className="block text-sm font-semibold">{t('badge.admin.name', 'Name')}</label>
                <input id={`${prefix}-name`} className={fieldClass} value={form.data.name} onChange={event => form.setData('name', event.target.value)} required maxLength={255} />
                {form.errors.name && <p role="alert" className="text-sm text-red-700">{form.errors.name}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-description`} className="block text-sm font-semibold">{t('badge.admin.description', 'Description')}</label>
                <textarea id={`${prefix}-description`} className={fieldClass} value={form.data.description} onChange={event => form.setData('description', event.target.value)} required maxLength={5000} />
                {form.errors.description && <p role="alert" className="text-sm text-red-700">{form.errors.description}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-criteria`} className="block text-sm font-semibold">{t('badge.admin.criteria', 'Award criteria')}</label>
                <textarea id={`${prefix}-criteria`} className={fieldClass} value={form.data.criteria} onChange={event => form.setData('criteria', event.target.value)} required maxLength={5000} />
                {form.errors.criteria && <p role="alert" className="text-sm text-red-700">{form.errors.criteria}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-icon`} className="block text-sm font-semibold">{t('badge.admin.image', 'Image path or URL (optional)')}</label>
                <input id={`${prefix}-icon`} className={fieldClass} value={form.data.icon} onChange={event => form.setData('icon', event.target.value)} maxLength={255} placeholder="/images/badge.svg or https://example.org/badge.png" />
                {form.errors.icon && <p role="alert" className="text-sm text-red-700">{form.errors.icon}</p>}
            </div>
            <div>
                <label htmlFor={`${prefix}-mode`} className="block text-sm font-semibold">{t('badge.admin.method', 'Award method')}</label>
                <select id={`${prefix}-mode`} className={fieldClass} value={form.data.award_mode} onChange={event => form.setData('award_mode', event.target.value)}>
                    <option value="manual">{t('badge.admin.manual_award', 'Manual award')}</option>
                    <option value="automatic">{t('badge.admin.automatic', 'Automatic contribution milestone')}</option>
                </select>
                {form.errors.award_mode && <p role="alert" className="text-sm text-red-700">{form.errors.award_mode}</p>}
            </div>
            {form.data.award_mode === 'automatic' && <>
                <div>
                    <label htmlFor={`${prefix}-rule`} className="block text-sm font-semibold">{t('badge.admin.count', 'What to count')}</label>
                    <select id={`${prefix}-rule`} className={fieldClass} value={form.data.rule_type} onChange={event => form.setData('rule_type', event.target.value)}>
                        <option value="contributions">{t('badge.admin.all_contributions', 'All contributions')}</option>
                        <option value="template_category">{t('badge.admin.category_contributions', 'Contributions in a template category')}</option>
                        <option value="selected_templates">{t('badge.admin.selected_contributions', 'Contributions using selected templates')}</option>
                        <option value="distinct_templates">{t('badge.admin.distinct_templates', 'Distinct templates used')}</option>
                        <option value="distinct_categories">{t('badge.admin.distinct_categories', 'Distinct template categories used')}</option>
                    </select>
                    {form.errors.rule_type && <p role="alert" className="text-sm text-red-700">{form.errors.rule_type}</p>}
                </div>
                {form.data.rule_type === 'template_category' && <div>
                    <label htmlFor={`${prefix}-category`} className="block text-sm font-semibold">{t('badge.admin.category', 'Template category')}</label>
                    <select id={`${prefix}-category`} className={fieldClass} value={form.data.template_category} onChange={event => form.setData('template_category', event.target.value)} required>
                        <option value="">{t('badge.admin.select_category', 'Select a category')}</option>
                        {form.data.template_category && !categories.includes(form.data.template_category) && <option value={form.data.template_category}>{form.data.template_category} ({t('badge.admin.unavailable', 'unavailable')})</option>}
                        {categories.map(category => <option key={category} value={category}>{category}</option>)}
                    </select>
                    {form.errors.template_category && <p role="alert" className="text-sm text-red-700">{form.errors.template_category}</p>}
                </div>}
                {form.data.rule_type === 'selected_templates' && <fieldset className="space-y-2">
                    <legend className="text-sm font-semibold">{t('badge.admin.templates', 'Templates')}</legend>
                    <div className="max-h-56 overflow-y-auto border border-slate-300 p-3 grid sm:grid-cols-2 gap-2">
                        {templates.map(template => <label key={template.slug} className="flex items-start gap-2 text-sm">
                            <input type="checkbox" checked={form.data.template_slugs.includes(template.slug)} onChange={event => form.setData('template_slugs', event.target.checked ? [...form.data.template_slugs, template.slug] : form.data.template_slugs.filter(slug => slug !== template.slug))} />
                            <span>{template.name} <span className="text-xs text-slate-500">({template.category})</span></span>
                        </label>)}
                        {selectedTemplates.map(slug => <label key={slug} className="flex items-start gap-2 text-sm">
                            <input type="checkbox" checked onChange={() => form.setData('template_slugs', form.data.template_slugs.filter(value => value !== slug))} />
                            <span>{slug} ({t('badge.admin.unavailable', 'unavailable')})</span>
                        </label>)}
                    </div>
                    {(form.errors.template_slugs || Object.entries(form.errors).some(([key]) => key.startsWith('template_slugs.'))) && <p role="alert" className="text-sm text-red-700">{form.errors.template_slugs || t('badge.admin.templates_unavailable', 'One or more selected templates are unavailable.')}</p>}
                </fieldset>}
                <div>
                    <label htmlFor={`${prefix}-threshold`} className="block text-sm font-semibold">{form.data.rule_type === 'distinct_templates' ? t('badge.admin.minimum_templates', 'Minimum distinct templates') : form.data.rule_type === 'distinct_categories' ? t('badge.admin.minimum_categories', 'Minimum distinct categories') : t('badge.admin.minimum_contributions', 'Minimum contributions')}</label>
                    <input id={`${prefix}-threshold`} type="number" min="1" max="2147483647" className={fieldClass} value={form.data.threshold_runs} onChange={event => form.setData('threshold_runs', event.target.value)} required />
                    {form.errors.threshold_runs && <p role="alert" className="text-sm text-red-700">{form.errors.threshold_runs}</p>}
                </div>
                {form.data.rule_type !== 'contributions' && <p className="text-xs text-slate-500">{t('badge.admin.tracking_help', 'Only submissions recorded after template tracking is enabled count. The template and category are saved at submission time.')}</p>}
            </>}
            <fieldset className="border border-slate-300 p-4 space-y-3">
                <legend className="font-semibold">{t('badge.admin.translations', 'Translations')}</legend>
                <p className="text-xs text-slate-500">{t('badge.admin.translation_help', 'Leave fields blank to use built-in translations where available, or the original text. Hosted verification uses the original text.')}</p>
                {Object.keys(form.errors).some(key => key.startsWith('translations.')) && <p role="alert" className="text-sm text-red-700">{t('badge.admin.translation_errors', 'Check the highlighted translation fields.')}</p>}
                {locales.map(locale => {
                    const fields = form.data.translations[locale.code] ?? {};
                    const hasErrors = Object.keys(form.errors).some(key => key.startsWith(`translations.${locale.code}.`));
                    const update = (field: keyof TranslationFields, value: string) => form.setData('translations', {
                        ...form.data.translations,
                        [locale.code]: { ...fields, [field]: value },
                    });
                    return <details key={locale.code} open={hasErrors || undefined} className="border border-slate-200 p-3">
                        <summary className="cursor-pointer font-semibold text-sm">{locale.native} ({locale.code.toUpperCase()})</summary>
                        <div className="space-y-3 mt-3" dir={locale.dir}>
                            {(['name', 'description', 'criteria'] as const).map(field => {
                                const id = `${prefix}-${locale.code}-${field}`;
                                const error = Object.entries(form.errors).find(([key]) => key === `translations.${locale.code}.${field}`)?.[1];
                                return <div key={field}>
                                    <label htmlFor={id} className="block text-sm font-semibold">{t(`badge.admin.${field}`, field)}</label>
                                    {field === 'name'
                                        ? <input id={id} className={fieldClass} value={fields[field] ?? ''} maxLength={255} onChange={event => update(field, event.target.value)} />
                                        : <textarea id={id} className={fieldClass} value={fields[field] ?? ''} maxLength={5000} onChange={event => update(field, event.target.value)} />}
                                    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                                </div>;
                            })}
                        </div>
                    </details>;
                })}
                {form.errors.translations && <p role="alert" className="text-sm text-red-700">{form.errors.translations}</p>}
            </fieldset>
            <button type="submit" className={buttonClass} disabled={form.processing}>{badge ? t('badge.admin.save', 'Save badge') : t('badge.admin.create', 'Create badge')}</button>
        </form>
    );
}

function AwardForm({ badge }: { badge: Badge }) {
    const { t } = useTranslation();
    const form = useForm({ email: '' });
    const id = `award-email-${badge.id}`;

    return (
        <form onSubmit={event => {
            event.preventDefault();
            form.post(`/admin/badges/${badge.id}/awards`, { preserveScroll: true, onSuccess: () => form.reset() });
        }} className="flex flex-wrap items-end gap-3">
            <div className="grow">
                <label htmlFor={id} className="block text-sm font-semibold">{t('badge.admin.award_email', 'Award to a user by email')}</label>
                <input id={id} type="email" className={fieldClass} value={form.data.email} onChange={event => form.setData('email', event.target.value)} required maxLength={255} />
                {form.errors.email && <p role="alert" className="text-sm text-red-700">{form.errors.email}</p>}
            </div>
            <button type="submit" className={buttonClass} disabled={form.processing}>{t('badge.admin.award', 'Award badge')}</button>
        </form>
    );
}

export default function AdminBadges({ badges, templates, locales, hasMissingStarterBadges }: { badges: Badge[]; templates: Template[]; locales: SupportedLocale[]; hasMissingStarterBadges: boolean }) {
    const { t } = useTranslation();
    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-5xl mx-auto space-y-6">
                <header className="p-6 bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-3">
                    <h1 className="text-3xl font-bold">{t('badge.admin.title', 'Manage Open Badges')}</h1>
                    <p className="text-sm text-slate-600">{t('badge.admin.intro', 'Automatic milestones are checked on each contributor’s next contribution. Manual awards can be given to any existing user.')}</p>
                    <p className="text-sm text-slate-600">{t('badge.admin.edit_help', 'Editing badge details changes the hosted badge information used by existing assertions. Existing awards are not removed when criteria change.')}</p>
                    {hasMissingStarterBadges && <>
                        <button type="button" className={buttonClass} onClick={() => router.post('/admin/badges/starters', {}, { preserveScroll: true })}>{t('badge.admin.add_starters', 'Add missing starter badges')}</button>
                        <p className="text-xs text-slate-500">{t('badge.admin.starters_help', 'Existing starter badge settings are preserved. Missing starters are also added on the next contribution.')}</p>
                    </>}
                </header>
                <details className="p-6 bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                    <summary className="font-bold text-lg cursor-pointer">{t('badge.admin.create_heading', 'Create a badge')}</summary>
                    <div className="mt-4"><BadgeForm templates={templates} locales={locales} /></div>
                </details>
                <section className="space-y-4">
                    <h2 className="text-xl font-bold">{t('badge.admin.existing', 'Existing badges')}</h2>
                    {badges.length === 0 && <p className="text-sm text-slate-500">{t('badge.admin.none', 'No badges yet. Add the starter badges or create one above.')}</p>}
                    {badges.map(badge => (
                        <article key={badge.id} className="p-6 bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
                            <div className="flex items-center gap-4">
                                <BadgeIcon icon={badge.icon} name={badge.name} />
                                <div><h3 className="text-lg font-bold">{badge.name}</h3><p className="text-sm text-slate-500">{t('badge.admin.awarded_count', 'Awards: :count').replace(':count', String(badge.assertions_count))} · {badge.threshold_runs === 0 ? t('badge.admin.manual', 'Manual') : badge.rule_type === 'contributions' ? t('badge.page.contributions', 'Contribution milestone: :count').replace(':count', String(badge.threshold_runs)) : t('badge.admin.template_milestone', 'Template-based milestone')}</p></div>
                            </div>
                            <details><summary className="font-semibold cursor-pointer">{t('badge.admin.edit', 'Edit badge')}</summary><div className="mt-4"><BadgeForm badge={badge} templates={templates} locales={locales} /></div></details>
                            <AwardForm badge={badge} />
                        </article>
                    ))}
                </section>
            </div>
        </AppLayout>
    );
}
