import React from 'react';
import { useTranslation } from '../hooks/useTranslation';

interface LocaleSwitcherProps {
    variant?: 'light' | 'dark';
    className?: string;
}

export default function LocaleSwitcher({ variant = 'light', className = '' }: LocaleSwitcherProps) {
    const { t, locale, supportedLocales, switchLocale } = useTranslation();

    const wrapperClasses =
        variant === 'dark'
            ? 'relative inline-flex items-center rounded-md border border-white/20 bg-white/10 text-white hover:bg-white/15 focus-within:ring-2 focus-within:ring-amber-400/70 transition'
            : 'relative inline-flex items-center rounded-md border border-[var(--theme-border,rgb(203_213_225))] bg-[var(--theme-surface,white)] text-[var(--theme-fg,rgb(15_23_42))] hover:bg-black/5 focus-within:ring-2 focus-within:ring-indigo-500/40 shadow-xs transition';

    return (
        <label className={`${wrapperClasses} ${className}`} title={t('locale.label', 'Language')}>
            <span className="sr-only">{t('locale.label', 'Language')}</span>
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="pointer-events-none ml-2 h-3.5 w-3.5 shrink-0 opacity-75"
                aria-hidden="true"
            >
                <circle cx="12" cy="12" r="9" />
                <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 0 0 18M12 3a14.5 14.5 0 0 1 0 18" />
            </svg>
            <select
                aria-label={t('locale.label', 'Language')}
                value={locale}
                onChange={(e) => switchLocale(e.target.value)}
                className="appearance-none bg-transparent py-1.5 pl-1.5 pr-6 text-[11px] font-bold tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent,#2c1f6d)] cursor-pointer"
            >
                {supportedLocales.map((item) => (
                    <option
                        key={item.code}
                        value={item.code}
                        title={item.native}
                        className="bg-white text-slate-900 font-semibold"
                    >
                        {item.code.toUpperCase()}
                    </option>
                ))}
            </select>
            <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 opacity-70"
                aria-hidden="true"
            >
                <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                    clipRule="evenodd"
                />
            </svg>
        </label>
    );
}
