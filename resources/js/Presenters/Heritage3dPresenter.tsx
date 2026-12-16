import { useTranslation } from '../hooks/useTranslation';
import React, { Suspense, useEffect, useId, useState } from 'react';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import ShadowPortal from './ShadowPortal';
import TaskProgressIndicator from './TaskProgressIndicator';
import type { Annotation } from '@micropasts/glb-model-viewer';

const LazyModelViewer = React.lazy(async () => {
    const [{ default: css }, mod] = await Promise.all([
        import('@micropasts/glb-model-viewer/style.css?inline'),
        import('@micropasts/glb-model-viewer'),
    ]);
    const Component: React.FC<React.ComponentProps<typeof mod.ModelViewer>> = (props) => (
        <ShadowPortal css={css} className="w-full h-full">
            <mod.ModelViewer {...props} />
        </ShadowPortal>
    );
    return { default: Component };
});

const LazySplatViewer = React.lazy(async () => {
    const [{ default: css }, mod] = await Promise.all([
        import('@micropasts/splat-viewer/styles.css?inline'),
        import('@micropasts/splat-viewer'),
    ]);
    const Component: React.FC<React.ComponentProps<typeof mod.SplatViewer>> = (props) => (
        <ShadowPortal css={css} className="w-full h-full">
            <mod.SplatViewer {...props} />
        </ShadowPortal>
    );
    return { default: Component };
});

interface Heritage3dTaskInfo {
    model_url?: string;
    splat_url?: string;
    source_uri?: string;
    format?: 'glb' | 'gltf' | 'ply' | 'spz' | 'splat' | 'ksplat' | 'sog' | 'rad';
    question?: string;
    title?: string;
    subtitle?: string;
}

