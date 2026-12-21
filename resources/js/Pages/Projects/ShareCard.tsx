import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useTranslation } from '../../hooks/useTranslation';

interface ShareCardProps {
    project: {
        id: number;
        name: string;
        short_name: string;
        description: string | null;
        logo_url: string | null;
        feature_image_url?: string | null;
        license: string;
        tasks_count: number;
        completed_tasks_count: number;
    };
    contributeUrl: string;
    qrSvg: string;
    qrDownloadUrl: string;
}

const CARD_MOCKUPS = [
    '/themes/micropasts/cards/16552786364_ebaaa1775b_z.jpg',
    '/themes/micropasts/cards/3d-models.png',
    '/themes/micropasts/cards/loop.jpg',
];

export default function ShareCard({ project, contributeUrl, qrSvg, qrDownloadUrl }: ShareCardProps) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const [downloadingPng, setDownloadingPng] = useState(false);
    const effectiveFeatureImage =
        project.feature_image_url || CARD_MOCKUPS[project.id % CARD_MOCKUPS.length];

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(contributeUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt('Copy project link:', contributeUrl);
        }
    };

    const downloadCardPng = async () => {
        setDownloadingPng(true);
        try {
            const dpr = 2;
            const topOffset = 160;
            const width = 1200;
            const height = 675 + topOffset;
            const canvas = document.createElement('canvas');
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.scale(dpr, dpr);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            // Card background
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);

            // Top feature image banner
            await new Promise<void>((resolve) => {
                const fImg = new Image();
                fImg.crossOrigin = 'anonymous';
                fImg.onload = () => {
                    const bannerH = 160;
                    const scale = Math.max(width / fImg.width, bannerH / fImg.height);
                    const dw = fImg.width * scale;
                    const dh = fImg.height * scale;
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(0, 0, width, bannerH);
                    ctx.clip();
                    ctx.drawImage(fImg, (width - dw) / 2, (bannerH - dh) / 2, dw, dh);
                    const grad = ctx.createLinearGradient(0, 0, 0, bannerH);
                    grad.addColorStop(0, 'rgba(0,0,0,0.1)');
                    grad.addColorStop(1, 'rgba(0,0,0,0.5)');
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, width, bannerH);
                    ctx.restore();
                    resolve();
                };
                fImg.onerror = () => resolve();
                fImg.src = effectiveFeatureImage;
            });

            // Subtle border
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 4;
            ctx.strokeRect(2, 2, width - 4, height - 4);

            // Left column text
            ctx.fillStyle = '#6366f1';
            ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
            ctx.fillText('CITIZEN SCIENCE PROJECT', 72, 92 + topOffset);

            // Project Title (wrapped)
            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
            const titleLines = wrapText(ctx, project.name, 640, 2);
            titleLines.forEach((line, idx) => {
                ctx.fillText(line, 72, 160 + topOffset + idx * 56);
            });

            // Description (wrapped)
            const descY = 160 + topOffset + titleLines.length * 56 + 24;
            const cleanDesc = (project.description || 'Scan the QR code to join and contribute to this open-heritage citizen science project.')
                .replace(/[#*_`>\[\]()]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
            ctx.fillStyle = '#475569';
            ctx.font = '24px system-ui, -apple-system, sans-serif';
            const descLines = wrapText(ctx, cleanDesc, 640, 4);
            descLines.forEach((line, idx) => {
                ctx.fillText(line, 72, descY + idx * 36);
            });

            // Metadata pills
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(72, 520 + topOffset, 640, 2);

            ctx.fillStyle = '#334155';
            ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
            ctx.fillText(`${project.tasks_count} tasks  ·  ${project.license}`, 72, 565);

            ctx.fillStyle = '#2c1f6d';
            ctx.font = '18px ui-monospace, SFMono-Regular, monospace';
            ctx.font = '16px ui-monospace, SFMono-Regular, Menlo, monospace';
            const urlLines = wrapText(ctx, contributeUrl, 640, 2);
            urlLines.forEach((line, idx) => {
                ctx.fillText(line, 72, 608 + topOffset + idx * 24);
            });

            // Right column QR code container
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(776, 86 + topOffset, 352, 480);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.strokeRect(776, 86 + topOffset, 352, 480);

            // Render QR SVG onto canvas
            const svgBlob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
            const svgUrl = URL.createObjectURL(svgBlob);
            await new Promise<void>((resolve, reject) => {
                const img = new Image();
                img.onload = () => {
                    ctx.drawImage(img, 812, 122 + topOffset, 280, 280);
                    URL.revokeObjectURL(svgUrl);
                    resolve();
                };
                img.onerror = (err) => {
                    URL.revokeObjectURL(svgUrl);
                    reject(err);
                };
                img.src = svgUrl;
            });

            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Scan to Contribute', 952, 460 + topOffset);

            ctx.fillStyle = '#64748b';
            ctx.font = '17px system-ui, -apple-system, sans-serif';
            ctx.fillText('Point your phone camera', 952, 495 + topOffset);
            ctx.fillText('at the QR code to start', 952, 520 + topOffset);

            // Trigger PNG download
            const link = document.createElement('a');
            link.download = `${project.short_name}-share-card.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } finally {
            setDownloadingPng(false);
        }
    };

    const plainDescription = (project.description || '')
        .replace(/[#*_`>\[\]()]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    return (
        <AppLayout>

            <style>{t("ui.pages.projects.share_card.media_print_header_footer_nav_print_hidden", "@media print { header, footer, nav, .print\\:hidden { display: none !important; } body { background: #ffffff !important; } main { padding: 0 !important; margin: 0 !important; max-width: none !important; } #printable-share-card { box-shadow: none !important; border: 2px solid #cbd5e1 !important; margin: 0 auto !important; page-break-inside: avoid; } }")}</style>

            <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
                {/* Action Toolbar (hidden when printing) */}
                <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-[var(--theme-surface,white)] border border-[var(--theme-border,rgb(226_232_240))] rounded-xl p-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href={`/projects/${project.short_name}/contribute`}
                            className="text-sm font-medium opacity-75 hover:opacity-100"
                        >
                            {t("ui.pages.projects.share_card.back_to_project", "← Back to project")}</Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={copyLink}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-current/20 hover:bg-black/5 transition cursor-pointer"
                        >
                            {copied ? t("ui.pages.projects.share_card.link_copied", "✓ Link Copied") : t("ui.pages.admin.invites.copy_link", "Copy Link")}
                        </button>
                        <a
                            href={qrDownloadUrl}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-current/20 hover:bg-black/5 transition"
                        >
                            {t("ui.pages.projects.share_card.download_qr_svg", "Download QR (SVG)")}</a>
                        <button
                            type="button"
                            onClick={downloadCardPng}
                            disabled={downloadingPng}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
                        >
                            {downloadingPng ? t("ui.pages.projects.share_card.rendering", "Rendering…") : t("ui.pages.projects.share_card.download_card_png", "Download Card (PNG)")}
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--theme-accent,#2c1f6d)] text-white hover:opacity-90 transition cursor-pointer"
                        >
                            {t("ui.pages.projects.share_card.print_save_pdf", "Print / Save PDF")}</button>
                    </div>
                </div>

                {/* Printable Share Card */}
                <article
                    id="printable-share-card"
                    className="bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-lg overflow-hidden"
                >
                    <div className="relative h-44 w-full overflow-hidden bg-[#192036]">
                        <img
                            src={effectiveFeatureImage}
                            alt={project.name}
                            className="h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                    </div>
                    <div className="p-8 md:p-10 grid grid-cols-1 md:grid-cols-[1fr_260px] gap-8 items-center">
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                {project.logo_url && (
                                    <img
                                        src={project.logo_url}
                                        alt={project.name}
                                        className="h-12 w-12 object-contain border border-slate-200 rounded-lg p-1 bg-white"
                                    />
                                )}
                                <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                                    {t("ui.pages.projects.share_card.citizen_science_project", "Citizen Science Project")}</span>
                            </div>

                            <h1 className="text-3xl font-bold tracking-tight text-slate-950">
                                {project.name}
                            </h1>

                            <p className="text-sm leading-relaxed text-slate-600">
                                {plainDescription
                                    ? plainDescription.length > 260
                                        ? `${plainDescription.slice(0, 257)}…`
                                        : plainDescription
                                    : t("ui.pages.projects.share_card.scan_the_qr_code_to_join_and_contribute_to", "Scan the QR code to join and contribute to this open-heritage citizen science project.")}
                            </p>

                            <div className="pt-4 border-t border-slate-200 space-y-2">
                                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700">
                                    <span className="px-2.5 py-1 rounded-md bg-slate-100">
                                        {project.tasks_count} {t("ui.pages.classrooms.index.tasks", "tasks")}</span>
                                    <span className="px-2.5 py-1 rounded-md bg-slate-100">
                                        {t("ui.pages.projects.create.license", "License:")}{project.license}
                                    </span>
                                </div>
                                <p className="text-xs font-mono text-[#2c1f6d] break-all">
                                    {contributeUrl}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
                            <div
                                className="w-48 h-48 bg-white p-2 rounded-lg border border-slate-200 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                                dangerouslySetInnerHTML={{ __html: qrSvg }}
                            />
                            <p className="mt-3 text-sm font-bold text-slate-900">
                                {t("ui.pages.projects.share_card.scan_to_contribute", "Scan to Contribute")}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {t("ui.pages.projects.share_card.open_with_your_phone_camera", "Open with your phone camera")}</p>
                        </div>
                    </div>
                </article>
            </div>
        </AppLayout>
    );
}

function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number
): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
            current = candidate;
        } else {
            if (current) lines.push(current);
            current = word;
            if (lines.length === maxLines - 1) break;
        }
    }
    if (current && lines.length < maxLines) {
        lines.push(current);
    }
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
        lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s+\S*$/, '')}…`;
    }
    return lines;
}
