import React, { useEffect, useState } from 'react';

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
    const [open, setOpen] = useState(false);
    const media = parseMediaUrl(url);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    if (!media) return null;

    const isAudio = media.kind === 'audio';
    const buttonLabel = compact
        ? isAudio
            ? '♪ Audio'
            : '▶ Video'
        : isAudio
          ? '♪ Listen to Intro'
          : '▶ Watch Intro';

    return (
        <>
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setOpen(true);
                }}
                className={
                    compact
                        ? 'px-3 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#eef4f6] text-[#2c1f6d] border border-slate-300 hover:bg-[#2c1f6d] hover:text-white hover:border-[#2c1f6d] cursor-pointer transition'
                        : 'px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#eef4f6] text-[#2c1f6d] border border-[#2c1f6d]/30 hover:bg-[#2c1f6d] hover:text-white cursor-pointer transition'
                }
            >
                {buttonLabel}
            </button>

            {open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${projectName} intro media`}
                    onClick={() => setOpen(false)}
                    className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-3xl bg-[#192036] text-white border border-white/20 shadow-2xl overflow-hidden"
                    >
                        <div className="px-5 py-3 border-b border-white/15 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[10px] font-bold uppercase tracking-widest text-[#fcbb00]">
                                    Project Introduction
                                </p>
                                <h3 className="text-sm font-bold truncate">{projectName}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="px-3 py-1 text-xs font-bold uppercase tracking-wider bg-white/10 hover:bg-white/20 border border-white/20 cursor-pointer"
                            >
                                Close ×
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
                                        Audio introduction for <strong>{projectName}</strong>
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
