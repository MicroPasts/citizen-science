import React, { useEffect } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import PartnerStrip, { PartnersConfig } from '../Themes/components/PartnerStrip';
import ThemeFooter, { FooterConfig } from '../Themes/components/ThemeFooter';

export interface ThemeTokens {
    bg?: string;
    fg?: string;
    muted?: string;
    accent?: string;
    'accent-fg'?: string;
    surface?: string;
    border?: string;
}

export interface SystemTheme {
    slug: string;
    name: string;
    brand_name: string;
    tokens?: ThemeTokens;
    partners?: PartnersConfig | null;
    footer?: FooterConfig | null;
    css?: string;
}

interface SharedProps {
    auth: {
        user: { id: number; name: string; email: string } | null;
    };
    flash: {
        success?: string | null;
        error?: string | null;
    };
    systemTheme?: SystemTheme;
    [key: string]: unknown;
}

interface Props {
    children: React.ReactNode;
    theme?: string;
    themeTokens?: ThemeTokens | null;
}

const customThemeLayouts = import.meta.glob<{
    default: React.ComponentType<{
        children: React.ReactNode;
        brandName: string;
        user: { id: number; name: string; email: string } | null;
        flash: { success?: string | null; error?: string | null };
        systemTheme?: SystemTheme;
    }>;
}>('../Themes/*/Layout.tsx', { eager: true });

export default function AppLayout({ children, theme, themeTokens }: Props) {
    const { auth, flash, systemTheme } = usePage<SharedProps>().props;
    const currentUrl = usePage().url;
    const activeSlug = systemTheme?.slug || 'default';
    const brandName = systemTheme?.brand_name || 'MicroPasts CitSci';

    useEffect(() => {
        const root = document.documentElement;
        root.dataset.theme = theme || activeSlug;

        const mergedTokens: ThemeTokens = {
            ...(systemTheme?.tokens ?? {}),
            ...(themeTokens ?? {}),
        };

        const keys: (keyof ThemeTokens)[] = [
            'bg',
            'fg',
            'muted',
            'accent',
            'accent-fg',
            'surface',
            'border',
        ];
        keys.forEach((key) => {
            const value = mergedTokens[key];
            if (value) {
                root.style.setProperty(`--theme-${key}`, value);
            } else {
                root.style.removeProperty(`--theme-${key}`);
            }
        });
    }, [theme, activeSlug, systemTheme, themeTokens]);

    const CustomLayout = customThemeLayouts[`../Themes/${activeSlug}/Layout.tsx`]?.default;

    if (CustomLayout) {
        return (
            <>
                {systemTheme?.css && <style>{systemTheme.css}</style>}
                <CustomLayout
                    brandName={brandName}
                    user={auth.user}
                    flash={flash}
                    systemTheme={systemTheme}
                >
                    {children}
                </CustomLayout>
            </>
        );
    }

    const handleLogout = () => {
        router.post('/logout');
    };

    const navLinkClass = (path: string) =>
        `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            currentUrl === path || (path !== '/' && currentUrl.startsWith(path))
                ? 'bg-[var(--theme-accent)]/12 text-[var(--theme-accent)]'
                : 'opacity-75 hover:opacity-100 hover:bg-black/5'
        }`;

    return (
        <div className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-fg)]">
            {systemTheme?.css && <style>{systemTheme.css}</style>}

            <header className="sticky top-0 z-30 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/85 backdrop-blur-md">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-6">
                        <Link href="/" className="flex items-center gap-2.5 group">
                            <span className="w-8 h-8 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] flex items-center justify-center font-bold text-sm shadow-sm">
                                {brandName.charAt(0).toUpperCase()}
                            </span>
                            <span className="text-lg font-bold tracking-tight">{brandName}</span>
                        </Link>
                        <nav className="hidden sm:flex items-center gap-1">
                            <Link href="/" className={navLinkClass('/')}>
                                Explore
                            </Link>
                            {auth.user && (
                                <Link href="/dashboard" className={navLinkClass('/dashboard')}>
                                    Dashboard
                                </Link>
                            )}
                            <Link href="/docs" className={navLinkClass('/docs')}>
                                Docs
                            </Link>
                            <Link href="/leaderboard" className={navLinkClass('/leaderboard')}>
                                Leaderboard
                            </Link>
                            <Link href="/analytics" className={navLinkClass('/analytics')}>
                                Health
                            </Link>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                        {auth.user ? (
                            <>
                                <Link
                                    href="/projects/create"
                                    className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:opacity-90 shadow-xs transition"
                                >
                                    + New Project
                                </Link>
                                <div className="flex items-center gap-2.5 pl-2 border-l border-[var(--theme-border)]">
                                    <span className="w-7 h-7 rounded-full bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] flex items-center justify-center text-xs font-semibold">
                                        {auth.user.name.charAt(0).toUpperCase()}
                                    </span>
                                    <span className="hidden md:inline font-medium">{auth.user.name}</span>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="px-2.5 py-1 rounded-lg border border-[var(--theme-border)] text-xs font-medium hover:bg-black/5 cursor-pointer transition"
                                    >
                                        Sign out
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/login"
                                    className="px-3 py-1.5 rounded-lg font-medium opacity-80 hover:opacity-100 transition"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-4 py-1.5 rounded-lg font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:opacity-90 shadow-xs transition"
                                >
                                    Get started
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10">
                {flash.success && (
                    <div className="mb-6 flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-sm font-medium">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash.error && (
                    <div className="mb-6 flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-sm font-medium">
                        <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                        <span>{flash.error}</span>
                    </div>
                )}
                {children}
            </main>

            {currentUrl === '/' && <PartnerStrip partners={systemTheme?.partners} />}
            <ThemeFooter brandName={brandName} footer={systemTheme?.footer} />
        </div>
    );
}
