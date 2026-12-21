import React, { useCallback, useState } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import Tooltip from './Tooltip';
import { useTranslation } from '../hooks/useTranslation';

interface ProjectMediaModalProps {
    url: string;
    projectName: string;
    compact?: boolean;
}

type ParsedMedia =
    | { kind: 'youtube'; embedUrl: string }
    | { kind: 'vimeo'; embedUrl: string }
    | { kind: 'video'; src: string }
    | { kind: 'audio'; src: string }
    | null;

function parseMediaUrl(raw: string): ParsedMedia {
    try {
        const u = new URL(raw);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
        const host = u.hostname.toLowerCase();
        const path = u.pathname.toLowerCase();

        if (host === 'youtu.be') {
            const id = u.pathname.replace(/^\/+/, '').split('/')[0];
            if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
                return { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}` };
            }
        }
        if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'www.youtube-nocookie.com') {
            const id = u.searchParams.get('v') || u.pathname.match(/\/embed\/([a-zA-Z0-9_-]{6,20})/)?.[1];
            if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
                return { kind: 'youtube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}` };
            }
        }
        if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
            const id = u.pathname.match(/(\d{5,15})/)?.[1];
            if (id) {
                return { kind: 'vimeo', embedUrl: `https://player.vimeo.com/video/${id}` };
            }
        }
        if (/\.(mp3|ogg|wav|m4a)$/.test(path)) {
            return { kind: 'audio', src: raw };
        }
        if (/\.(mp4|webm|ogv)$/.test(path)) {
            return { kind: 'video', src: raw };
        }
        return null;
    } catch {
        return null;
    }
}

export default function ProjectMediaModal({
    url,
    projectName,
    compact = false,
}: ProjectMediaModalProps) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const media = parseMediaUrl(url);
    const handleClose = useCallback(() => setOpen(false), []);
    const dialogRef = useDialogFocus<HTMLDivElement>(open, handleClose);

    if (!media) return null;

    const isAudio = media.kind === 'audio';
    const accessibleLabel = isAudio
        ? `Listen to intro audio for ${projectName}`
        : `Watch intro video for ${projectName}`;
    const fullButtonLabel = isAudio ? (
        <>
            <span aria-hidden="true">♪ </span>{t("ui.components.project_media_modal.listen_to_intro", "Listen to Intro")}</>
    ) : (
        <>
            <span aria-hidden="true">▶ </span>{t("ui.components.project_media_modal.watch_intro", "Watch Intro")}</>
    );

    const triggerButton = (
        <button
            type="button"
            aria-label={compact ? accessibleLabel : undefined}
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setOpen(true);
            }}
            className={
                compact
                    ? 'min-w-9 min-h-9 px-2.5 py-2.5 inline-flex items-center justify-center shrink-0 bg-[#eef4f6] text-[#2c1f6d] border border-slate-300 hover:bg-[#2c1f6d] hover:text-white hover:border-[#2c1f6d] cursor-pointer transition'
                    : 'px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#eef4f6] text-[#2c1f6d] border border-[#2c1f6d]/30 hover:bg-[#2c1f6d] hover:text-white cursor-pointer transition'
            }
        >
            {compact ? (
                isAudio ? (
                    <svg
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M9 18V5l12-2v13" />
                        <circle cx="6" cy="18" r="3" />
                        <circle cx="18" cy="16" r="3" />
                    </svg>
                ) : (
                    <svg
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <path d="M8 5.14v14l11-7-11-7z" />
                    </svg>
                )
            ) : (
                fullButtonLabel
            )}
        </button>
    );

    return (
        <>
            {compact ? (
                <Tooltip content={isAudio ? 'Listen to intro audio' : 'Watch intro video'}>
                    {triggerButton}
                </Tooltip>
            ) : (
                triggerButton
            )}

            {open && (
                <div
                    ref={dialogRef}
                    tabIndex={-1}
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${projectName} intro media`}
                    onClick={handleClose}
                    className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-3xl bg-[#192036] text-white border border-white/20 shadow-2xl overflow-hidden"
                    >
                        <div className="px-5 py-3 border-b border-white/15 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-widest text-[#fcbb00]">
                                    {t("ui.components.project_media_modal.project_introduction", "Project Introduction")}</p>
                                <h3 className="text-sm font-bold truncate">{projectName}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={handleClose}
                                aria-label={`Close ${projectName} intro media`}
                                className="min-h-7 px-3 py-1 text-xs font-bold uppercase tracking-wider bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
                            >
                                {t("common.close", "Close")}<span aria-hidden="true">×</span>
                            </button>
                        </div>

                        <div className="bg-black">
                            {(media.kind === 'youtube' || media.kind === 'vimeo') && (
                                <div className="aspect-video w-full">
                                    <iframe
                                        src={media.embedUrl}
                                        title={`${projectName} intro video`}
                                        className="w-full h-full border-0"
                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                        allowFullScreen
                                    />
                                </div>
                            )}

                            {media.kind === 'video' && (
                                <video
                                    controls
                                    autoPlay
                                    src={media.src}
                                    className="w-full max-h-[70vh]"
                                />
                            )}

                            {media.kind === 'audio' && (
                                <div className="p-8 bg-[#192036] space-y-3">
                                    <p className="text-xs text-slate-300">
                                        {t("ui.components.project_media_modal.audio_introduction_for", "Audio introduction for")}<strong>{projectName}</strong>
                                    </p>
                                    <audio controls autoPlay src={media.src} className="w-full" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
