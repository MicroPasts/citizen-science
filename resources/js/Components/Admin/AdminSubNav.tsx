import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useTranslation } from '../../hooks/useTranslation';

interface AdminNavItem {
    href: string;
    label: string;
    fallback: string;
    roles: string[];
    external?: boolean;
}

const ADMIN_ITEMS: AdminNavItem[] = [
    { href: '/admin/users', label: 'admin.nav.users', fallback: 'Users', roles: ['admin'] },
    { href: '/admin/badges', label: 'admin.nav.badges', fallback: 'Badges', roles: ['admin'] },
    { href: '/admin/templates', label: 'admin.nav.templates', fallback: 'Templates', roles: ['admin'] },
    { href: '/admin/locales', label: 'admin.nav.locales', fallback: 'Locales', roles: ['admin'] },
    { href: '/admin/content-translations', label: 'admin.nav.content', fallback: 'Content & Translations', roles: ['admin'] },
    { href: '/admin/invites', label: 'admin.nav.invites', fallback: 'Invites', roles: ['admin'] },
    { href: '/admin/imports', label: 'admin.nav.imports', fallback: 'Imports', roles: ['admin'] },
    { href: '/admin/site-settings', label: 'admin.nav.site_settings', fallback: 'Site Settings', roles: ['admin'] },
    { href: '/admin/reverb', label: 'admin.nav.reverb', fallback: 'Reverb', roles: ['admin'] },
    { href: '/pulse', label: 'admin.nav.pulse', fallback: 'Pulse', roles: ['admin'], external: true },
];

/** RBAC-filtered sub-navigation bar for all admin-level pages. */
export default function AdminSubNav() {
    const { t } = useTranslation();
    const { url, props } = usePage<{
        auth?: { user?: { role?: string; is_admin?: boolean } | null };
        monitoring?: { horizon_url?: string | null };
    }>();

    const user = props.auth?.user;
    if (!user) return null;

    const effectiveRole = user.is_admin ? 'admin' : (user.role ?? 'volunteer');
    const horizonItems: AdminNavItem[] = props.monitoring?.horizon_url
        ? [{ href: props.monitoring.horizon_url, label: 'admin.nav.horizon', fallback: 'Horizon', roles: ['admin'], external: true }]
        : [];
    const visibleItems = [...ADMIN_ITEMS, ...horizonItems].filter((item) => item.roles.includes(effectiveRole));

    if (visibleItems.length === 0) return null;

    return (
        <nav
            aria-label={t("ui.components.admin.admin_sub_nav.admin_navigation", "Admin navigation")}
            className="max-w-5xl mx-auto mb-6 border-b border-slate-200 flex flex-wrap items-center gap-1"
        >
            {visibleItems.map((item) => {
                const active = url.startsWith(item.href);
                const className = active
                    ? 'px-3 py-2 text-xs font-semibold border-b-2 border-[var(--theme-accent)] text-[var(--theme-accent)]'
                    : 'px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent';

                if (item.external) {
                    return (
                        <a key={item.href} href={item.href} className={className}>
                            {t(item.label, item.fallback)}
                        </a>
                    );
                }

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={className}
                    >
                        {t(item.label, item.fallback)}
                    </Link>
                );
            })}
        </nav>
    );
}
