import React, { useState } from 'react';
import { useTranslation } from '../hooks/useTranslation';

interface ZoomableImageViewerProps {
    src: string;
    alt: string;
    title?: string;
}

export default function ZoomableImageViewer({
    src,
    alt,
    title = 'Source Item',
}: ZoomableImageViewerProps) {
    const { t } = useTranslation();
    const [rotation, setRotation] = useState(0);
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [dragging, setDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

    const resetView = () => {
        setZoom(1);
        setPan({ x: 0, y: 0 });
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        setDragging(true);
        setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!dragging) return;
        setPan({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y,
        });
    };

    const stopDragging = () => setDragging(false);

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {title}
                </span>
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                        title={t("ui.components.zoomable_image_viewer.zoom_out", "Zoom out")}
                    >
                        −
                    </button>
                    <button
                        type="button"
                        onClick={resetView}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                        title={t("ui.components.zoomable_image_viewer.reset_zoom_and_pan", "Reset zoom and pan")}
                    >
                        {Math.round(zoom * 100)}%
                    </button>
                    <button
                        type="button"
                        onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                        title={t("ui.components.zoomable_image_viewer.zoom_in", "Zoom in")}
                    >
                        +
                    </button>
                    <button
                        type="button"
                        onClick={() => setRotation((r) => (r + 90) % 360)}
                        className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                        {t("ui.components.zoomable_image_viewer.rotate_90", "Rotate 90°")}</button>
                </div>
            </div>
            <div
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={stopDragging}
                onMouseLeave={stopDragging}
                className={`overflow-hidden rounded-xl bg-slate-950/5 flex items-center justify-center min-h-[320px] max-h-[600px] select-none ${
                    dragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
            >
                <img
                    src={src}
                    alt={alt}
                    draggable={false}
                    style={{
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                        transformOrigin: 'center center',
                    }}
                    className="max-h-[520px] w-auto object-contain transition-transform duration-75"
                />
            </div>
        </div>
    );
}
