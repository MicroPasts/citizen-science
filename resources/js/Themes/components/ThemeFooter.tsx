import React from 'react';
import { Link } from '@inertiajs/react';
import { showCookiePreferences } from '../../Components/CookieConsentBanner';
import { useTranslation } from '../../hooks/useTranslation';

export interface FooterConfig {
    bg?: string;
    social?: { label: string; href: string; icon?: string }[];
    about_heading?: string;
    about_lead?: string;
    about_body?: string;
    links_heading?: string;
    links?: { label: string; href: string; external?: boolean }[];
    contact_heading?: string;
    contact_lines?: string[];
    contact_email?: string;
}

function SocialIcon({ name }: { name: string }) {
    const key = name.trim().toLowerCase();

    if (key.includes('facebook')) {
        return (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path d="M13.5 21v-8.2h2.76l.41-3.2H13.5V7.55c0-.93.26-1.56 1.59-1.56h1.7V3.13c-.29-.04-1.3-.13-2.48-.13-2.45 0-4.13 1.5-4.13 4.24v2.36H7.4v3.2h2.78V21h3.32Z" />
            </svg>
        );
    }

    if (key.includes('github')) {
        return (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.48 2 2 6.59 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-1.05-.01-1.9-2.78.62-3.37-1.21-3.37-1.21-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.3 9.3 0 0 1 2.5-.35c.85 0 1.71.12 2.5.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.03 10.03 0 0 0 22 12.25C22 6.59 17.52 2 12 2Z"
                />
            </svg>
        );
    }

    if (key.includes('youtube')) {
        return (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42a2.5 2.5 0 0 0-1.76 1.77C2 8.77 2 12 2 12s0 3.23.42 4.81a2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77C22 15.23 22 12 22 12s0-3.23-.42-4.81ZM10 15.15V8.85L15.45 12 10 15.15Z" />
            </svg>
        );
    }

    if (key.includes('sketchfab')) {
        return (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path d="M12 2 3.5 6.85v9.7L12 21.4l8.5-4.85v-9.7L12 2Zm0 2.3 6.2 3.54L12 11.38 5.8 7.84 12 4.3ZM5.5 9.6l5.5 3.14v6.26l-5.5-3.14V9.6Zm13 6.26L13 19v-6.26l5.5-3.14v6.26Z" />
            </svg>
        );
    }

    if (key.includes('bluesky') || key.includes('bsky')) {
        return (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364-4.521.676-5.676 3.005-2.164 5.317 3.86 2.541 5.948-.605 7.157-3.449 1.209 2.844 3.297 5.99 7.157 3.449 3.512-2.312 2.357-4.641-2.164-5.317 2.67.296 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z" />
            </svg>
        );
    }

    if (key.includes('mastodon')) {
        return (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
                <path d="M21.33 8.57c0-4.34-2.85-5.61-2.85-5.61C17.04 2.3 14.58 2.02 12.02 2h-.06c-2.56.02-5.02.3-6.46.96 0 0-2.85 1.27-2.85 5.61 0 .99-.02 2.18.01 3.44.1 4.11.75 8.15 4.54 9.15 1.75.46 3.25.56 4.46.49 2.19-.12 3.42-.78 3.42-.78l-.07-1.6s-1.56.49-3.31.43c-1.74-.06-3.57-.19-3.85-2.32a4.35 4.35 0 0 1-.04-.6c1.71.42 3.74.54 5.79.31 2.75-.32 5.15-1.73 5.45-3.06.48-2.09.44-5.11.44-5.11v-.35Zm-3.35 5.28h-2.1V8.69c0-1.09-.46-1.64-1.38-1.64-1.02 0-1.53.66-1.53 1.96v2.83h-2.09V9.01c0-1.3-.51-1.96-1.53-1.96-.92 0-1.38.55-1.38 1.64v5.16h-2.1V8.53c0-1.09.28-1.95.84-2.59.58-.64 1.33-.97 2.27-.97 1.09 0 1.91.42 2.45 1.25l.53.88.53-.88c.54-.83 1.36-1.25 2.45-1.25.94 0 1.69.33 2.27.97.56.64.84 1.5.84 2.59v5.32Z" />
            </svg>
        );
    }

    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-4 h-4" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14.5 14.5 0 0 0 0 18M12 3a14.5 14.5 0 0 1 0 18" />
        </svg>
    );
}

