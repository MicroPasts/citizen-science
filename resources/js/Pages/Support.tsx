import React from 'react';
import { Head, usePage } from '@inertiajs/react';
import AppLayout from '../Layouts/AppLayout';
import { useTranslation } from '../hooks/useTranslation';

interface Tier {
    id: string;
    name: string;
    amount: string;
    badge: string;
    badgeColor: string;
    covers: string;
    perks: string[];
}

const TIERS: Tier[] = [
    {
        id: 'friend',
        name: 'Friend of MicroPasts',
        amount: '$5 / month',
        badge: 'Open Badge: Friend of MicroPasts',
        badgeColor: 'bg-sky-50 text-sky-800 border-sky-200',
        covers: 'Helps keep domain, SSL, and community infrastructure running.',
        perks: ['Friend of MicroPasts Open Badge', 'Listed on Supporters Roll (optional)'],
    },
    {
        id: 'gemini',
        name: 'Gemini AI Supporter',
        amount: '$15 / month',
        badge: 'Open Badge: AI Enricher',
        badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        covers: 'Funds Gemini Vision HTR & archival pre-enrichment API usage.',
        perks: ['AI Enricher Open Badge', 'Supports automated manuscript & specimen pre-tagging'],
    },
    {
        id: 'hosting',
        name: 'Monthly Hosting Sponsor',
        amount: '$30 / month',
        badge: 'Open Badge: Hosting Patron',
        badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        covers: 'Covers a full month of AWS EC2 / Lightsail + PostGIS + Meilisearch hosting.',
        perks: ['Hosting Patron Open Badge', 'Priority feature & template requests'],
    },
    {
        id: 'patron',
        name: 'Institutional / Archive Patron',
        amount: '$100+ one-off or monthly',
        badge: 'Open Badge: Heritage Patron',
        badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
        covers: 'Supports long-term preservation, IIIF storage, and open-source development.',
        perks: ['Heritage Patron Open Badge', 'Acknowledgment in release notes & project docs'],
    },
];

export default function Support() {
    const { t } = useTranslation();
    const { siteSettings } = usePage<{
        siteSettings?: {
            support_payment_url?: string;
            support_intro?: string;
        };
    }>().props;

    const paymentUrl = siteSettings?.support_payment_url;
    const intro =
        siteSettings?.support_intro ||
        'MicroPasts CitSci is community-supported. Contributions help cover monthly cloud hosting, Gemini AI transcription credits, and open-source maintenance.';

    return (
        <AppLayout>
            <Head title="Support Us" />
            <div className="max-w-5xl mx-auto py-8 px-4 space-y-8">
                <div className="space-y-3">
                    <span className="inline-block px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                        {t('support.badge', 'Community Supported')}
                    </span>
                    <h1 className="text-3xl font-bold text-[#192036]">{t('support.title', 'Support MicroPasts CitSci')}</h1>
                    <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">{intro}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                    {TIERS.map((tier) => (
                        <div
                            key={tier.id}
                            className="p-6 bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col justify-between space-y-4"
                        >
                            <div className="space-y-2.5">
                                <div className="flex items-start justify-between gap-3">
                                    <h2 className="text-lg font-bold text-[#192036]">{t(`support.tier.${tier.id}.name`, tier.name)}</h2>
                                    <span className="text-sm font-mono font-bold text-[var(--theme-accent)] shrink-0">
                                        {t(`support.tier.${tier.id}.amount`, tier.amount)}
                                    </span>
                                </div>
                                <span
                                    className={`inline-block px-2.5 py-1 text-[11px] font-semibold border rounded-full ${tier.badgeColor}`}
                                >
                                    🏅 {t(`support.tier.${tier.id}.badge`, tier.badge)}
                                </span>
                                <p className="text-xs text-slate-600 leading-relaxed">{t(`support.tier.${tier.id}.covers`, tier.covers)}</p>
                                <ul className="space-y-1 pt-1">
                                    {tier.perks.map((perk, idx) => (
                                        <li key={perk} className="text-xs text-slate-700 flex items-center gap-1.5">
                                            <span className="text-emerald-600">✓</span>
                                            <span>{t(`support.tier.${tier.id}.perk${idx + 1}`, perk)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            {paymentUrl ? (
                                <a
                                    href={paymentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-[var(--theme-accent)] rounded-lg hover:opacity-90"
                                >
                                    {t('support.cta_prefix', 'Support at')} {t(`support.tier.${tier.id}.amount`, tier.amount)} →
                                </a>
                            ) : (
                                <span className="text-[11px] text-slate-400 italic">
                                    {t('support.no_payment_url', 'Payment link not yet configured by site admin.')}
                                </span>
                            )}
                        </div>
                    ))}
                </div>

                <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-800">{t('support.about_badges_title', 'About Open Badges')}</p>
                    <p>
                        {t(
                            'support.about_badges_body',
                            'Supporters receive verifiable Open Badges that can be displayed on your profile or exported to any Open Badges 2.0 / 3.0 compatible backpack.'
                        )}
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
