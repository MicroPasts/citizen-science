import React, { useEffect } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import PartnerStrip, { PartnersConfig } from '../Themes/components/PartnerStrip';
import ThemeFooter, { FooterConfig } from '../Themes/components/ThemeFooter';
import LocaleSwitcher from '../Components/LocaleSwitcher';
import ImpersonationBanner from '../Components/ImpersonationBanner';
import SiteBanners from '../Components/SiteBanners';
import CookieConsentBanner from '../Components/CookieConsentBanner';
import PageHead from '../Components/PageHead';
import { useTranslation } from '../hooks/useTranslation';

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

export interface SharedUser {
    id: number;
    name: string;
    email: string;
    role: string;
    is_admin: boolean;
    can_create_projects: boolean;
    avatar_url: string | null;
}

interface SharedProps {
    auth: {
        user: SharedUser | null;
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
    fullBleed?: boolean;
}

const customThemeLayouts = import.meta.glob<{
    default: React.ComponentType<{
        children: React.ReactNode;
        brandName: string;
        user: SharedUser | null;
        flash: { success?: string | null; error?: string | null };
        systemTheme?: SystemTheme;
        fullBleed?: boolean;
    }>;
}>('../Themes/*/Layout.tsx', { eager: true });

export default function AppLayout({ children, theme, themeTokens, fullBleed = false }: Props) {
    const { auth, flash, systemTheme } = usePage<SharedProps>().props;
    const { locale, dir, t } = useTranslation();
    const currentUrl = usePage().url;
    const activeSlug = systemTheme?.slug || 'default';
    const brandName = systemTheme?.brand_name || 'MicroPasts CitSci';

    useEffect(() => {
        const root = document.documentElement;
        root.lang = locale;
        root.dir = dir;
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
    }, [theme, activeSlug, systemTheme, themeTokens, locale, dir]);

    const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

    useEffect(() => {
        setMobileNavOpen(false);
    }, [currentUrl]);

    const CustomLayout = customThemeLayouts[`../Themes/${activeSlug}/Layout.tsx`]?.default;

    if (CustomLayout) {
        return (
            <>
                <PageHead />
                {systemTheme?.css && <style>{systemTheme.css}</style>}
                <ImpersonationBanner />
                <CookieConsentBanner />
                <CustomLayout
                    brandName={brandName}
                    user={auth.user}
                    flash={flash}
                    systemTheme={systemTheme}
                    fullBleed={fullBleed}
                >
                    {children}
                </CustomLayout>
            </>
        );
    }

    const handleLogout = () => {
        router.post('/logout');
    };

    const isCurrent = (path: string) =>
        currentUrl === path || (path !== '/' && currentUrl.startsWith(path));

    const navLinkClass = (path: string) =>
        `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
            isCurrent(path)
                ? 'bg-[var(--theme-accent)]/12 text-[var(--theme-accent)]'
                : 'opacity-75 hover:opacity-100 hover:bg-black/5'
        }`;

    return (
        <div className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-fg)]">
            <PageHead />
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:bg-[#2c1f6d] focus:text-white focus:font-semibold focus:shadow-lg"
            >
                Skip to main content
            </a>
            {systemTheme?.css && <style>{systemTheme.css}</style>}
            <ImpersonationBanner />
            <CookieConsentBanner />

            <header className="sticky top-0 z-30 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/85 backdrop-blur-md">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-6">
                        <Link href="/" className="flex items-center gap-2.5 group">
                            <span className="w-8 h-8 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] flex items-center justify-center font-bold text-sm shadow-sm">
                                {brandName.charAt(0).toUpperCase()}
                            </span>
                            <span className="hidden sm:inline text-lg font-bold tracking-tight">{brandName}</span>
                        </Link>
                        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
                            <Link href="/" aria-current={isCurrent('/') ? 'page' : undefined} className={navLinkClass('/')}>
                                Explore
                            </Link>
                            <Link href="/discover" aria-current={isCurrent('/discover') ? 'page' : undefined} className={navLinkClass('/discover')}>
                                Discover
                            </Link>
                            {auth.user && (
                                <Link href="/dashboard" aria-current={isCurrent('/dashboard') ? 'page' : undefined} className={navLinkClass('/dashboard')}>
                                    Dashboard
                                </Link>
                            )}
                            <Link href="/leaderboard" aria-current={isCurrent('/leaderboard') ? 'page' : undefined} className={navLinkClass('/leaderboard')}>
                                Leaderboard
                            </Link>
                        
                            <Link href="/analytics" aria-current={isCurrent('/analytics') ? 'page' : undefined} className={navLinkClass('/analytics')}>
                                Health
                            </Link>
                        </nav>
                    </div>

                    <div className="flex items-center gap-2.5 text-sm">
                        <LocaleSwitcher variant="light" />
                        {auth.user ? (
                            <>
                                {auth.user.can_create_projects && (
                                    <Link
                                        href="/projects/create"
                                        className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-lg font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:opacity-90 shadow-xs transition"
                                    >
                                        + New Project
                                    </Link>
                                )}
                                <div className="flex items-center gap-2 pl-2 border-l border-[var(--theme-border)]">
                                    <Link
                                        href="/dashboard"
                                        title={auth.user.name}
                                        className="w-7 h-7 rounded-full bg-[var(--theme-accent)]/15 text-[var(--theme-accent)] flex items-center justify-center text-xs font-semibold shrink-0"
                                    >
                                        {auth.user.name.charAt(0).toUpperCase()}
                                    </Link>
                                    <span className="hidden md:inline font-medium">{auth.user.name}</span>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="hidden sm:inline-block px-2.5 py-1 rounded-lg border border-[var(--theme-border)] text-xs font-medium hover:bg-black/5 cursor-pointer transition"
                                    >
                                        {t('menu.sign_out', 'Sign out')}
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
                                    className="hidden sm:inline-block px-4 py-1.5 rounded-lg font-medium bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] hover:opacity-90 shadow-xs transition"
                                >
                                    Get started
                                </Link>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={() => setMobileNavOpen((o) => !o)}
                            aria-label="Toggle navigation menu"
                            aria-expanded={mobileNavOpen}
                            className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg border border-[var(--theme-border)] hover:bg-black/5 cursor-pointer"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5" aria-hidden="true">
                                {mobileNavOpen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                                )}
                            </svg>
                        </button>
                    </div>
                </div>
                {mobileNavOpen && (
                    <nav className="lg:hidden border-t border-[var(--theme-border)] bg-[var(--theme-surface)] px-6 py-4 flex flex-col gap-1.5 text-sm">
                        <Link href="/" className={navLinkClass('/')}>{t('nav.explore', 'Explore')}</Link>
                        <Link href="/discover" className={navLinkClass('/discover')}>{t('nav.discover', 'Discover')}</Link>
                        {auth.user && <Link href="/dashboard" className={navLinkClass('/dashboard')}>{t('nav.dashboard', 'Dashboard')}</Link>}
                        <Link href="/leaderboard" className={navLinkClass('/leaderboard')}>{t('nav.leaderboard', 'Leaderboard')}</Link>
                        <Link href="/analytics" className={navLinkClass('/analytics')}>{t('nav.health', 'Health')}</Link>
                        {auth.user && (
                            <>
                                {auth.user.can_create_projects && (
                                    <Link href="/projects/create" className={navLinkClass('/projects/create')}>{t('nav.new_project', '+ New Project')}</Link>
                                )}
                                <button type="button" onClick={handleLogout} className="text-left px-3 py-1.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-500/10 cursor-pointer">
                                    {t('menu.sign_out', 'Sign out')}
                                </button>
                            </>
                        )}
                    </nav>
                )}
            </header>
            <SiteBanners />

            <main
                id="main-content"
                tabIndex={-1}
                className={fullBleed ? 'flex-1 w-full flex flex-col' : 'flex-1 max-w-7xl w-full mx-auto px-6 py-10'}
            >
                {flash.success && (
                    <div
                        role="status"
                        aria-live="polite"
                        className="mb-6 flex items-center gap-3 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-sm font-medium"
                    >
                        <span aria-hidden="true" className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash.error && (
                    <div
                        role="alert"
                        className="mb-6 flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 text-sm font-medium"
                    >
                        <span aria-hidden="true" className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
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