export default function ThemeFooter({
    brandName,
    footer,
}: {
    brandName: string;
    footer?: FooterConfig | null;
}) {
    const { t } = useTranslation();

    if (!footer) {
        return (
            <footer className="border-t border-[var(--theme-border)] bg-[var(--theme-surface)]/50">
                <div className="max-w-7xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs opacity-65">
                    <span>{brandName} · Crowdsourcing &amp; Citizen Science Platform</span>
                    <div className="flex items-center gap-4">
                        <Link href="/docs" className="hover:underline">
                            {t('nav.docs', 'Documentation & API Guide')}
                        </Link>
                        <button
                            type="button"
                            onClick={showCookiePreferences}
                            className="hover:underline cursor-pointer"
                        >
                            {t('footer.cookie_preferences', 'Cookie preferences')}
                        </button>
                        <span>Powered by MicroPasts CitSci</span>
                    </div>
                </div>
            </footer>
        );
    }

    return (
        <footer
            className="text-white"
            style={{ backgroundColor: footer.bg || '#192036' }}
        >
            {/* Follow us bar mirroring micropasts.org */}
            {footer.social && footer.social.length > 0 && (
                <div className="border-b border-white/10">
                    <div className="max-w-6xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-sm">
                        <span className="font-medium text-slate-300">Follow us:</span>
                        <div className="flex flex-wrap items-center gap-2">
                            {footer.social.map((item) => (
                                <a
                                    key={item.label}
                                    href={item.href}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label={item.label}
                                    title={item.label}
                                    className="inline-flex items-center justify-center w-9 h-9 bg-white/10 border border-white/15 hover:bg-[#f59e0b] hover:border-[#f59e0b] hover:text-[#0f172b] text-white transition"
                                >
                                    <SocialIcon name={item.icon || item.label} />
                                    <span className="sr-only">{item.label}</span>
                                </a>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Main 3-column footer */}
            <div className="max-w-6xl mx-auto px-6 py-12 grid gap-10 md:grid-cols-3 text-sm">
                <div className="space-y-3">
                    <h3 className="text-base font-bold uppercase tracking-wider text-white">
                        {footer.about_heading || brandName}
                    </h3>
                    <div className="w-12 h-0.5 bg-[#f59e0b]" />
                    {footer.about_lead && (
                        <p className="text-slate-200 leading-relaxed font-medium">
                            {footer.about_lead}
                        </p>
                    )}
                    {footer.about_body && (
                        <p className="text-slate-400 leading-relaxed">{footer.about_body}</p>
                    )}
                </div>

                {footer.links && footer.links.length > 0 && (
                    <div className="space-y-3">
                        <h3 className="text-base font-bold uppercase tracking-wider text-white">
                            {footer.links_heading || 'Projects'}
                        </h3>
                        <div className="w-12 h-0.5 bg-[#f59e0b]" />
                        <ul className="space-y-2.5 text-slate-300">
                            {footer.links.map((link) => (
                                <li key={link.label}>
                                    {link.external ? (
                                        <a
                                            href={link.href}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="hover:text-[#fcbb00] transition"
                                        >
                                            {link.label}
                                        </a>
                                    ) : (
                                        <Link
                                            href={link.href}
                                            className="hover:text-[#fcbb00] transition"
                                        >
                                            {link.label}
                                        </Link>
                                    )}
                                </li>
                            ))}
                            <li>
                                <Link href="/docs" className="hover:text-[#fcbb00] transition">
                                    {t('nav.docs', 'Documentation & API Guide')}
                                </Link>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    onClick={showCookiePreferences}
                                    className="hover:text-[#fcbb00] transition cursor-pointer"
                                >
                                    {t('footer.cookie_preferences', 'Cookie preferences')}
                                </button>
                            </li>
                        </ul>
                    </div>
                )}

                {(footer.contact_lines || footer.contact_email) && (
                    <div className="space-y-3">
                        <h3 className="text-base font-bold uppercase tracking-wider text-white">
                            {footer.contact_heading || 'Contact'}
                        </h3>
                        <div className="w-12 h-0.5 bg-[#f59e0b]" />
                        {footer.contact_lines && (
                            <p className="text-slate-300 leading-relaxed">
                                {footer.contact_lines.map((line, i) => (
                                    <React.Fragment key={i}>
                                        {line}
                                        {i < footer.contact_lines!.length - 1 && <br />}
                                    </React.Fragment>
                                ))}
                            </p>
                        )}
                        {footer.contact_email && (
                            <p>
                                <a
                                    href={`mailto:${footer.contact_email}`}
                                    className="text-[#fcbb00] hover:underline font-medium"
                                >
                                    {footer.contact_email}
                                </a>
                            </p>
                        )}
                    </div>
                )}
            </div>
        </footer>
    );
}
