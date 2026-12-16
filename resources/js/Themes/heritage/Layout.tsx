import React from 'react';
import { Link, router } from '@inertiajs/react';
import LocaleSwitcher from '../../Components/LocaleSwitcher';
import SiteBanners from '../../Components/SiteBanners';

interface ThemeLayoutProps {
    children: React.ReactNode;
    brandName: string;
    user: { id: number; name: string; email: string } | null;
    flash: { success?: string | null; error?: string | null };
    fullBleed?: boolean;
}

/**
 * Example custom whole-system layout for the "heritage" theme.
 * Organizations can copy this file to resources/js/Themes/<slug>/Layout.tsx
 * to completely customize the header, navigation, and footer.
 */
export default function HeritageLayout({ children, brandName, user, flash, fullBleed = false }: ThemeLayoutProps) {
    return (
        <div className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-fg)]">
            <div className="bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] text-xs py-1.5 px-6">
                <div className="max-w-6xl mx-auto flex justify-between">
                    <span>Cultural Heritage &amp; Citizen Research Portal</span>
                    <span>Powered by MicroPasts CitSci</span>
                </div>
            </div>

            <header className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
                <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4">
                    <Link href="/" className="text-2xl font-serif font-bold tracking-tight">
                        {brandName}
                    </Link>

                    <nav className="flex items-center gap-6 text-sm">
                        <Link href="/" className="hover:underline">
                            Collections
                        </Link>
                        <LocaleSwitcher variant="light" />
                        {user ? (
                            <>
                                <Link href="/dashboard" className="hover:underline">
                                    Curator Workspace
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => router.post('/logout')}
                                    className="px-3 py-1 rounded border border-[var(--theme-border)] hover:bg-black/5 cursor-pointer"
                                >
                                    Sign out ({user.name})
                                </button>
                            </>
                        ) : (
                            <>
                                <Link href="/login" className="hover:underline">
                                    Sign in
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-4 py-1.5 rounded bg-[var(--theme-accent)] text-[var(--theme-accent-fg)]"
                                >
                                    Join
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>
            <SiteBanners />

            <main className={fullBleed ? 'flex-1 w-full flex flex-col' : 'flex-1 max-w-6xl w-full mx-auto px-6 py-10'}>
                {flash.success && (
                    <div className="mb-6 p-4 rounded border border-emerald-700/30 bg-emerald-500/10 text-sm">
                        {flash.success}
                    </div>
                )}
                {flash.error && (
                    <div className="mb-6 p-4 rounded border border-red-700/30 bg-red-500/10 text-sm">
                        {flash.error}
                    </div>
                )}
                {children}
            </main>

            <footer className="border-t border-[var(--theme-border)] bg-[var(--theme-surface)] py-8 text-center text-xs opacity-70">
                {brandName} · Open Cultural Heritage Crowdsourcing
            </footer>
        </div>
    );
}
