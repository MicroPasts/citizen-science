import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../Layouts/AppLayout';
import Pagination, { type Paginated } from '../Components/Pagination';
import BadgeIcon from '../Components/BadgeIcon';
import { useTranslation } from '../hooks/useTranslation';

interface LeaderProject {
    name: string;
    short_name: string;
    type: string;
    runs: number;
}

interface Leader {
    id: number;
    name: string;
    runs_count: number;
    projects_count: number;
    project_types: string[];
    projects: LeaderProject[];
}

interface EarnedBadge {
    uuid: string;
    name: string;
    icon: string | null;
    description: string;
    issued_at: string;
    assertion_url: string;
}

interface BadgeDef {
    id: number;
    slug: string;
    name: string;
    description: string;
    criteria: string;
    threshold_runs: number;
    icon: string | null;
}

export default function Leaderboard({
    leaders: leadersProp,
    optedIn,
    myBadges,
    allBadges,
}: {
    leaders: Paginated<Leader> | Leader[];
    optedIn: boolean;
    myBadges: EarnedBadge[];
    allBadges: BadgeDef[];
}) {
    const leaders = Array.isArray(leadersProp) ? leadersProp : leadersProp.data;
    const leadersPagination = Array.isArray(leadersProp) ? null : leadersProp;
    const { auth } = usePage<{ auth: { user: { id: number; name: string } | null } }>().props;
    const { t } = useTranslation();
    const [selectedLeader, setSelectedLeader] = useState<Leader | null>(null);

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-8">
                {/* Header & Opt-in Toggle */}
                <div className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            {t("ui.pages.leaderboard.community_and_open_badges", "Community & Open Badges")}</p>
                        <h1 className="text-3xl font-bold tracking-tight mt-0.5">
                            {t("ui.pages.leaderboard.volunteer_leaderboard_and_badges", "Volunteer Leaderboard & Badges")}</h1>
                        <p className="text-sm text-slate-500 mt-1">
                            {t("ui.pages.leaderboard.participation_in_the_public_leaderboard_is", "Participation in the public leaderboard is completely optional and opt-in.")}</p>
                    </div>
                    {auth.user && (
                        <button
                            type="button"
                            onClick={() => router.post('/leaderboard/opt-in')}
                            className={`px-4 py-2.5 rounded-xl text-sm font-semibold shadow-md hover:shadow-lg cursor-pointer transition ${
                                optedIn
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : 'bg-[var(--theme-accent)] text-[var(--theme-accent-fg)]'
                            }`}
                        >
                            {optedIn ? t("ui.pages.leaderboard.listed_on_leaderboard_opt_out", "✓ Listed on Leaderboard (Opt Out)") : t("ui.pages.leaderboard.opt_in_to_leaderboard", "Opt In to Leaderboard")}
                        </button>
                    )}
                </div>

                {/* User's Earned Open Badges */}
                {auth.user && (
                    <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold">{t('badge.page.yours', 'Your badges')}</h2>
                            <a
                                href="/api/v1/openbadges/issuer.json"
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                            >
                                {t('badge.page.issuer', 'Open Badges issuer profile')} ↗
                            </a>
                        </div>

                        {myBadges.length === 0 ? (
                            <p className="text-sm text-slate-500">
                                {t('badge.page.leaderboard_empty', 'Complete your first task to automatically earn your first verifiable Open Badge!')}
                            </p>
                        ) : (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {myBadges.map((b) => (
                                    <div
                                        key={b.uuid}
                                        className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2"
                                    >
                                        <BadgeIcon icon={b.icon} name={b.name} />
                                        <h3 className="font-bold text-sm">{b.name}</h3>
                                        <p className="text-xs text-slate-500">{b.description}</p>
                                        <div className="pt-2 flex items-center justify-between text-[11px]">
                                            <span className="text-slate-400">{b.issued_at}</span>
                                            <a
                                                href={b.assertion_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-semibold text-[var(--theme-accent)] hover:underline"
                                            >
                                                {t("ui.pages.leaderboard.json_ld", "JSON-LD ↗")}</a>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Opt-in Leaderboard Table */}
                <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-xl font-bold">{t("ui.pages.leaderboard.top_contributors_opt_in", "Top Contributors (Opt-In)")}</h2>
                    {leaders.length === 0 ? (
                        <p className="text-sm text-slate-500 py-4">
                            {t("ui.pages.leaderboard.no_volunteers_have_opted_in_to_the_public_", "No volunteers have opted in to the public leaderboard yet. Click")}<strong>{t("ui.pages.leaderboard.opt_in_to_leaderboard", "Opt In to Leaderboard")}</strong> {t("ui.pages.leaderboard.above_to_be_the_first", "above to be the first!")}</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                                        <th className="py-2.5 pr-4">{t("ui.pages.leaderboard.rank", "Rank")}</th>
                                        <th className="py-2.5 pr-4">{t("ui.pages.leaderboard.contributor", "Contributor")}</th>
                                        <th className="py-2.5 pr-4">{t("ui.pages.leaderboard.project_types", "Project Types")}</th>
                                        <th className="py-2.5 pr-4">{t("ui.pages.dashboard.contributions", "Contributions")}</th>
                                        <th className="py-2.5 text-right">{t("ui.pages.leaderboard.details", "Details")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {leaders.map((leader, idx) => (
                                        <tr key={leader.id} className="hover:bg-slate-50/70 transition">
                                            <td className="py-3 pr-4 font-bold text-slate-500">
                                                #{idx + 1}
                                            </td>
                                            <td className="py-3 pr-4 font-semibold">{leader.name}</td>
                                            <td className="py-3 pr-4">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {leader.project_types.length > 0 ? (
                                                        leader.project_types.slice(0, 3).map((t) => (
                                                            <span
                                                                key={t}
                                                                className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700"
                                                            >
                                                                {t}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-slate-400">—</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-3 pr-4 font-mono font-bold text-[var(--theme-accent)]">
                                                {leader.runs_count}
                                            </td>
                                            <td className="py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedLeader(leader)}
                                                    className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold hover:bg-slate-50 shadow-2xs cursor-pointer"
                                                >
                                                    {t("ui.pages.leaderboard.view_breakdown", "View breakdown →")}</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {leadersPagination && (
                        <Pagination
                            links={leadersPagination.links}
                            from={leadersPagination.from}
                            to={leadersPagination.to}
                            total={leadersPagination.total}
                            lastPage={leadersPagination.last_page}
                        />
                    )}
                </section>

                {/* All Available Badges */}
                <section className="p-6 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-xl font-bold">{t('badge.page.available', 'Available badges')}</h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {allBadges.map((b) => (
                            <div
                                key={b.id}
                                className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2"
                            >
                                <BadgeIcon icon={b.icon} name={b.name} />
                                <h3 className="font-bold text-sm">{b.name}</h3>
                                <p className="text-xs text-slate-500">{b.criteria}</p>
                                <a
                                    href={`/api/v1/openbadges/badges/${b.slug}.json`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-block pt-1 text-[11px] font-semibold text-[var(--theme-accent)] hover:underline"
                                >
                                    {t("ui.pages.leaderboard.badgeclass_json_ld", "BadgeClass JSON-LD ↗")}</a>
                            </div>
                        ))}
                    </div>
                </section>
                {/* Contributor Participation Fly-Out Drawer */}
                {selectedLeader && (
                    <div
                        className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
                        onClick={() => setSelectedLeader(null)}
                    >
                        <div
                            className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        {t("ui.pages.leaderboard.contributor_breakdown", "Contributor Breakdown")}</p>
                                    <h3 className="text-xl font-bold mt-0.5">{selectedLeader.name}</h3>
                                    <p className="text-xs text-slate-500 mt-1">
                                        {selectedLeader.runs_count} {t("ui.pages.leaderboard.total_contributions_across", "total contributions across")}{' '}
                                        {selectedLeader.projects_count} {t("ui.pages.leaderboard.project_s", "project(s)")}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedLeader(null)}
                                    className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                                >
                                    {t("ui.pages.leaderboard.close", "Close ×")}</button>
                            </div>

                            <div className="space-y-2">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    {t("ui.pages.leaderboard.project_types_participated_in", "Project Types Participated In")}</h4>
                                <div className="flex flex-wrap gap-2">
                                    {selectedLeader.project_types.length > 0 ? (
                                        selectedLeader.project_types.map((t) => (
                                            <span
                                                key={t}
                                                className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--theme-accent)]/10 text-[var(--theme-accent)]"
                                            >
                                                {t}
                                            </span>
                                        ))
                                    ) : (
                                        <p className="text-xs text-slate-400">{t("ui.pages.leaderboard.no_project_contributions_yet", "No project contributions yet.")}</p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    {t("nav.projects", "Projects")}</h4>
                                {selectedLeader.projects.length === 0 ? (
                                    <p className="text-sm text-slate-500">{t("ui.pages.leaderboard.no_project_runs_recorded_yet", "No project runs recorded yet.")}</p>
                                ) : (
                                    <ul className="space-y-2.5">
                                        {selectedLeader.projects.map((p) => (
                                            <li
                                                key={p.short_name}
                                                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                                            >
                                                <div>
                                                    <Link
                                                        href={`/projects/${p.short_name}/contribute`}
                                                        className="font-semibold text-sm hover:text-[var(--theme-accent)] hover:underline"
                                                    >
                                                        {p.name}
                                                    </Link>
                                                    <p className="text-xs text-slate-500">{p.type}</p>
                                                </div>
                                                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-slate-200">
                                                    {p.runs} {t("ui.pages.admin.users.runs", "runs")}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
