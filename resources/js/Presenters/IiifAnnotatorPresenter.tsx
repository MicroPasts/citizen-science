import { useTranslation } from '../hooks/useTranslation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskProgressIndicator from './TaskProgressIndicator';
import TaskAttribution from './TaskAttribution';
import { buildSinglePageIiifManifest } from './buildSinglePageIiifManifest';

interface IiifTaskInfo {
    image_url?: string;
    manifest_url?: string;
    iiif_service?: string;
    canvas_id?: string;
    question?: string;
    label?: string;
}

type AnnotationTool = 'rectangle' | 'polygon' | 'point';

interface W3CAnnotationRecord {
    id?: string;
    type?: string;
    motivation?: string;
    body?: Array<{ type?: string; value?: string; purpose?: string }> | { value?: string; purpose?: string };
    target?: string | { source?: string; selector?: { type?: string; value?: string } };
    [key: string]: unknown;
}

interface ViewerInstance {
    destroy?: () => void;
    getAnnotations?: () => W3CAnnotationRecord[];
    getAnnotationPage?: () => Record<string, unknown>;
    deleteAnnotation?: (id: string) => boolean;
    clearAnnotations?: () => void;
    setAnnotationTool?: (tool: AnnotationTool | null) => void;
}

function summarizeAnnotation(anno: W3CAnnotationRecord): {
    id: string;
    shape: string;
    text: string;
    tags: string[];
} {
    const id = String(anno.id ?? '');
    const bodies = Array.isArray(anno.body) ? anno.body : anno.body ? [anno.body] : [];
    const text =
        bodies
            .filter((b) => b.purpose !== 'tagging' && b.value)
            .map((b) => String(b.value))
            .join(' ') || '';
    const tags = bodies
        .filter((b) => b.purpose === 'tagging' && b.value)
        .map((b) => String(b.value));

    const selectorVal =
        typeof anno.target === 'object' && anno.target?.selector?.value
            ? String(anno.target.selector.value)
            : typeof anno.target === 'string'
              ? anno.target
              : '';

    let shape = 'region';
    if (selectorVal.includes('<polygon') || selectorVal.includes('polygon')) {
        shape = 'polygon';
    } else if (selectorVal.includes('<circle') || selectorVal.includes('point') || /xywh=[^&]*,0,0/.test(selectorVal)) {
        shape = 'point';
    } else if (selectorVal.includes('xywh=')) {
        shape = 'rectangle';
    }

    return { id, shape, text, tags };
}

/**
 * Native 2D IIIF W3C Web Annotation Presenter powered by @micropasts/iiif-viewer@1.0.27.
 * Captures rectangles, polygons, and points directly from the viewer and syncs them live.
 */
