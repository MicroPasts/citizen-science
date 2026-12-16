import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useTranslation } from '../../hooks/useTranslation';

interface AdminNavItem {
    href: string;
    label: string;
    fallback: string;
    roles: string[];
}

const ADMIN_ITEMS: AdminNavItem[] = [
    { href: '/admin/users', label: 'admin.nav.users', fallback: 'Users', roles: ['admin'] },
    { href: '/admin/templates', label: 'admin.nav.templates', fallback: 'Templates', roles: ['admin'] },
    { href: '/admin/locales', label: 'admin.nav.locales', fallback: 'Locales', roles: ['admin'] },
    { href: '/admin/site-settings', label: 'admin.nav.site_settings', fallback: 'Site Settings', roles: ['admin'] },
];

/** RBAC-filtered sub-navigation bar for all admin-level pages. */
export default function AdminSubNav() {
    const { t } = useTranslation();
    const { url, props } = usePage<{
        auth?: { user?: { role?: string; is_admin?: boolean } | null };
    }>();

    const user = props.auth?.user;
    if (!user) return null;

    const effectiveRole = user.is_admin ? 'admin' : (user.role ?? 'volunteer');
    const visibleItems = ADMIN_ITEMS.filter((item) => item.roles.includes(effectiveRole));

    if (visibleItems.length === 0) return null;

    return (
        <nav
            aria-label="Admin navigation"
            className="max-w-5xl mx-auto mb-6 border-b border-slate-200 flex flex-wrap items-center gap-1"
        >
            {visibleItems.map((item) => {
                const active = url.startsWith(item.href);
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={
                            active
                                ? 'px-3 py-2 text-xs font-semibold border-b-2 border-[var(--theme-accent)] text-[var(--theme-accent)]'
                                : 'px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border-b-2 border-transparent'
                        }
                    >
                        {t(item.label, item.fallback)}
                    </Link>
                );
            })}
        </nav>
    );
}
