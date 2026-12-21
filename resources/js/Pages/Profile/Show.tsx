import React from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import UserAvatar from '../../Components/UserAvatar';
import BadgeIcon from '../../Components/BadgeIcon';
import { useTranslation } from '../../hooks/useTranslation';

interface ProfileBadge {
    uuid: string;
    name: string;
    description: string;
    image_url?: string | null;
    issued_at: string;
    assertion_url: string;
}

interface ProfileProject {
    id: number;
    name: string;
    short_name: string;
    logo_url?: string | null;
    runs_count: number;
}

export default function VolunteerProfile({
    profile,
    projects,
    badges,
}: {
    profile: {
        id: number;
        name: string;
        role: string;
        avatar_url?: string | null;
        member_since: string;
        total_runs: number;
        is_public: boolean;
    };
    projects: ProfileProject[];
    badges: ProfileBadge[];
}) {
    const { t } = useTranslation();
    return (
        <AppLayout>
            <div className="max-w-4xl mx-auto space-y-6">
                {/* Profile Header */}
                <div className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <UserAvatar
                            src={profile.avatar_url}
                            name={profile.name}
                            size="lg"
                            expandable
                        />
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-bold text-[#192036]">{profile.name}</h1>
                                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#eef4f6] text-[#2c1f6d] border border-slate-200">
                                    {profile.role}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                {t("ui.pages.profile.show.contributor_since", "Contributor since")}{profile.member_since} ·{' '}
                                <strong className="text-slate-800">{profile.total_runs}</strong> {t("ui.pages.profile.show.total_contributions", "total contributions")}</p>
                        </div>
                    </div>
                    <Link
                        href="/leaderboard"
                        className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] transition"
                    >
                        {t("ui.pages.profile.show.leaderboard", "Leaderboard →")}</Link>
                </div>

                {/* OpenBadges Showcase */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-4">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#192036]">
                        {t('badge.page.profile_title', 'Earned badges (:count)').replace(':count', String(badges.length))}
                    </h2>
                    {badges.length === 0 ? (
                        <p className="text-xs text-slate-500">
                            {t('badge.page.profile_empty', 'No badges earned yet. Contribute to projects to unlock verifiable Open Badges!')}
                        </p>
                    ) : (
                        <div className="grid sm:grid-cols-2 gap-4">
                            {badges.map((b) => (
                                <div
                                    key={b.uuid}
                                    className="p-4 bg-[#fafbf9] border border-slate-200 flex items-center gap-4"
                                >
                                    <BadgeIcon icon={b.image_url ?? null} name={b.name} className="w-14 h-14 object-contain shrink-0" />
                                    <div className="min-w-0">
                                        <h3 className="text-sm font-bold text-[#192036]">{b.name}</h3>
                                        <p className="text-xs text-slate-600 mt-0.5">{b.description}</p>
                                        <div className="flex items-center gap-3 mt-1.5 text-[11px]">
                                            <span className="text-slate-400">{t('badge.page.issued', 'Issued :date').replace(':date', b.issued_at)}</span>
                                            <a
                                                href={b.assertion_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="font-semibold text-[#2c1f6d] hover:underline"
                                            >
                                                {t('badge.page.verify', 'Verify badge')} ↗
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Contributed Projects */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-4">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#192036]">
                        {t("ui.pages.profile.show.projects_contributed_to", "Projects Contributed To (")}{projects.length})
                    </h2>
                    {projects.length === 0 ? (
                        <p className="text-xs text-slate-500">{t("ui.pages.profile.show.no_public_project_contributions_yet", "No public project contributions yet.")}</p>
                    ) : (
                        <div className="divide-y divide-slate-100 border border-slate-200">
                            {projects.map((p) => (
                                <Link
                                    key={p.id}
                                    href={`/projects/${p.short_name}/contribute`}
                                    className="px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition"
                                >
                                    <span className="text-sm font-semibold text-[#192036]">{p.name}</span>
                                    <span className="font-mono text-xs text-[#2c1f6d] font-bold">
                                        {p.runs_count} {t("ui.pages.profile.show.runs", "runs →")}</span>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