export default function Heritage3dPresenter({ projectShortName }: { projectShortName: string }) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<Heritage3dTaskInfo, Record<string, unknown>>(projectShortName);

    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [statusMessage, setStatusMessage] = useState('');
    const surfaceQualityId = useId();
    const completenessId = useId();
    const paradataNotesId = useId();
    const [paradata, setParadata] = useState({
        surfaceQuality: 'good',
        completeness: 'complete',
        scaleVerified: false,
        paradataNotes: '',
    });

    useEffect(() => {
        setAnnotations([]);
    }, [task?.id]);

    if (loading) {
        return (
            <div role="status" aria-live="polite" className="p-8 text-center opacity-70">
                Loading 3D heritage asset…
            </div>
        );
    }
    if (error) {
        return (
            <div role="alert" className="p-6 bg-red-50 text-red-700">
                {error}
            </div>
        );
    }
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All 3D models reviewed!</h2>
                <p className="text-sm opacity-75">
                    Completed {progress.done} of {progress.total} tasks.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const assetUrl = info.model_url || info.splat_url || '';
    const isSplat = Boolean(info.splat_url) || /\.(ply|spz|splat|ksplat|sog|rad)$/i.test(assetUrl);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        let w3cAnnotations: unknown[] = [];

        if (!isSplat && annotations.length > 0) {
            const mod = await import('@micropasts/glb-model-viewer');
            if (typeof mod.toW3CWebAnnotations === 'function') {
                w3cAnnotations = mod.toW3CWebAnnotations(
                    annotations,
                    info.source_uri || assetUrl
                );
            }
        }

        await submitAnswer({
            annotation_type: 'w3c_3d',
            asset_url: assetUrl,
            asset_kind: isSplat ? 'gaussian_splat' : 'glb_mesh',
            w3c_annotations: w3cAnnotations,
            native_annotations: annotations,
            paradata,
        });

        setAnnotations([]);
        setParadata({
            surfaceQuality: 'good',
            completeness: 'complete',
            scaleVerified: false,
            paradataNotes: '',
        });
    };

    return (
        <div className="space-y-4">
            <TaskProgressIndicator
                label={`3D / Splat Heritage Viewer${info.title ? ` · ${info.title}` : ''}`}
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />

            <div className="grid lg:grid-cols-5 gap-6 items-start">
                {/* Shadow-DOM Isolated @micropasts 3D / Splat Viewport */}
                <div className="lg:col-span-3 bg-[#0f172b] text-white border border-slate-800 shadow-sm overflow-hidden">
                    <div className="h-[620px] w-full relative overflow-hidden">
                        {assetUrl ? (
                            <Suspense
                                fallback={
                                    <div
                                        role="status"
                                        aria-live="polite"
                                        className="h-full flex items-center justify-center text-sm text-slate-300"
                                    >
                                        Loading {isSplat ? 'Gaussian Splat' : '3D GLB'} viewer…
                                    </div>
                                }
                            >
                                {isSplat ? (
                                    <LazySplatViewer
                                        splatUrl={assetUrl}
                                        title={info.title || `Task #${task.id}`}
                                        subtitle={info.subtitle || 'Gaussian Splat'}
                                        badge="SPLAT"
                                        initialTheme="dark"
                                    />
                                ) : (
                                    <LazyModelViewer
                                        modelUrl={assetUrl}
                                        title={info.title || `Task #${task.id}`}
                                        subtitle={info.subtitle || '3D Heritage Mesh · W3C Annotations Enabled'}
                                        badge="GLB"
                                        locale="en"
                                        initialBackground="#090d16"
                                        theme={{ accent: '#0abaf5' }}
                                        showHeader={false}
                                        showThemeToggle={false}
                                        enableExport={false}
                                        enableDeepLink={false}
                                        showAnnotationTour={false}
                                        annotations={annotations}
                                        showAnnotations={true}
                                        enableAnnotationCreate={true}
                                        enableAnnotationEdit={true}
                                        enableAnnotationDelete={true}
                                        onCreateAnnotation={(created) => {
                                            const item = created as Annotation;
                                            setAnnotations((prev) => {
                                                const next = [...prev, item];
                                                setStatusMessage(
                                                    `Annotation "${item.body?.title || `#${next.length}`}" added. ${next.length} ${next.length === 1 ? 'annotation' : 'annotations'} total.`
                                                );
                                                return next;
                                            });
                                        }}
                                        onUpdateAnnotation={(updated) => {
                                            const item = updated as Annotation;
                                            setAnnotations((prev) =>
                                                prev.map((a) => (a.id === item.id ? item : a))
                                            );
                                            setStatusMessage(
                                                `Annotation "${item.body?.title || item.id}" updated.`
                                            );
                                        }}
                                        onDeleteAnnotation={(id) => {
                                            setAnnotations((prev) => {
                                                const next = prev.filter((a) => a.id !== id);
                                                setStatusMessage(
                                                    `Annotation removed. ${next.length} ${next.length === 1 ? 'annotation' : 'annotations'} remaining.`
                                                );
                                                return next;
                                            });
                                        }}
                                    />
                                )}
                            </Suspense>
                        ) : (
                            <div className="h-full flex items-center justify-center p-6 text-xs text-slate-400">
                                No model_url or splat_url on this task
                            </div>
                        )}
                    </div>
                </div>

                {/* Live W3C 3D Annotations & Paradata Review Form */}
                <form
                    onSubmit={handleSubmit}
                    className="lg:col-span-2 p-6 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4"
                >
                    <div role="status" aria-live="polite" className="sr-only">
                        {statusMessage}
                    </div>
                    <h2 className="text-lg font-bold">
                        {info.question ?? 'Place 3D W3C annotations & record paradata'}
                    </h2>

                    {/* Captured 3D Annotations */}
                    {!isSplat && (
                        <div className="p-3.5 bg-[#fafbf9] border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-bold uppercase tracking-wider text-[#192036]">
                                    3D W3C Annotations ({annotations.length})
                                </span>
                                <span className="text-slate-500">Use viewer toolbar to pin</span>
                            </div>
                            {annotations.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                    No 3D pins placed yet. Toggle Annotation mode in the viewer toolbar and click on the mesh to add W3C spatial annotations.
                                </p>
                            ) : (
                                <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                                    {annotations.map((a, idx) => (
                                        <li
                                            key={a.id || idx}
                                            className="px-2.5 py-1.5 bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs"
                                        >
                                            <div className="truncate">
                                                <span className="font-semibold text-[#192036]">
                                                    {a.body?.title || `Annotation #${idx + 1}`}
                                                </span>
                                                {a.body?.category && (
                                                    <span className="ml-2 px-1.5 py-0.5 text-[10px] uppercase bg-slate-100 text-slate-600">
                                                        {a.body.category}
                                                    </span>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Remove annotation ${a.body?.title || `#${idx + 1}`}`}
                                                onClick={() => {
                                                    setAnnotations((prev) => {
                                                        const next = prev.filter((x) => x.id !== a.id);
                                                        setStatusMessage(
                                                            `Annotation "${a.body?.title || `#${idx + 1}`}" removed. ${next.length} ${next.length === 1 ? 'annotation' : 'annotations'} remaining.`
                                                        );
                                                        return next;
                                                    });
                                                }}
                                                className="min-w-6 min-h-6 inline-flex items-center justify-center text-red-600 hover:bg-red-50 font-semibold cursor-pointer"
                                            >
                                                <span aria-hidden="true">×</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                            <label htmlFor={surfaceQualityId} className="block text-xs font-semibold mb-1">
                                Surface Quality
                            </label>
                            <select
                                id={surfaceQualityId}
                                value={paradata.surfaceQuality}
                                onChange={(e) =>
                                    setParadata((p) => ({ ...p, surfaceQuality: e.target.value }))
                                }
                                className="w-full"
                            >
                                <option value="excellent">Excellent</option>
                                <option value="good">Good</option>
                                <option value="noisy">Noisy / Artifacts</option>
                                <option value="unusable">Unusable</option>
                            </select>
                        </div>
                        <div>
                            <label htmlFor={completenessId} className="block text-xs font-semibold mb-1">
                                Completeness
                            </label>
                            <select
                                id={completenessId}
                                value={paradata.completeness}
                                onChange={(e) =>
                                    setParadata((p) => ({ ...p, completeness: e.target.value }))
                                }
                                className="w-full"
                            >
                                <option value="complete">Complete 360°</option>
                                <option value="partial">Partial / Missing base</option>
                                <option value="fragmentary">Fragmentary</option>
                            </select>
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <input
                            type="checkbox"
                            checked={paradata.scaleVerified}
                            onChange={(e) =>
                                setParadata((p) => ({ ...p, scaleVerified: e.target.checked }))
                            }
                        />
                        Scale bar / metric calibration verified
                    </label>

                    <div>
                        <label htmlFor={paradataNotesId} className="block text-xs font-semibold mb-1">
                            Paradata / Provenance Notes
                        </label>
                        <textarea
                            id={paradataNotesId}
                            rows={2}
                            value={paradata.paradataNotes}
                            onChange={(e) =>
                                setParadata((p) => ({ ...p, paradataNotes: e.target.value }))
                            }
                            className="w-full px-3 py-2 border border-slate-200 text-sm"
                        />
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? 'Saving…' : 'Submit W3C 3D Review'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={skipTask}
                            className="ml-auto px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                        >
                            Skip
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
