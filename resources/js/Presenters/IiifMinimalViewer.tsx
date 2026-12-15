import React, { useEffect, useRef } from 'react';

interface IiifMinimalViewerProps {
    manifestUrl: string;
    height?: string;
}

/**
 * Lightweight IIIF deep-zoom & rotate viewer powered by @micropasts/iiif-viewer@1.0.27
 * with `minimalControls: true` (floating zoom-in, zoom-out, and rotate only).
 */
export default function IiifMinimalViewer({
    manifestUrl,
    height = '540px',
}: IiifMinimalViewerProps) {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!containerRef.current || !manifestUrl) return;
        let destroyed = false;
        let instance: { destroy?: () => void } | null = null;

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
                        manifestUrl,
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
    }, [manifestUrl, height]);

    return (
        <div
            ref={containerRef}
            style={{ height }}
            className="w-full relative overflow-hidden bg-slate-950"
        />
    );
}
