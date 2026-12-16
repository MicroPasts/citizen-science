import React from 'react';
import { Link } from '@inertiajs/react';
import { useTranslation } from '../hooks/useTranslation';

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
    prev_page_url?: string | null;
    next_page_url?: string | null;
}

interface Props {
    links: PaginationLink[];
    from?: number | null;
    to?: number | null;
    total?: number;
    lastPage?: number;
}

export default function Pagination({ links, from, to, total, lastPage }: Props) {
    const { t } = useTranslation();

    if ((lastPage !== undefined && lastPage <= 1) || !links || links.length <= 3) {
        return null;
    }

    return (
        <nav
            aria-label={t('pagination.label', 'Pagination')}
            className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 text-xs"
        >
            {total !== undefined && from !== undefined && to !== undefined && (
                <p className="text-slate-600">
                    {t('pagination.showing', 'Showing')} <strong>{from ?? 0}</strong>–<strong>{to ?? 0}</strong>{' '}
                    {t('pagination.of', 'of')} <strong>{total}</strong>
                </p>
            )}

            <div className="flex flex-wrap items-center gap-1 ml-auto">
                {links.map((link, idx) => {
                    const label = link.label
                        .replace(/&laquo;\s*/g, '← ')
                        .replace(/\s*&raquo;/g, ' →')
                        .replace(/&amp;/g, '&');

                    if (!link.url) {
                        return (
                            <span
                                key={`${idx}-${label}`}
                                aria-disabled="true"
                                className="min-w-8 min-h-8 px-2.5 inline-flex items-center justify-center border border-slate-200 bg-slate-50 text-slate-400 select-none"
                            >
                                {label}
                            </span>
                        );
                    }

                    return (
                        <Link
                            key={`${idx}-${label}`}
                            href={link.url}
                            preserveScroll
                            aria-current={link.active ? 'page' : undefined}
                            className={`min-w-8 min-h-8 px-2.5 inline-flex items-center justify-center border font-semibold transition ${
                                link.active
                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d] underline underline-offset-4'
                                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d]'
                            }`}
                        >
                            {label}
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
