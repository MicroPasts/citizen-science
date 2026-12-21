import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import type { SupportedLocale } from '../../hooks/useTranslation';
import { useTranslation } from '../../hooks/useTranslation';

interface Props {
    allLocales: SupportedLocale[];
    enabledCodes: string[];
    defaultLocale: string;
}

export default function AdminLocales({ allLocales, enabledCodes, defaultLocale }: Props) {
    const { t } = useTranslation();
    const [selected, setSelected] = useState<string[]>(enabledCodes);
    const [saving, setSaving] = useState(false);

    const toggle = (code: string) => {
        setSelected((prev) => {
            if (prev.includes(code)) {
                // Keep at least one locale enabled
                if (prev.length <= 1) return prev;
                return prev.filter((c) => c !== code);
            }
            return [...prev, code];
        });
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        router.post(
            '/admin/locales',
            { enabled: selected },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <AppLayout>
            <AdminSubNav />
            <div className="max-w-3xl mx-auto space-y-6">
                <div className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {t("ui.pages.admin.locales.admin_settings", "Admin Settings")}</p>
                    <h1 className="text-2xl font-bold tracking-tight mt-1">
                        {t("ui.pages.admin.locales.supported_interface_languages", "Supported Interface Languages")}</h1>
                    <p className="text-sm text-slate-600 mt-1">
                        {t("ui.pages.admin.locales.choose_which_languages_appear_in_the_site_", "Choose which languages appear in the site-wide locale switcher and are available for project translations.")}</p>
                </div>

                <form
                    onSubmit={handleSave}
                    className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-5"
                >
                    <div className="grid gap-3 sm:grid-cols-2">
                        {allLocales.map((item) => {
    const { t } = useTranslation();
                            const checked = selected.includes(item.code);
                            const isDefault = item.code === defaultLocale;

                            return (
                                <label
                                    key={item.code}
                                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                                        checked
                                            ? 'border-indigo-500 bg-indigo-500/5'
                                            : 'border-[var(--theme-border)] hover:bg-black/5'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggle(item.code)}
                                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <div>
                                            <div className="text-sm font-semibold flex items-center gap-2">
                                                <span>{item.native}</span>
                                                <span className="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                                    {item.code}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500">
                                                {item.name}
                                                {item.dir === 'rtl' ? t("ui.pages.admin.locales.rtl_2", "· RTL") : ''}
                                                {isDefault ? t("ui.pages.admin.locales.default", "· Default") : ''}
                                            </p>
                                        </div>
                                    </div>
                                </label>
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[var(--theme-border)]">
                        <p className="text-xs text-slate-500">
                            {selected.length} {t("pagination.of", "of")}{allLocales.length} {t("ui.pages.admin.locales.language_s_enabled", "language(s) enabled")}</p>
                        <button
                            type="submit"
                            disabled={saving || selected.length === 0}
                            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:opacity-90 disabled:opacity-50 cursor-pointer transition"
                        >
                            {saving ? t("admin.common.saving", "Saving…") : t("ui.pages.admin.locales.save_languages", "Save Languages")}
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
