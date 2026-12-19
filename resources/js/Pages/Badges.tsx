import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import BadgeIcon from '../Components/BadgeIcon';
import AppLayout from '../Layouts/AppLayout';
import { useTranslation } from '../hooks/useTranslation';

interface Badge {
    id: number;
    slug: string;
    name: string;
    description: string;
    criteria: string;
    threshold_runs: number;
    rule_type: string;
    icon: string | null;
}

interface EarnedBadge {
    uuid: string;
    badge_id: number;
    name: string;
    description: string;
    icon: string | null;
    issued_at: string;
    assertion_url: string;
}

export default function Badges({ badges, earned }: { badges: Badge[]; earned: EarnedBadge[] }) {
    const { auth } = usePage<{ auth: { user: { id: number } | null } }>().props;
    const { t } = useTranslation();

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-6">
                <header className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm">
                    <h1 className="text-3xl font-bold">{t('badge.page.title', 'Open Badges')}</h1>
                    <p className="text-sm text-slate-600 mt-2">{t('badge.page.intro', 'Celebrate contributions and achievements with verifiable Open Badges.')}</p>
                </header>
                {auth.user ? (
                    <section className="p-6 bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
                        <h2 className="text-xl font-bold">{t('badge.page.yours', 'Your badges')}</h2>
                        {earned.length === 0 ? <p className="text-sm text-slate-500">{t('badge.page.no_earned', 'You have not earned a badge yet.')}</p> : (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {earned.map(badge => (
                                    <article key={badge.uuid} className="p-4 border border-slate-200 space-y-2">
                                        <BadgeIcon icon={badge.icon} name={badge.name} />
                                        <h3 className="font-bold">{badge.name}</h3>
                                        <p className="text-sm text-slate-600">{badge.description}</p>
                                        <p className="text-xs text-slate-500">{t('badge.page.issued', 'Issued :date').replace(':date', badge.issued_at)}</p>
                                        <a href={badge.assertion_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[var(--theme-accent)] hover:underline">{t('badge.page.verify', 'Verify badge')} ↗</a>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                ) : (
                    <p className="text-sm text-slate-600"><Link href="/login" className="font-semibold text-[var(--theme-accent)] hover:underline">{t('nav.login', 'Sign in')}</Link> {t('badge.page.sign_in_suffix', 'to see your earned badges.')}</p>
                )}
                <section className="p-6 bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
                    <h2 className="text-xl font-bold">{t('badge.page.available', 'Available badges')}</h2>
                    {badges.length === 0 ? <p className="text-sm text-slate-500">{t('badge.page.none', 'No badges are available yet.')}</p> : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {badges.map(badge => (
                                <article key={badge.id} className="p-4 border border-slate-200 space-y-2">
                                    <BadgeIcon icon={badge.icon} name={badge.name} />
                                    <h3 className="font-bold">{badge.name}</h3>
                                    <p className="text-sm text-slate-600">{badge.description}</p>
                                    <p className="text-xs text-slate-500">{badge.criteria}</p>
                                    <p className="text-xs font-semibold">{badge.threshold_runs === 0 ? t('badge.page.manual', 'Manually awarded') : badge.rule_type === 'contributions' ? t('badge.page.contributions', 'Contribution milestone: :count').replace(':count', String(badge.threshold_runs)) : t('badge.page.template', 'Automatically awarded for template-based achievements')}</p>
                                    <a href={`/api/v1/openbadges/badges/${badge.slug}.json`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[var(--theme-accent)] hover:underline">{t('badge.page.details', 'Badge details')} ↗</a>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}
