import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from '../hooks/useTranslation';

interface LocaleSwitcherProps {
    variant?: 'light' | 'dark';
    className?: string;
}

export default function LocaleSwitcher({ variant = 'light', className = '' }: LocaleSwitcherProps) {
    const { t, locale, supportedLocales, switchLocale } = useTranslation();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    if (!supportedLocales || supportedLocales.length <= 1) {
        return null;
    }

    const activeLocale = supportedLocales.find((item) => item.code === locale);

    const buttonClasses =
        variant === 'dark'
            ? 'inline-flex items-center justify-center rounded-md p-1.5 text-white/70 hover:text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 transition cursor-pointer'
            : 'inline-flex items-center justify-center rounded-md p-1.5 text-[var(--theme-fg,rgb(15_23_42))]/65 hover:text-[var(--theme-fg,rgb(15_23_42))] hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-accent,#2c1f6d)] transition cursor-pointer';

    return (
        <div ref={containerRef} className={`relative inline-block ${className}`}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-label={`${t('locale.label', 'Language')}: ${activeLocale?.native ?? locale.toUpperCase()}`}
                aria-haspopup="menu"
                aria-expanded={open}
                title={`${t('locale.label', 'Language')} (${activeLocale?.native ?? locale.toUpperCase()})`}
                className={buttonClasses}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    className="h-4 w-4"
                    aria-hidden="true"
                >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 0 0 18M12 3a14.5 14.5 0 0 1 0 18" />
                </svg>
            </button>

            {open && (
                <div
                    role="menu"
                    aria-label={t('locale.label', 'Language')}
                    className="absolute right-0 mt-1.5 w-44 rounded-lg border border-slate-200 bg-white py-1 text-slate-800 shadow-lg ring-1 ring-black/5 z-50"
                >
                    <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {t('locale.label', 'Language')}
                    </div>
                    {supportedLocales.map((item) => {
                        const isActive = item.code === locale;
                        return (
                            <button
                                key={item.code}
                                type="button"
                                role="menuitemradio"
                                aria-checked={isActive}
                                onClick={() => {
                                    setOpen(false);
                                    if (!isActive) {
                                        switchLocale(item.code);
                                    }
                                }}
                                className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs transition cursor-pointer ${
                                    isActive
                                        ? 'bg-slate-100 font-semibold text-slate-900'
                                        : 'text-slate-700 hover:bg-slate-50'
                                }`}
                            >
                                <span>{item.native}</span>
                                <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400">
                                    {item.code}
                                    {isActive && (
                                        <svg
                                            viewBox="0 0 20 20"
                                            fill="currentColor"
                                            className="h-3.5 w-3.5 text-indigo-600"
                                            aria-hidden="true"
                                        >
                                            <path
                                                fillRule="evenodd"
                                                d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                                                clipRule="evenodd"
                                            />
                                        </svg>
                                    )}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
