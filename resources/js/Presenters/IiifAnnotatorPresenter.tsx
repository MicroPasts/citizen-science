import React, { useEffect, useRef, useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskProgressIndicator from './TaskProgressIndicator';

interface IiifTaskInfo {
    image_url?: string;
    manifest_url?: string;
    iiif_service?: string;
    iiif_info_json?: string;
    canvas_id?: string;
    question?: string;
    label?: string;
}

interface BoxAnnotation {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    label: string;
}

/**
 * 2D IIIF Image Annotator Presenter.
 * Volunteers draw bounding boxes directly on the IIIF canvas and submit
 * W3C Web Annotation FragmentSelector (`xywh=percent:...`) records.
 */
export default function IiifAnnotatorPresenter({ projectShortName }: { projectShortName: string }) {
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<IiifTaskInfo, Record<string, unknown>>(projectShortName);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const iiifViewerRef = useRef<HTMLDivElement | null>(null);
    const [viewerMode, setViewerMode] = useState<'annotate' | 'deepzoom'>('deepzoom');
    const [boxes, setBoxes] = useState<BoxAnnotation[]>([]);

    useEffect(() => {
        if (task?.info?.manifest_url) {
            setViewerMode('deepzoom');
        } else {
            setViewerMode('annotate');
        }
    }, [task?.id, task?.info?.manifest_url]);

    useEffect(() => {
        if (viewerMode !== 'deepzoom' || !iiifViewerRef.current || !task?.info?.manifest_url) {
            return;
        }
        let destroyed = false;
        let instance: { destroy?: () => void } | null = null;

        Promise.all([
            import('@micropasts/iiif-viewer/style.css'),
            import('@micropasts/iiif-viewer'),
        ])
            .then(([, mod]) => {
                if (destroyed || !iiifViewerRef.current) return;
                iiifViewerRef.current.innerHTML = '';

                const ViewerCtor = (mod as { IIIFViewer?: new (el: HTMLElement, opts: Record<string, unknown>) => { destroy?: () => void } }).IIIFViewer;
                if (ViewerCtor) {
                    instance = new ViewerCtor(iiifViewerRef.current, {
                        manifestUrl: task.info.manifest_url,
                        height: '800px',
                        showSidebar: false,
                        showUrlInput: false,
                    });
                }
            })
            .catch(() => {});

        return () => {
            destroyed = true;
            instance?.destroy?.();
        };
    }, [viewerMode, task?.id, task?.info?.manifest_url]);
    const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
    const [startPt, setStartPt] = useState<{ x: number; y: number } | null>(null);
    const [activeLabel, setActiveLabel] = useState('Feature');
    const [notes, setNotes] = useState('');

    if (loading) return <div className="p-8 text-center opacity-70">Loading IIIF canvas…</div>;
    if (error) return <div className="p-6 rounded-xl bg-red-50 text-red-700">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All IIIF canvases annotated!</h2>
                <p className="text-sm opacity-75">
                    Completed {progress.done} of {progress.total} tasks.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const imageUrl =
        info.image_url ||
        (info.iiif_service ? `${info.iiif_service.replace(/\/+$/, '')}/full/1200,/0/default.jpg` : '');

    const getRelPos = (e: React.MouseEvent) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return { x: 0, y: 0 };
        return {
            x: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
            y: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
        };
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        const pt = getRelPos(e);
        setStartPt(pt);
        setDraft({ x: pt.x, y: pt.y, w: 0, h: 0 });
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!startPt) return;
        const pt = getRelPos(e);
        setDraft({
            x: Math.min(startPt.x, pt.x),
            y: Math.min(startPt.y, pt.y),
            w: Math.abs(pt.x - startPt.x),
            h: Math.abs(pt.y - startPt.y),
        });
    };

    const handleMouseUp = () => {
        if (draft && draft.w > 1 && draft.h > 1) {
            setBoxes((prev) => [
                ...prev,
                {
                    id: `anno-${Date.now()}`,
                    ...draft,
                    label: activeLabel || 'Feature',
                },
            ]);
        }
        setStartPt(null);
        setDraft(null);
    };

    const handleSubmit = async () => {
        const w3cAnnotations = boxes.map((b) => ({
            '@context': 'http://www.w3.org/ns/anno.jsonld',
            type: 'Annotation',
            motivation: 'tagging',
            body: [{ type: 'TextualBody', value: b.label, purpose: 'tagging' }],
            target: {
                source: info.canvas_id || imageUrl,
                selector: {
                    type: 'FragmentSelector',
                    conformsTo: 'http://www.w3.org/TR/media-frags/',
                    value: `xywh=percent:${b.x.toFixed(2)},${b.y.toFixed(2)},${b.w.toFixed(2)},${b.h.toFixed(2)}`,
                },
            },
        }));

        await submitAnswer({
            w3c_annotations: w3cAnnotations,
            notes,
            iiif_service: info.iiif_service ?? null,
        });
        setBoxes([]);
        setNotes('');
    };

    return (
        <div className="space-y-4">
            <TaskProgressIndicator
                label={`2D IIIF Annotator${info.label ? ` · ${info.label}` : ''}`}
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />

            <div className="grid lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-600">
                            {viewerMode === 'deepzoom'
                                ? 'Deep-Zoom IIIF Viewer (@micropasts/iiif-viewer)'
                                : 'Click and drag on the image to draw a W3C region annotation'}
                        </span>
                        <div className="flex items-center gap-2">
                            {info.manifest_url && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setViewerMode((m) => (m === 'annotate' ? 'deepzoom' : 'annotate'))
                                    }
                                    className="px-2.5 py-1 border border-slate-200 bg-white font-semibold hover:bg-slate-50 cursor-pointer"
                                >
                                    {viewerMode === 'annotate' ? 'Switch to IIIF Deep-Zoom' : 'Switch to Region Annotator'}
                                </button>
                            )}
                            {info.iiif_info_json && (
                                <a
                                    href={info.iiif_info_json}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[var(--theme-accent)] font-semibold hover:underline"
                                >
                                    IIIF info.json ↗
                                </a>
                            )}
                        </div>
                    </div>

                    {viewerMode === 'deepzoom' && info.manifest_url ? (
                        <div
                            ref={iiifViewerRef}
                            className="w-full h-[800px] relative overflow-hidden border border-slate-200 bg-slate-950"
                        />
                    ) : (
                    <div
                        ref={containerRef}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        className="relative select-none cursor-crosshair overflow-hidden rounded-xl bg-slate-950/5"
                    >
                        {imageUrl ? (
                            <img
                                src={imageUrl}
                                alt={`IIIF Canvas ${task.id}`}
                                draggable={false}
                                className="w-full h-auto block pointer-events-none"
                            />
                        ) : (
                            <div className="p-12 text-center text-xs text-slate-400">
                                No image_url or iiif_service on this task
                            </div>
                        )}

                        {boxes.map((b) => (
                            <div
                                key={b.id}
                                style={{
                                    left: `${b.x}%`,
                                    top: `${b.y}%`,
                                    width: `${b.w}%`,
                                    height: `${b.h}%`,
                                }}
                                className="absolute border-2 border-[#f59e0b] bg-[#f59e0b]/20 pointer-events-none"
                            >
                                <span className="absolute -top-5 left-0 px-1.5 py-0.5 text-[10px] font-bold bg-[#f59e0b] text-[#0f172b] rounded">
                                    {b.label}
                                </span>
                            </div>
                        ))}

                        {draft && (
                            <div
                                style={{
                                    left: `${draft.x}%`,
                                    top: `${draft.y}%`,
                                    width: `${draft.w}%`,
                                    height: `${draft.h}%`,
                                }}
                                className="absolute border-2 border-dashed border-sky-400 bg-sky-400/20 pointer-events-none"
                            />
                        )}
                    </div>
                    )}
                </div>

                <div className="p-5 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                    <h2 className="text-base font-bold">
                        {info.question ?? 'Draw & label regions of interest'}
                    </h2>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Active Region Label</label>
                        <input
                            type="text"
                            value={activeLabel}
                            onChange={(e) => setActiveLabel(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>

                    <div className="space-y-2">
                        <span className="block text-xs font-semibold text-slate-500">
                            Regions ({boxes.length})
                        </span>
                        {boxes.length === 0 ? (
                            <p className="text-xs text-slate-400">No regions drawn yet.</p>
                        ) : (
                            <ul className="space-y-1.5 max-h-44 overflow-y-auto">
                                {boxes.map((b) => (
                                    <li
                                        key={b.id}
                                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                                    >
                                        <span className="font-medium">{b.label}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setBoxes((prev) => prev.filter((x) => x.id !== b.id))
                                            }
                                            className="text-red-600 font-semibold cursor-pointer"
                                        >
                                            ×
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold mb-1">Notes</label>
                        <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                        />
                    </div>

                    <div className="flex items-center gap-2.5 pt-1">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={handleSubmit}
                            className="flex-1 px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? 'Saving…' : 'Submit Annotations'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={skipTask}
                            className="px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                        >
                            Skip
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
