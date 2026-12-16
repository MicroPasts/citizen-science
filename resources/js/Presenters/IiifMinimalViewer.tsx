import React, { useEffect, useRef } from 'react';
import { buildSinglePageIiifManifest, SinglePageIiifInput } from './buildSinglePageIiifManifest';

interface IiifMinimalViewerProps {
    manifestUrl: string;
    taskInfo?: SinglePageIiifInput;
    height?: string;
}

/**
 * Lightweight IIIF deep-zoom & rotate viewer powered by @micropasts/iiif-viewer@1.0.27
 * with `minimalControls: true` (floating zoom-in, zoom-out, and rotate only).
 * When taskInfo contains a specific canvas/service, renders ONLY that single page.
 */
export default function IiifMinimalViewer({
    manifestUrl,
    taskInfo,
    height = '540px',
}: IiifMinimalViewerProps) {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!containerRef.current || (!manifestUrl && !taskInfo?.iiif_service && !taskInfo?.image_url)) return;
        let destroyed = false;
        let instance: { destroy?: () => void } | null = null;

        const singlePageManifest = taskInfo
            ? buildSinglePageIiifManifest({ ...taskInfo, manifest_url: manifestUrl || taskInfo.manifest_url })
            : null;

        Promise.all([
            import('@micropasts/iiif-viewer/style.css'),
            import('@micropasts/iiif-viewer'),
        ])
            .then(([, mod]) => {
                if (destroyed || !containerRef.current) return;
                containerRef.current.innerHTML = '';
                const ViewerCtor = (
                    mod as {
                        IIIFViewer?: new (
                            el: HTMLElement,
                            opts: Record<string, unknown>
                        ) => { destroy?: () => void };
                    }
                ).IIIFViewer;

                if (ViewerCtor) {
                    instance = new ViewerCtor(containerRef.current, {
                        ...(singlePageManifest ? { manifest: singlePageManifest } : { manifestUrl }),
                        height,
                        minimalControls: true,
                        showUrlInput: false,
                        showSidebar: false,
                    });
                }
            })
            .catch(() => {});

        return () => {
            destroyed = true;
            instance?.destroy?.();
        };
    }, [manifestUrl, taskInfo?.canvas_id, taskInfo?.iiif_service, taskInfo?.image_url, height]);

    return (
        <div
            ref={containerRef}
            style={{ height }}
            className="w-full relative overflow-hidden bg-slate-950"
        />
    );
}
