import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../Layouts/AppLayout';
import { useTranslation } from '../hooks/useTranslation';
import ProjectMediaModal from '../Components/ProjectMediaModal';
import { useProjectListUpdates } from '../hooks/useProjectListUpdates';

interface ProjectSummary {
    id: number;
    owner_id: number;
    owner?: { id: number; name: string } | null;
    name: string;
    short_name: string;
    description: string | null;
    logo_url?: string | null;
    feature_image_url?: string | null;
    website_url?: string | null;
    intro_media_url?: string | null;
    license?: string;
    presenter_type?: string;
    presenter_config?: { template?: string } | null;
    tasks_count: number;
    task_runs_count: number;
}

interface PaginatedProjects {
    data: ProjectSummary[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface HomeFilters {
    search: string;
    type: string;
    license: string;
    sort: string;
}

const CARD_MOCKUPS = [
    '/themes/micropasts/cards/16552786364_ebaaa1775b_z.jpg',
    '/themes/micropasts/cards/3d-models.png',
    '/themes/micropasts/cards/loop.jpg',
];

const PRESENTER_LABELS: Record<string, string> = {
    iiif_annotator: '2D IIIF Annotation',
    heritage_3d: '3D / Gaussian Splat',
    bronze_age_index: 'Bronze Age Index',
    middle_east_postcards: 'Postcards',
    horsfield: 'Geo-Tagging',
    nhm_specimen: 'NHM Specimen',
    inaturalist_observation: 'Biodiversity / iNat',
    medical_histology: 'Medical / Histology',
    aerial_cropmarks: 'Aerial Crop Marks',
    ocr_transcription: 'OCR / HTR (Transkribus)',
    audio_transcription: 'Audio Transcription',
    text_transcription: 'Transcription',
    image_classification: 'Classification',
    custom_html: 'Custom Presenter',
};

export default function Home({
    projects,
    filters = { search: '', type: '', license: '', sort: 'latest' },
}: {
    projects: PaginatedProjects;
    filters?: HomeFilters;
}) {
    useProjectListUpdates('projects', false, 'projects');
    const { t } = useTranslation();
    const { auth, systemTheme, siteSettings } = usePage<{
        siteSettings?: { support_enabled?: boolean };
        auth: { user: { id: number; is_admin?: boolean } | null };
        systemTheme?: { slug: string };
    }>().props;
    const hasCustomHero = systemTheme?.slug === 'micropasts';

    const [search, setSearch] = useState(filters.search);
    const [type, setType] = useState(filters.type);
    const [license, setLicense] = useState(filters.license);
    const [sort, setSort] = useState(filters.sort || 'latest');

    const applyFilters = (overrides: Partial<HomeFilters> = {}) => {
        const next = {
            search: overrides.search ?? search,
            type: overrides.type ?? type,
            license: overrides.license ?? license,
            sort: overrides.sort ?? sort,
        };
        router.get(
            '/',
            {
                search: next.search || undefined,
                type: next.type || undefined,
                license: next.license || undefined,
                sort: next.sort !== 'latest' ? next.sort : undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const hasActiveFilters = Boolean(search || type || license || sort !== 'latest');
    const items = projects?.data ?? [];

    return (
        <AppLayout>
            {siteSettings?.support_enabled && (
                <div className="bg-indigo-50/90 border-b border-indigo-200 px-4 py-2.5">
                    <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-indigo-950">{t('support.banner.title', 'Support MicroPasts CitSci:')}</span>
                            <Link href="/support" className="px-2 py-0.5 bg-white border border-indigo-200 rounded-full text-indigo-800 hover:bg-indigo-100">
                                {t('support.banner.friend', '🏅 Friend ($5/mo)')}
                            </Link>
                            <Link href="/support" className="px-2 py-0.5 bg-white border border-indigo-200 rounded-full text-indigo-800 hover:bg-indigo-100">
                                {t('support.banner.gemini', '✨ Gemini AI ($15/mo)')}
                            </Link>
                            <Link href="/support" className="px-2 py-0.5 bg-white border border-indigo-200 rounded-full text-indigo-800 hover:bg-indigo-100">
                                {t('support.banner.hosting', '☁️ 1 Month Hosting ($30/mo)')}
                            </Link>
                            <Link href="/support" className="px-2 py-0.5 bg-white border border-indigo-200 rounded-full text-indigo-800 hover:bg-indigo-100">
                                {t('support.banner.patron', '🏛️ Patron ($100+)')}
                            </Link>
                        </div>
                        <Link href="/support" className="font-semibold text-indigo-700 hover:underline shrink-0">
                            {t('support.banner.cta', 'View tiers & Open Badges →')}
                        </Link>
                    </div>
                </div>
            )}
            {!hasCustomHero && (
                <section className="relative overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface)] px-8 py-14 sm:px-14 sm:py-20 text-center shadow-sm">
                    <div className="relative max-w-3xl mx-auto space-y-6">
                        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
                            Turn collective insight into structured research data
                        </h1>
                        <p className="text-base sm:text-lg opacity-75 max-w-2xl mx-auto leading-relaxed">
                            Launch micro-tasking projects in minutes. Import tasks from Museum APIs, IIIF, Linked Art, CSV, or {t('common.go', 'Go')}ogle Docs &amp; Sheets.
                        </p>
                    </div>
                </section>
            )}

            {/* Band 1: Archival Paper (#fafbf9) — Page Heading & Intro */}
            <section className="bg-[#fafbf9] border-b border-slate-200 py-12 px-6">
                <div className="max-w-5xl mx-auto space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2c1f6d]">
                        MicroPasts Crowdsourcing
                    </p>
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#192036]">
                        Open Heritage Crowdsourcing Projects
                    </h1>
                    <p className="text-base text-slate-600 max-w-3xl leading-relaxed">
                        Explore active citizen science projects from museums, archives, and archaeological research teams. Filter by task type or open license, transcribe historic records, annotate IIIF images, or review 3D heritage models — every contribution is published openly for research.
                    </p>
                </div>
            </section>

            {/* Band 2: Cool Heritage Pastel (#eef4f6) — Published Projects + Filters + Pagination */}
            <section id="projects" className="bg-[#eef4f6] border-b border-slate-200 py-16 px-6">
                <div className="max-w-5xl mx-auto space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-300/70 pb-4">
                        <div>
                            <h2 className="text-2xl font-bold tracking-tight text-[#192036]">
                                Published Projects
                            </h2>
                            <p className="text-sm text-slate-600 mt-1">
                                Filter by presenter type, open license, or keyword to find a project.
                            </p>
                        </div>
                        <span className="text-xs font-mono font-semibold px-3 py-1 bg-white border border-slate-200 text-[#2c1f6d]">
                            {projects?.total ?? 0} {(projects?.total ?? 0) === 1 ? 'project' : 'projects'}
                        </span>
                    </div>

                    {/* Filter Bar */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters();
                        }}
                        className="p-4 bg-white border border-slate-200 shadow-xs grid gap-3 sm:grid-cols-12 items-center"
                    >
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search projects…"
                            className="sm:col-span-4 px-3 py-2 border border-slate-200 text-sm bg-white"
                        />
                        <select
                            value={type}
                            onChange={(e) => {
                                setType(e.target.value);
                                applyFilters({ type: e.target.value });
                            }}
                            className="sm:col-span-3 px-3 py-2 border border-slate-200 text-sm bg-white"
                        >
                            <option value="">All Project Types</option>
                            <option value="iiif_annotator">2D IIIF Annotation</option>
                            <option value="heritage_3d">3D / Gaussian Splat</option>
                            <option value="bronze_age_index">Bronze Age Index</option>
                            <option value="middle_east_postcards">Middle East Postcards</option>
                            <option value="horsfield">Horsfield Geo-Tagging</option>
                            <option value="nhm_specimen">NHM Specimen Transcription</option>
                            <option value="inaturalist_observation">iNaturalist Biodiversity</option>
                            <option value="medical_histology">Medical / Cancer Cell Spotting</option>
                            <option value="aerial_cropmarks">Aerial Archaeology Crop Marks</option>
                            <option value="ocr_transcription">OCR / HTR Document Transcription</option>
                            <option value="audio_transcription">Audio / Oral History Transcription</option>
                            <option value="image_classification">Image Classification</option>
                            <option value="custom_html">Custom HTML / JS</option>
                        </select>
                        <select
                            value={license}
                            onChange={(e) => {
                                setLicense(e.target.value);
                                applyFilters({ license: e.target.value });
                            }}
                            className="sm:col-span-2 px-3 py-2 border border-slate-200 text-sm bg-white"
                        >
                            <option value="">All Licenses</option>
                            <option value="CC0-1.0">CC0 1.0</option>
                            <option value="CC-BY-4.0">CC BY 4.0</option>
                            <option value="CC-BY-SA-4.0">CC BY-SA 4.0</option>
                        </select>
                        <select
                            value={sort}
                            onChange={(e) => {
                                setSort(e.target.value);
                                applyFilters({ sort: e.target.value });
                            }}
                            className="sm:col-span-2 px-3 py-2 border border-slate-200 text-sm bg-white"
                        >
                            <option value="latest">Newest</option>
                            <option value="most_active">Most Active</option>
                            <option value="most_tasks">Most Tasks</option>
                        </select>
                        <button
                            type="submit"
                            className="sm:col-span-1 px-3 py-2 bg-[#2c1f6d] text-white text-xs font-semibold cursor-pointer hover:opacity-95"
                        >
                            {t('common.go', 'Go')}
                        </button>
                        {hasActiveFilters && (
                            <div className="sm:col-span-12 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        setType('');
                                        setLicense('');
                                        setSort('latest');
                                        router.get('/', {}, { preserveScroll: true });
                                    }}
                                    className="text-xs font-semibold text-slate-500 hover:underline cursor-pointer"
                                >
                                    Clear all filters ×
                                </button>
                            </div>
                        )}
                    </form>

                    {items.length === 0 ? (
                        <div className="p-12 bg-white border border-dashed border-slate-300 text-center space-y-2">
                            <p className="font-semibold">No matching projects found</p>
                            <p className="text-sm text-slate-500">
                                Try adjusting your filters or clearing the search query.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
                                {items.map((project, idx) => {
                                    const tplKey =
                                        project.presenter_type === 'custom_html'
                                            ? 'custom_html'
                                            : project.presenter_config?.template ?? 'image_classification';
                                    const typeLabel = PRESENTER_LABELS[tplKey] ?? 'Crowdsourcing';

                                    return (
                                        <article
                                            key={project.id}
                                            className="group overflow-hidden bg-white border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                                        >
                                            <div>
                                                <div className="relative h-44 w-full overflow-hidden bg-[#192036]">
                                                    <img
                                                        src={project.feature_image_url || CARD_MOCKUPS[idx % CARD_MOCKUPS.length]}
                                                        alt={project.name}
                                                        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                                                    />
                                                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                                                    <span className="absolute top-3 left-3 text-[11px] font-semibold px-2.5 py-1 bg-[#192036]/90 text-[#fcbb00]">
                                                        {typeLabel}
                                                    </span>
                                                    {project.logo_url && (
                                                        <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur-xs border border-slate-200 border-l-2 border-l-[#f59e0b] px-2.5 py-1.5 shadow-md flex items-center justify-center">
                                                            <img
                                                                src={project.logo_url}
                                                                alt={`${project.name} logo`}
                                                                className="h-7 max-w-[110px] w-auto object-contain rounded-none"
                                                            />
                                                        </div>
                                                    )}
                                                    <span className="absolute bottom-3 right-3 text-xs font-medium px-2.5 py-1 bg-black/75 text-white">
                                                        {project.tasks_count} tasks · {project.task_runs_count} runs
                                                    </span>
                                                </div>

                                                <div className="p-5 space-y-2.5">
                                                    <h3 className="text-lg font-bold tracking-tight group-hover:text-[var(--theme-accent)] transition">
                                                        {project.name}
                                                    </h3>
                                                    <p className="text-xs text-slate-500 font-medium">
                                                        Curated by{' '}
                                                        <span className="text-slate-800 font-semibold">
                                                            {project.owner?.name ?? 'Community'}
                                                        </span>
                                                        {project.license ? ` · ${project.license}` : ''}
                                                    </p>
                                                    <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                                                        {project.description ||
                                                            'Help classify, transcribe, and enrich this research collection.'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                                                <Link
                                                    href={`/projects/${project.short_name}/contribute`}
                                                    className="flex-1 text-center px-4 py-2.5 text-sm font-semibold bg-[var(--theme-accent)] text-[var(--theme-accent-fg)] shadow-sm hover:opacity-95 transition"
                                                >
                                                    Contribute →
                                                </Link>
                                                {project.intro_media_url && (
                                                    <ProjectMediaModal
                                                        url={project.intro_media_url}
                                                        projectName={project.name}
                                                        compact
                                                    />
                                                )}
                                                {(auth.user?.id === project.owner_id || auth.user?.is_admin) && (
                                                    <Link
                                                        href={`/projects/${project.short_name}/manage`}
                                                        className="px-3.5 py-2.5 text-sm font-semibold border border-slate-200 bg-white hover:bg-slate-50 transition"
                                                    >
                                                        Manage
                                                    </Link>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {/* Pagination */}
                            {projects.last_page > 1 && (
                                <div className="pt-6 flex justify-center gap-1.5">
                                    {projects.links.map((link, idx) => (
                                        <Link
                                            key={idx}
                                            href={link.url || '#'}
                                            preserveScroll
                                            className={`px-3.5 py-2 text-xs font-semibold border transition ${
                                                link.active
                                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                            } ${!link.url ? 'opacity-40 pointer-events-none' : ''}`}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>
        </AppLayout>
    );
}