export default function IiifAnnotatorPresenter({ projectShortName }: { projectShortName: string }) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<IiifTaskInfo, Record<string, unknown>>(projectShortName);

    const iiifViewerRef = useRef<HTMLDivElement | null>(null);
    const viewerInstanceRef = useRef<ViewerInstance | null>(null);
    const [annotations, setAnnotations] = useState<W3CAnnotationRecord[]>([]);
    const [activeTool, setActiveTool] = useState<AnnotationTool | null>(null);
    const [notes, setNotes] = useState('');

    const syncFromViewer = useCallback(() => {
        if (viewerInstanceRef.current?.getAnnotations) {
            setAnnotations([...viewerInstanceRef.current.getAnnotations()]);
        }
    }, []);

    useEffect(() => {
        const manifestUrl = task?.info?.manifest_url;
        const singlePageManifest = task?.info ? buildSinglePageIiifManifest(task.info) : null;
        if (!iiifViewerRef.current || (!singlePageManifest && !manifestUrl)) {
            return;
        }

        let destroyed = false;
        let instance: ViewerInstance | null = null;

        Promise.all([
            import('@micropasts/iiif-viewer/style.css'),
            import('@micropasts/iiif-viewer'),
        ])
            .then(([, mod]) => {
                if (destroyed || !iiifViewerRef.current) return;
                iiifViewerRef.current.innerHTML = '';

                const ViewerCtor = (
                    mod as {
                        IIIFViewer?: new (
                            el: HTMLElement,
                            opts: Record<string, unknown>
                        ) => ViewerInstance;
                    }
                ).IIIFViewer;

                if (ViewerCtor) {
                    instance = new ViewerCtor(iiifViewerRef.current, {
                        ...(singlePageManifest ? { manifest: singlePageManifest } : { manifestUrl }),
                        height: '800px',
                        showSidebar: false,
                        showUrlInput: false,
                        annotate: {
                            tools: ['rectangle', 'polygon', 'point'],
                            onCreate: () => syncFromViewer(),
                            onUpdate: () => syncFromViewer(),
                            onDelete: () => syncFromViewer(),
                        },
                    });
                    viewerInstanceRef.current = instance;
                    setAnnotations([]);
                    setActiveTool(null);
                }
            })
            .catch(() => {});

        return () => {
            destroyed = true;
            viewerInstanceRef.current = null;
            instance?.destroy?.();
        };
    }, [task?.id, task?.info?.manifest_url, syncFromViewer]);

    const selectTool = (tool: AnnotationTool | null) => {
        setActiveTool(tool);
        viewerInstanceRef.current?.setAnnotationTool?.(tool);
    };

    const removeAnnotation = (id: string) => {
        if (!id) return;
        viewerInstanceRef.current?.deleteAnnotation?.(id);
        syncFromViewer();
    };

    const clearAll = () => {
        viewerInstanceRef.current?.clearAnnotations?.();
        setAnnotations([]);
    };

    if (loading) return <div className="p-8 text-center opacity-70">Loading IIIF canvas…</div>;
    if (error) return <div className="p-6 bg-red-50 text-red-700 border border-red-200">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All IIIF canvases annotated!</h2>
                <p className="text-sm opacity-75">
                    Completed {progress.done} of {progress.total} tasks.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};

    const handleSubmit = async () => {
        const liveList = viewerInstanceRef.current?.getAnnotations?.() ?? annotations;
        const livePage = viewerInstanceRef.current?.getAnnotationPage?.() ?? null;

        await submitAnswer({
            w3c_annotations: liveList,
            w3c_annotation_page: livePage,
            notes: notes.trim(),
            manifest_url: info.manifest_url ?? null,
            iiif_service: info.iiif_service ?? null,
        });
        setAnnotations([]);
        setNotes('');
        setActiveTool(null);
    };

    return (
        <div className="space-y-4">
            <TaskProgressIndicator
                label={`2D IIIF W3C Annotator${info.label ? ` · ${info.label}` : ''}`}
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />
            <TaskAttribution info={task.info} />

            {/* Annotation Tool Bar */}
            <div className="p-3.5 bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-2">
                        Draw Tool:
                    </span>
                    {(
                        [
                            [null, 'Pan / Zoom'],
                            ['rectangle', 'Rectangle'],
                            ['polygon', 'Polygon'],
                            ['point', 'Point'],
                        ] as const
                    ).map(([tool, label]) => (
                        <button
                            key={label}
                            type="button"
                            onClick={() => selectTool(tool)}
                            className={`px-3 py-1.5 text-xs font-semibold border cursor-pointer transition ${
                                activeTool === tool
                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d]'
                                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d]'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#2c1f6d]">
                        {annotations.length} {annotations.length === 1 ? 'annotation' : 'annotations'}
                    </span>
                    {annotations.length > 0 && (
                        <button
                            type="button"
                            onClick={clearAll}
                            className="px-2.5 py-1 text-red-600 border border-red-200 hover:bg-red-50 font-semibold cursor-pointer"
                        >
                            {t('common.clear_all', 'Clear All')}
                        </button>
                    )}
                </div>
            </div>

            {/* 800px Native @micropasts/iiif-viewer Stage */}
            <div className="bg-slate-950 border border-slate-200 shadow-xs relative overflow-hidden">
                {info.manifest_url || buildSinglePageIiifManifest(info) ? (
                    <div ref={iiifViewerRef} className="w-full h-[800px] relative overflow-hidden" />
                ) : (
                    <div className="p-12 text-center text-sm text-slate-400">
                        This task does not have a <code>manifest_url</code>. Add a IIIF manifest URL to enable interactive W3C annotations.
                    </div>
                )}
            </div>

            {/* Live Captured Regions / W3C Annotations & Submit */}
            <div className="p-5 bg-white border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[#192036]">
                        Captured Regions &amp; W3C Annotations ({annotations.length})
                    </h3>
                    <span className="text-xs text-slate-500">
                        Supports rectangles, polygons, and points
                    </span>
                </div>

                {annotations.length === 0 ? (
                    <p className="text-xs text-slate-500 p-4 bg-slate-50 border border-dashed border-slate-200">
                        Select <strong>Rectangle</strong>, <strong>Polygon</strong>, or <strong>Point</strong> above (or inside the viewer toolbar) and draw directly on the IIIF canvas. Each region will appear here automatically.
                    </p>
                ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200">
                        {annotations.map((anno, idx) => {
                            const s = summarizeAnnotation(anno);
                            return (
                                <div
                                    key={s.id || idx}
                                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white hover:bg-slate-50"
                                >
                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                        <span className="px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider bg-[#eef4f6] text-[#2c1f6d] border border-slate-200">
                                            {s.shape}
                                        </span>
                                        <span className="font-semibold text-slate-800 truncate">
                                            {s.text || `Region #${idx + 1}`}
                                        </span>
                                        {s.tags.map((tag) => (
                                            <span
                                                key={tag}
                                                className="px-2 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                                            >
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                    {s.id && (
                                        <button
                                            type="button"
                                            onClick={() => removeAnnotation(s.id)}
                                            className="text-red-600 font-semibold hover:underline cursor-pointer shrink-0"
                                        >
                                            Delete
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Curatorial / Observation Notes (Optional)
                    </label>
                    <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Add any additional context about this canvas or your annotations…"
                        className="w-full px-3.5 py-2 border border-slate-300 bg-white text-sm"
                    />
                </div>

                <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSubmit}
                        className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                    >
                        {submitting
                            ? 'Submitting…'
                            : `Submit ${annotations.length} W3C ${annotations.length === 1 ? 'Annotation' : 'Annotations'}`}
                    </button>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={skipTask}
                        className="ml-auto px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                    >
                        {t('common.skip_canvas', 'Skip Canvas')}
                    </button>
                </div>
            </div>
        </div>
    );
}
