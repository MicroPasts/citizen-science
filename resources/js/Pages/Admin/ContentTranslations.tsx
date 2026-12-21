import React, { useMemo, useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import AppLayout from '../../Layouts/AppLayout';
import type { SupportedLocale } from '../../hooks/useTranslation';
import { useTranslation } from '../../hooks/useTranslation';

interface ContentEntry {
    key: string;
    label: string;
    section: string;
    type: 'text' | 'textarea';
    fallback: string;
    value: string;
}

export default function ContentTranslations({
    locale,
    locales,
    entries,
}: {
    locale: string;
    locales: SupportedLocale[];
    entries: ContentEntry[];
}) {
    const { t } = useTranslation();
    const form = useForm({
        locale,
        translations: Object.fromEntries(entries.map((entry) => [entry.key, entry.value])),
    });
    const sections = [...new Set(entries.map((entry) => entry.section))];
    const [activeSection, setActiveSection] = useState(sections[0] ?? '');
    const [search, setSearch] = useState('');
    const [showOnlyMissing, setShowOnlyMissing] = useState(false);
    const visibleEntries = useMemo(() => entries.filter((entry) => {
        if (activeSection && entry.section !== activeSection) return false;
        if (showOnlyMissing && entry.value.trim() !== '') return false;
        const query = search.trim().toLowerCase();
        return !query || `${entry.label} ${entry.key} ${entry.fallback} ${entry.value}`.toLowerCase().includes(query);
    }), [activeSection, entries, search, showOnlyMissing]);

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-5xl mx-auto space-y-6">
                <header className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-3">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">{t("ui.pages.admin.content_translations.public_pages_admin_interface", "Public pages & admin interface")}</p>
                    <h1 className="text-3xl font-bold">{t("ui.pages.admin.content_translations.site_content_translations", "Site Content & Translations")}</h1>
                    <p className="text-sm text-slate-600">
                        {t("ui.pages.admin.content_translations.edit_public_editorial_copy_and_the_shared_", "Edit public editorial copy and the shared admin interface by locale. Blank translations fall back to the locale JSON and English defaults.")}</p>
                </header>

                <div className="flex flex-wrap items-center gap-2">
                    {locales.map((item) => (
                        <Link
                            key={item.code}
                            href={`/admin/content-translations?locale=${item.code}`}
                            className={`px-4 py-2 text-sm font-semibold border ${
                                item.code === locale
                                    ? 'bg-[#2c1f6d] border-[#2c1f6d] text-white'
                                    : 'bg-white border-slate-200 text-slate-600 hover:border-[#2c1f6d]'
                            }`}
                        >
                            {item.native}
                        </Link>
                    ))}
                </div>

                <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-5 items-start">
                    <aside className="lg:sticky lg:top-6 p-3 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-1">
                        <p className="px-2 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500">{t("ui.pages.admin.content_translations.sections", "Sections")}</p>
                        {sections.map((section) => {
                            const count = entries.filter((entry) => entry.section === section).length;
                            return (
                                <button
                                    key={section}
                                    type="button"
                                    onClick={() => setActiveSection(section)}
                                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm ${activeSection === section ? 'bg-[#2c1f6d] text-white font-semibold' : 'text-slate-600 hover:bg-slate-50'}`}
                                >
                                    <span>{section}</span><span className={activeSection === section ? 'text-white/70' : 'text-slate-400'}>{count}</span>
                                </button>
                            );
                        })}
                    </aside>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/admin/content-translations', { preserveScroll: true });
                    }}
                    className="space-y-5"
                >
                    <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-5">
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="grow">
                                <label htmlFor="translation-search" className="block text-sm font-semibold">{t("ui.pages.admin.content_translations.search_translations", "Search translations")}</label>
                                <input id="translation-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("ui.pages.admin.content_translations.search_labels_keys_english_text_or_transla", "Search labels, keys, English text, or translation…")} className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm" />
                            </div>
                            <label className="flex items-center gap-2 pb-2 text-sm font-medium">
                                <input type="checkbox" checked={showOnlyMissing} onChange={(event) => setShowOnlyMissing(event.target.checked)} />
                                {t("ui.pages.admin.content_translations.missing_only", "Missing only")}</label>
                        </div>
                        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
                            <h2 className="text-xl font-bold">{activeSection}</h2>
                            <span className="text-xs text-slate-500">{visibleEntries.length} {t("ui.pages.admin.content_translations.strings", "strings")}</span>
                        </div>
                            {visibleEntries.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{t("ui.pages.admin.content_translations.no_translations_match_this_filter", "No translations match this filter.")}</p>}
                            {visibleEntries.map((entry) => (
                                <div key={entry.key}>
                                    <label htmlFor={entry.key} className="block text-sm font-semibold">{entry.label}</label>
                                    <p className="mt-1 text-xs text-slate-500">{t("ui.pages.admin.content_translations.fallback", "Fallback:")}{entry.fallback}</p>
                                    {entry.type === 'textarea' ? (
                                        <textarea
                                            id={entry.key}
                                            value={form.data.translations[entry.key] ?? ''}
                                            onChange={(event) => form.setData('translations', {
                                                ...form.data.translations,
                                                [entry.key]: event.target.value,
                                            })}
                                            rows={4}
                                            className="mt-2 w-full border border-slate-300 bg-white px-3 py-2 text-sm"
                                        />
                                    ) : (
                                        <input
                                            id={entry.key}
                                            value={form.data.translations[entry.key] ?? ''}
                                            onChange={(event) => form.setData('translations', {
                                                ...form.data.translations,
                                                [entry.key]: event.target.value,
                                            })}
                                            className="mt-2 w-full border border-slate-300 bg-white px-3 py-2 text-sm"
                                        />
                                    )}
                                    {entry.value.trim() === '' && <p className="mt-1 text-xs text-amber-700">{t('admin.content.missing_translation', 'Missing translation')}</p>}
                                </div>
                            ))}
                            <div className="flex justify-end border-t border-slate-200 pt-4">
                                <button type="submit" disabled={form.processing} className="px-5 py-2.5 bg-[#2c1f6d] text-white text-sm font-semibold disabled:opacity-50">
                                    {form.processing ? t('admin.common.saving', 'Saving…') : t('admin.content.save_translations', 'Save translations')}
                                </button>
                            </div>
                        </section>
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}
