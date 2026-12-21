import React, { useState } from 'react';
import { useTranslation } from '../hooks/useTranslation';

export interface ProjectTranslationFields {
    name?: string;
    description?: string;
    goal_description?: string;
    long_description?: string;
}

export type ProjectTranslationsMap = Record<string, ProjectTranslationFields>;

interface Props {
    defaultLocale: string;
    onDefaultLocaleChange: (locale: string) => void;
    translations: ProjectTranslationsMap;
    onChange: (next: ProjectTranslationsMap) => void;
    showExtendedFields?: boolean;
}

export default function ProjectTranslationsEditor({
    defaultLocale,
    onDefaultLocaleChange,
    translations,
    onChange,
    showExtendedFields = false,
}: Props) {
    const { t } = useTranslation();
    const { supportedLocales } = useTranslation();
    const activeCodes = Object.keys(translations);
    const availableToAdd = supportedLocales.filter(
        (l) => l.code !== defaultLocale && !activeCodes.includes(l.code)
    );
    const [pendingLocale, setPendingLocale] = useState<string>('');

    const handleAddLocale = () => {
        const code = pendingLocale || availableToAdd[0]?.code;
        if (!code || translations[code]) return;
        onChange({
            ...translations,
            [code]: { name: '', description: '' },
        });
        setPendingLocale('');
    };

    const handleRemoveLocale = (code: string) => {
        const next = { ...translations };
        delete next[code];
        onChange(next);
    };

    const handleFieldChange = (
        code: string,
        field: keyof ProjectTranslationFields,
        value: string
    ) => {
        onChange({
            ...translations,
            [code]: {
                ...(translations[code] ?? {}),
                [field]: value,
            },
        });
    };

    return (
        <div className="space-y-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="text-sm font-semibold">{t("ui.components.project_translations_editor.project_translations", "Project Translations")}</h3>
                    <p className="text-xs text-slate-500">
                        {t("ui.components.project_translations_editor.add_only_the_languages_your_project_needs_", "Add only the languages your project needs. Untranslated fields fall back to the default language.")}</p>
                </div>

                <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-slate-600">
                        {t("ui.components.project_translations_editor.default", "Default:")}<select
                            value={defaultLocale}
                            onChange={(e) => onDefaultLocaleChange(e.target.value)}
                            className="ml-1.5 rounded-md border border-[var(--theme-border)] bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                        >
                            {supportedLocales.map((l) => (
                                <option key={l.code} value={l.code}>
                                    {l.code.toUpperCase()} — {l.native}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </div>

            {activeCodes.length > 0 && (
                <div className="space-y-3">
                    {activeCodes.map((code) => {
    const { t } = useTranslation();
                        const meta = supportedLocales.find((l) => l.code === code);
                        const fields = translations[code] ?? {};

                        return (
                            <div
                                key={code}
                                dir={meta?.dir ?? 'ltr'}
                                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                        {code.toUpperCase()} · {meta?.native ?? code}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveLocale(code)}
                                        className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                                    >
                                        {t("ui.components.project_translations_editor.remove", "Remove")}</button>
                                </div>

                                <div className="grid gap-3">
                                    <div>
                                        <label className="block text-xs font-medium text-slate-600 mb-1">
                                            {t("ui.components.project_translations_editor.project_title", "Project Title (")}{code.toUpperCase()})
                                        </label>
                                        <input
                                            type="text"
                                            value={fields.name ?? ''}
                                            onChange={(e) => handleFieldChange(code, 'name', e.target.value)}
                                            placeholder={`Localized title in ${meta?.name ?? code}`}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-medium text-slate-600 mb-1">
                                            {t("ui.components.project_translations_editor.short_description", "Short Description (")}{code.toUpperCase()})
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={fields.description ?? ''}
                                            onChange={(e) => handleFieldChange(code, 'description', e.target.value)}
                                            placeholder={`Localized summary in ${meta?.name ?? code}`}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                                        />
                                    </div>

                                    {showExtendedFields && (
                                        <div>
                                            <label className="block text-xs font-medium text-slate-600 mb-1">
                                                {t("ui.components.project_translations_editor.goal_research_context", "Goal / Research Context (")}{code.toUpperCase()})
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={fields.goal_description ?? ''}
                                                onChange={(e) =>
                                                    handleFieldChange(code, 'goal_description', e.target.value)
                                                }
                                                placeholder={`Localized goal description in ${meta?.name ?? code}`}
                                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {availableToAdd.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select
                        value={pendingLocale || availableToAdd[0]?.code || ''}
                        onChange={(e) => setPendingLocale(e.target.value)}
                        className="rounded-lg border border-[var(--theme-border)] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                        {availableToAdd.map((l) => (
                            <option key={l.code} value={l.code}>
                                {l.code.toUpperCase()} — {l.native}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        onClick={handleAddLocale}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer transition"
                    >
                        {t("ui.components.project_translations_editor.add_translation", "+ Add translation")}</button>
                </div>
            )}
        </div>
    );
}
