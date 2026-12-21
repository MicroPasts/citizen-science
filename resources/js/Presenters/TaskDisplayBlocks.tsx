import React, { Suspense, lazy } from 'react';
import IiifMinimalViewer from './IiifMinimalViewer';
import ZoomableImageViewer from '../Components/ZoomableImageViewer';
import { pickInfo, type DisplayBlock } from '../sdk/taskDisplay';

const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);

const LazyModelViewer = lazy(async () => {
    const [, mod] = await Promise.all([
        import('@micropasts/glb-model-viewer/style.css?inline'),
        import('@micropasts/glb-model-viewer'),
    ]);
    return { default: mod.ModelViewer };
});

/** Renders the configured left-column blocks, in order. */
export default function TaskDisplayBlocks({
    blocks,
    info,
    taskId,
}: {
    blocks: DisplayBlock[];
    info: Record<string, unknown>;
    taskId: number;
}) {
    const rendered = blocks.map((b, i) => {
        const v = pickInfo(info, b.key);
        if (v === undefined) return null;
        switch (b.type) {
            case 'image': {
                const src = safeUrl(v) ?? (v.startsWith('/') ? v : undefined);
                return src ? <ZoomableImageViewer key={i} src={src} alt={b.label || `Task ${taskId}`} title={b.label || 'Source Item'} /> : null;
            }
            case 'iiif': {
                const url = safeUrl(v);
                return url ? <IiifMinimalViewer key={i} manifestUrl={url} taskInfo={info} height="480px" /> : null;
            }
            case 'model3d': {
                const url = safeUrl(v) ?? (v.startsWith('/') ? v : undefined);
                if (!url) return null;
                return (
                    <div key={i} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-950">
                        <Suspense fallback={<div className="h-56 flex items-center justify-center text-xs text-slate-400">Loading 3D viewer…</div>}>
                            <LazyModelViewer
                                modelUrl={url}
                                title={b.label || `Task #${taskId}`}
                                showHeader={Boolean(b.label)}
                                showThemeToggle={false}
                                enableExport={false}
                                enableDeepLink={false}
                                showAnnotationTour={false}
                                showAnnotations={false}
                            />
                        </Suspense>
                    </div>
                );
            }
            case 'audio': {
                const url = safeUrl(v) ?? (v.startsWith('/') ? v : undefined);
                return url ? (
                    <div key={i} className="space-y-1">
                        {b.label && <div className="text-xs font-semibold text-slate-600">{b.label}</div>}
                        <audio controls preload="metadata" src={url} className="w-full" />
                    </div>
                ) : null;
            }
            case 'video': {
                const url = safeUrl(v) ?? (v.startsWith('/') ? v : undefined);
                return url ? (
                    <div key={i} className="space-y-1">
                        {b.label && <div className="text-xs font-semibold text-slate-600">{b.label}</div>}
                        <video controls preload="metadata" src={url} className="w-full rounded-xl bg-black max-h-80" />
                    </div>
                ) : null;
            }
            case 'title':
                return <h3 key={i} className="text-base font-semibold">{v}</h3>;
            case 'text':
                return (
                    <blockquote key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm leading-relaxed whitespace-pre-wrap">
                        {v}
                    </blockquote>
                );
            case 'link': {
                const url = safeUrl(v);
                return url ? (
                    <a
                        key={i}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--theme-accent)] underline hover:opacity-80"
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <span>{b.label || 'Open link'}</span>
                        <span aria-hidden="true">↗</span>
                    </a>
                ) : null;
            }
            default:
                return (
                    <div key={i} className="text-sm flex gap-3">
                        <span className="font-semibold text-slate-500 shrink-0">{b.label || b.key}</span>
                        <span className="break-words">{v}</span>
                    </div>
                );
        }
    });
    if (rendered.every((r) => r === null)) {
        return <div className="p-8 text-center text-xs text-slate-400">None of the configured fields are present on this task</div>;
    }
    return <>{rendered}</>;
}
