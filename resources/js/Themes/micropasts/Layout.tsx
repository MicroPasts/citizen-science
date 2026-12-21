import React, { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import type { SharedUser, SystemTheme } from '../../Layouts/AppLayout';
import PartnerStrip from '../components/PartnerStrip';
import ThemeFooter from '../components/ThemeFooter';
import UserAvatar from '../../Components/UserAvatar';
import LocaleSwitcher from '../../Components/LocaleSwitcher';
import SiteBanners from '../../Components/SiteBanners';
import { useTranslation } from '../../hooks/useTranslation';

interface ThemeLayoutProps {
    children: React.ReactNode;
    brandName: string;
    user: SharedUser | null;
    flash: { success?: string | null; error?: string | null };
    systemTheme?: SystemTheme;
    fullBleed?: boolean;
}

export default function MicroPastsLayout({
    children,
    brandName,
    user,
    flash,
    systemTheme,
    fullBleed = false,
}: ThemeLayoutProps) {
    const page = usePage<{ homeContent?: Record<string, string> }>();
    const currentUrl = page.url;
    const content = (key: string, fallback: string) => page.props.homeContent?.[key] ?? fallback;
    const { t } = useTranslation();
    const isHome = currentUrl === '/';
    const [menuOpen, setMenuOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setMenuOpen(false);
        setMobileNavOpen(false);
    }, [currentUrl]);

    useEffect(() => {
        if (!menuOpen) return;
        const onClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setMenuOpen(false);
                menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
            }
        };
        document.addEventListener('mousedown', onClickOutside);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onClickOutside);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [menuOpen]);

    const isCurrent = (path: string) =>
        currentUrl === path || (path !== '/' && currentUrl.startsWith(path));

    const navClass = (path: string) =>
        `px-3 py-1.5 text-sm font-medium transition ${
            isCurrent(path)
                ? 'text-white font-semibold underline underline-offset-4'
                : 'text-white/80 hover:text-white'
        }`;

    return (
        <div className="min-h-screen flex flex-col bg-[#fafbf9] text-[#0f172a]">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:bg-[#fcbb00] focus:text-[#192036] focus:font-bold focus:shadow-lg"
            >
                Skip to main content
            </a>
            {/* Main MicroPasts Navbar (#192036) */}
            <header className="sticky top-0 z-30 bg-[#192036] text-white">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
                    <Link href="/" className="flex items-center gap-3">
                        <img
                            src="/themes/micropasts/logos/MP_SOCIALMEDIA.jpg"
                            alt={brandName}
                            className="h-9 w-auto object-contain rounded-none"
                        />
                        <span className="hidden sm:inline text-xl font-semibold tracking-tight text-white">
                            {brandName}
                        </span>
                    </Link>

                    <div className="flex items-center gap-2 text-sm">
                        <nav className="hidden lg:flex items-center gap-1">
                            <Link href="/" className={navClass('/')}>
                                {t('nav.projects', 'Projects')}
                            </Link>
                            <Link href="/discover" className={navClass('/discover')}>
                                {t('nav.discover', 'Discover')}
                            </Link>
                            {user && (
                                <Link href="/dashboard" className={navClass('/dashboard')}>
                                    {t('nav.workspace', 'Workspace')}
                                </Link>
                            )}
                            <Link href="/leaderboard" className={navClass('/leaderboard')}>
                                {t('nav.leaderboard', 'Leaderboard')}
                            </Link>
                            <Link href="/analytics" className={navClass('/analytics')}>
                                {t('nav.health', 'Health')}
                            </Link>
                            {user?.is_admin && (
                                <Link href="/admin/users" className={navClass('/admin/users')}>
                                    {t('nav.admin', 'Admin')}
                                </Link>
                            )}
                            <a
                                href="https://blog.micropasts.org"
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 text-sm font-medium text-white/80 hover:text-white transition"
                            >
                                {t('nav.blog', 'Blog')}
                            </a>
                        </nav>

                        <LocaleSwitcher variant="dark" className="ml-1" />

                        {user ? (
                            <div className="flex items-center gap-2 ml-2 pl-3 border-l border-white/15">
                                {user.can_create_projects && (
                                    <Link
                                        href="/projects/create"
                                        className="hidden sm:inline-flex items-center px-3.5 py-1.5 font-semibold bg-[#2c1f6d] text-white hover:bg-[#3a2a8c] border border-white/15 transition"
                                    >
                                        {t('nav.new_project', '+ New Project')}
                                    </Link>
                                )}
                                <div ref={menuRef} className="relative">
                                    <button
                                        type="button"
                                        onClick={() => setMenuOpen((o) => !o)}
                                        aria-expanded={menuOpen}
                                        aria-haspopup="menu"
                                        className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer transition"
                                    >
                                        <UserAvatar
                                            src={user.avatar_url}
                                            name={user.name}
                                            size="xs"
                                            expandable={false}
                                        />
                                        <span className="hidden md:inline max-w-[110px] truncate">
                                            {user.name}
                                        </span>
                                        <svg
                                            viewBox="0 0 20 20"
                                            fill="currentColor"
                                            className={`w-3.5 h-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                                            aria-hidden="true"
                                        >
                                            <path
                                                fillRule="evenodd"
                                                d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                                                clipRule="evenodd"
                                            />
                                        </svg>
                                    </button>

                                    {menuOpen && (
                                        <div className="absolute right-0 mt-2 w-56 bg-white text-[#192036] border border-slate-200 shadow-lg z-50">
                                            <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-3">
                                                <UserAvatar
                                                    src={user.avatar_url}
                                                    name={user.name}
                                                    size="sm"
                                                    expandable
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold truncate">{user.name}</p>
                                                    <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                                                </div>
                                            </div>
                                            <div className="py-1 text-xs font-semibold">
                                                <Link
                                                    href="/dashboard"
                                                    className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                >
                                                    {t('menu.my_projects', 'My Projects & Workspace')}
                                                </Link>
                                                <Link
                                                    href="/classrooms"
                                                    className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                >
                                                    {t('menu.classrooms', 'Classrooms & Cohorts')}
                                                </Link>
                                                <Link
                                                    href={`/u/${user.id}`}
                                                    className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                >
                                                    {t('menu.my_profile', 'My Public Profile & Badges')}
                                                </Link>
                                                <Link
                                                    href="/settings/security"
                                                    className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                >
                                                    {t('menu.security_mfa', 'Security & MFA Settings')}
                                                </Link>
                                                {user.is_admin && (
                                                    <>
                                                        <div className="my-1 border-t border-slate-100" />
                                                        <p className="px-4 py-1 text-[10px] uppercase tracking-wider text-slate-400">
                                                            {t('menu.site_administration', 'Site Administration')}
                                                        </p>
                                                        <Link
                                                            href="/admin/users"
                                                            className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                        >
                                                            {t('menu.admin_users', 'Users, Roles & MFA')}
                                                        </Link>
                                                        <Link
                                                            href="/admin/badges"
                                                            className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                        >
                                                            {t('menu.admin_badges', 'Open Badges')}
                                                        </Link>
                                                        <Link
                                                            href="/admin/templates"
                                                            className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                        >
                                                            {t('menu.admin_templates', 'Presenter Templates')}
                                                        </Link>
                                                        <Link
                                                            href="/admin/locales"
                                                            className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                        >
                                                            {t('menu.admin_locales', 'Interface Languages')}
                                                        </Link>
                                                        <Link
                                                            href="/admin/site-settings"
                                                            className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                        >
                                                            {t('menu.admin_site_settings', 'Site Settings & Banners')}
                                                        </Link>
                                                        <a
                                                            href="/telescope"
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="block px-4 py-2 hover:bg-slate-50 hover:text-[#2c1f6d] transition"
                                                        >
                                                            Telescope Inspector ↗
                                                        </a>
                                                    </>
                                                )}
                                                <div className="my-1 border-t border-slate-100" />
                                                <button
                                                    type="button"
                                                    onClick={() => router.post('/logout')}
                                                    className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 cursor-pointer transition"
                                                >
                                                    {t('menu.sign_out', 'Sign out')}
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 ml-2 pl-3 border-l border-white/15">
                                <Link
                                    href="/login"
                                    className="px-3 py-1.5 font-medium text-white/85 hover:text-white transition"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-4 py-1.5 rounded-xl font-semibold bg-[#f59e0b] text-[#0f172b] hover:bg-[#fcbb00] shadow-md transition"
                                >
                                    Join
                                </Link>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={() => setMobileNavOpen((o) => !o)}
                            aria-label="Toggle navigation menu"
                            aria-expanded={mobileNavOpen}
                            className="lg:hidden inline-flex items-center justify-center p-2 rounded-md border border-white/15 bg-white/10 text-white hover:bg-white/15 cursor-pointer transition"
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
                    <nav className="lg:hidden border-t border-white/10 bg-[#141a2d] px-6 py-4 flex flex-col gap-1 text-sm">
                        <Link href="/" className={navClass('/')}>{t('nav.projects', 'Projects')}</Link>
                        <Link href="/discover" className={navClass('/discover')}>{t('nav.discover', 'Discover')}</Link>
                        {user && <Link href="/dashboard" className={navClass('/dashboard')}>{t('nav.workspace', 'Workspace')}</Link>}
                        <Link href="/leaderboard" className={navClass('/leaderboard')}>{t('nav.leaderboard', 'Leaderboard')}</Link>
                        <Link href="/analytics" className={navClass('/analytics')}>{t('nav.health', 'Health')}</Link>
                        {user?.is_admin && <Link href="/admin/users" className={navClass('/admin/users')}>{t('nav.admin', 'Admin')}</Link>}
                        <a
                            href="https://blog.micropasts.org"
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 text-sm font-medium text-white/80 hover:text-white transition"
                        >
                            {t('nav.blog', 'Blog')}
                        </a>
                        {user?.can_create_projects && (
                            <Link
                                href="/projects/create"
                                className="mt-2 inline-flex items-center justify-center px-3.5 py-2 font-semibold bg-[#2c1f6d] text-white hover:bg-[#3a2a8c] border border-white/15 transition"
                            >
                                + {t('nav.create_project', 'New Project')}
                            </Link>
                        )}
                    </nav>
                )}
            </header>
            <SiteBanners />

            {/* Full-bleed MicroPasts Rich Blue Upper Section (#2c1f6d) */}
            {isHome && (
                <section className="relative overflow-hidden bg-[#2c1f6d] text-white">
                    <div
                        className="absolute inset-0 bg-cover bg-center opacity-20 mix-blend-luminosity"
                        style={{ backgroundImage: "url('/themes/micropasts/hero.jpg')" }}
                    />
                    <div
                        className="absolute inset-0"
                        style={{
                            background:
                                'linear-gradient(180deg, rgba(25, 32, 54, 0.35) 0%, rgba(44, 31, 109, 0.88) 45%, rgba(44, 31, 109, 0.96) 100%)',
                        }}
                    />
                    <div className="relative max-w-4xl mx-auto px-6 py-20 sm:py-28 text-center space-y-6">
                        <p className="text-xs sm:text-sm uppercase tracking-[0.22em] font-semibold text-white/85">
                            {content('home.theme.hero.eyebrow', 'Power high quality research')}
                        </p>
                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.12]">
                            {content('home.theme.hero.title', 'Help us fuel the research of museums and heritage institutions')}
                        </h1>
                        <p className="text-lg sm:text-xl text-white/85 max-w-2xl mx-auto leading-relaxed">
                            {content('home.theme.hero.description', 'A collaborative open-source citizen science powered project, built on a partnership between volunteers and professionals.')}
                        </p>
                        <div className="pt-4 flex flex-wrap justify-center gap-4">
                            <a
                                href="/discover"
                                className="px-7 py-3.5 rounded-xl font-semibold bg-[#f59e0b] text-[#0f172b] hover:bg-[#fcbb00] shadow-lg hover:shadow-xl transition"
                            >
                                {content('home.theme.hero.explore_cta', 'Explore Projects')}
                            </a>
                            {(!user || user.can_create_projects) && (
                                <Link
                                    href={user ? '/projects/create' : '/register'}
                                    className="px-7 py-3.5 rounded-xl font-semibold bg-white/12 backdrop-blur-xs border border-white/35 text-white hover:bg-white/20 shadow-lg hover:shadow-xl transition"
                                >
                                    {content('home.theme.hero.launch_cta', 'Launch a Project')}
                                </Link>
                            )}
                        </div>
                    </div>
                </section>
            )}

            <main id="main-content" tabIndex={-1} className={isHome || fullBleed ? 'flex-1 w-full flex flex-col' : 'flex-1 max-w-7xl w-full mx-auto px-6 py-10'}>
                {flash.success && (
                    <div className="max-w-7xl mx-auto px-6 pt-6">
                        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                            <span>{flash.success}</span>
                        </div>
                    </div>
                )}
                {flash.error && (
                    <div className="max-w-7xl mx-auto px-6 pt-6">
                        <div className="mb-4 flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
                            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                            <span>{flash.error}</span>
                        </div>
                    </div>
                )}
                {children}
            </main>

            {/* Institutional Partners Strip (home only) & Footer (driven by theme.json) */}
            {isHome && <PartnerStrip partners={systemTheme?.partners} />}
            <ThemeFooter brandName={brandName} footer={systemTheme?.footer} />
        </div>
    );
}
