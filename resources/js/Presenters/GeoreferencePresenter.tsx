import React, { useEffect, useRef, useState } from 'react';
import type OpenSeadragon from 'openseadragon';
import type * as maplibregl from 'maplibre-gl';
import type { WarpedMapLayer } from '@allmaps/maplibre';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskAttribution from './TaskAttribution';
import TaskProgressIndicator from './TaskProgressIndicator';
import {
    hasUsableControlPoints,
    makeGeoreferenceAnnotation,
    makeGeoreferencedMap,
    sourceFromManifest,
    type ControlPoint,
    type Coordinates,
    type GeoreferenceTaskInfo,
    type ImageResource,
} from './georeferencing';

const buttonClass = 'px-3 py-2 text-sm font-semibold border border-slate-300 disabled:opacity-50';
const emptyInfo: GeoreferenceTaskInfo = {};

export default function GeoreferencePresenter({ projectShortName, presenterConfig }: {
    projectShortName: string;
    presenterConfig?: { question?: string } | null;
}) {
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<GeoreferenceTaskInfo, Record<string, unknown>>(projectShortName);

    if (loading) return <div className="p-8 text-center">Loading map task…</div>;
    if (completedAll || !task) return error
        ? <p role="alert" className="p-6 text-red-700">{error}</p>
        : <div className="p-8 text-center">All map tasks completed! {progress.done} of {progress.total} tasks done.</div>;

    return (
        <div className="space-y-4">
            <TaskProgressIndicator label={`Georeferencing${task.info?.label ? ` · ${task.info.label}` : ''}`} taskId={task.id} done={progress.done} total={progress.total} />
            <TaskAttribution info={task.info} />
            {error && <p role="alert" className="p-3 bg-red-50 text-red-700">{error}</p>}
            <GeoreferenceEditor key={task.id} info={task.info ?? emptyInfo} question={presenterConfig?.question} submitting={submitting} submitAnswer={submitAnswer} skipTask={skipTask} />
        </div>
    );
}

function GeoreferenceEditor({ info, question, submitting, submitAnswer, skipTask }: {
    info: GeoreferenceTaskInfo;
    question?: string;
    submitting: boolean;
    submitAnswer: (answer: Record<string, unknown>) => Promise<void>;
    skipTask: () => Promise<void>;
}) {
    const imageElement = useRef<HTMLDivElement>(null);
    const mapElement = useRef<HTMLDivElement>(null);
    const viewerRef = useRef<OpenSeadragon.Viewer | null>(null);
    const osdRef = useRef<typeof OpenSeadragon | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const maplibreRef = useRef<typeof import('maplibre-gl') | null>(null);
    const layerRef = useRef<WarpedMapLayer | null>(null);
    const pendingRef = useRef<Coordinates | null>(null);
    const pointCountRef = useRef(0);
    const [resource, setResource] = useState<ImageResource | null>(null);
    const [points, setPoints] = useState<ControlPoint[]>([]);
    const [pending, setPending] = useState<Coordinates | null>(null);
    const [mapReady, setMapReady] = useState(false);
    const [imageError, setImageError] = useState('');
    const [mapError, setMapError] = useState('');
    const [overlayError, setOverlayError] = useState('');
    const [opacity, setOpacity] = useState(0.65);
    const [place, setPlace] = useState('');
    const [searching, setSearching] = useState(false);
    const [searchError, setSearchError] = useState('');
    const [manualPoint, setManualPoint] = useState({ x: '', y: '', lon: '', lat: '' });
    const [manualError, setManualError] = useState('');
    const usable = hasUsableControlPoints(points);
    pointCountRef.current = points.length;

    useEffect(() => {
        const abort = new AbortController();
        let viewer: OpenSeadragon.Viewer | null = null;
        const load = async () => {
            const OpenSeadragon = (await import('openseadragon')).default;
            let service = info.iiif_service || info.iiif_info_json?.replace(/\/info\.json(?:\?.*)?$/i, '');
            let image = info.image_url || info.url_b || info.url_m;
            if (!service && !image && info.manifest_url) {
                const response = await fetch(info.manifest_url, { signal: abort.signal });
                if (!response.ok) throw new Error(`Could not load IIIF manifest (${response.status}).`);
                ({ service, image } = sourceFromManifest(await response.json(), info.canvas_id, info.canvas_index));
            }
            if (!service && !image) throw new Error('This task needs an image URL or a IIIF image service.');

            let serviceResource: ImageResource | null = null;
            let tileSource: string | object;
            if (service) {
                const url = info.iiif_info_json || `${service.replace(/\/$/, '')}/info.json`;
                const response = await fetch(url, { signal: abort.signal });
                if (!response.ok) throw new Error(`Could not load IIIF image information (${response.status}).`);
                const data = await response.json();
                const id = typeof data.id === 'string' ? data.id : typeof data['@id'] === 'string' ? data['@id'] : service;
                const context = JSON.stringify(data['@context'] ?? '');
                const type = data.type === 'ImageService3' || context.includes('/image/3/')
                    ? 'ImageService3' : context.includes('/image/1/') ? 'ImageService1' : 'ImageService2';
                if (!Number.isFinite(data.width) || !Number.isFinite(data.height) || data.width <= 0 || data.height <= 0) {
                    throw new Error('The IIIF image service did not provide valid image dimensions.');
                }
                serviceResource = { id: id.replace(/\/info\.json$/i, ''), type, width: data.width, height: data.height };
                tileSource = url;
            } else {
                tileSource = { type: 'image', url: image };
            }
            if (abort.signal.aborted || !imageElement.current) return;
            osdRef.current = OpenSeadragon;
            viewer = OpenSeadragon({
                element: imageElement.current,
                tileSources: tileSource,
                showNavigationControl: false,
                showNavigator: true,
                gestureSettingsMouse: { clickToZoom: false },
            });
            viewerRef.current = viewer;
            viewer.addHandler('open-failed', (event) => setImageError(`Could not open map image: ${event.message}`));
            viewer.addHandler('tile-load-failed', (event) => {
                if (event.maxReached) setImageError(`Some image tiles could not be loaded: ${event.message}`);
            });
            viewer.addHandler('open', () => {
                if (!viewer) return;
                const size = viewer.world.getItemAt(0).getContentSize();
                setResource(serviceResource ?? { id: image!, type: 'Image', width: size.x, height: size.y });
            });
            viewer.addHandler('canvas-click', (event) => {
                if (!event.quick || !viewer || pointCountRef.current >= 200) return;
                const point = viewer.viewport.viewportToImageCoordinates(viewer.viewport.pointFromPixel(event.position));
                const size = viewer.world.getItemAt(0).getContentSize();
                if (point.x < 0 || point.y < 0 || point.x > size.x || point.y > size.y) return;
                const coordinates: Coordinates = [Math.round(point.x), Math.round(point.y)];
                pendingRef.current = coordinates;
                setPending(coordinates);
            });
        };
        load().catch((error: unknown) => {
            if (!abort.signal.aborted) setImageError(error instanceof Error ? error.message : 'Could not load the map image.');
        });
        return () => {
            abort.abort();
            viewerRef.current = null;
            osdRef.current = null;
            viewer?.destroy();
        };
    }, [info]);

    useEffect(() => {
        let cancelled = false;
        let map: maplibregl.Map | null = null;
        const load = async () => {
            const [maplibre, allmaps, , worker] = await Promise.all([
                import('maplibre-gl'),
                import('@allmaps/maplibre'),
                import('maplibre-gl/dist/maplibre-gl.css'),
                import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
            ]);
            if (cancelled || !mapElement.current) return;
            maplibre.setWorkerUrl(worker.default);
            maplibreRef.current = maplibre;
            const currentMap = new maplibre.Map({
                container: mapElement.current,
                style: {
                    version: 8,
                    sources: { osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' } },
                    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
                },
                center: [0, 20],
                zoom: 1.5,
                maxPitch: 0,
            });
            map = currentMap;
            mapRef.current = currentMap;
            currentMap.addControl(new maplibre.NavigationControl(), 'top-right');
            currentMap.on('error', (event) => setMapError(`Reference map error: ${event.error.message}`));
            currentMap.on('load', () => {
                try {
                    const layer = new allmaps.WarpedMapLayer();
                    currentMap.addLayer(layer);
                    layerRef.current = layer;
                } catch (error) {
                    setOverlayError(error instanceof Error ? error.message : 'Could not initialize the Allmaps overlay.');
                }
                setMapReady(true);
            });
            currentMap.on('click', (event) => {
                const imagePoint = pendingRef.current;
                if (!imagePoint) return;
                const location = event.lngLat.wrap();
                const geo: Coordinates = [location.lng, location.lat];
                setPoints((previous) => [...previous, { resource: imagePoint, geo }]);
                pendingRef.current = null;
                setPending(null);
            });
        };
        load().catch((error: unknown) => {
            if (!cancelled) setMapError(error instanceof Error ? error.message : 'Could not initialize the reference map.');
        });
        return () => {
            cancelled = true;
            layerRef.current = null;
            mapRef.current = null;
            maplibreRef.current = null;
            map?.remove();
        };
    }, []);

    useEffect(() => {
        const viewer = viewerRef.current;
        const osd = osdRef.current;
        if (!viewer || !osd || !resource) return;
        viewer.clearOverlays();
        [...points.map((point) => point.resource), ...(pending ? [pending] : [])].forEach((position, index) => {
            const marker = document.createElement('span');
            marker.className = 'pointer-events-none flex h-6 w-6 items-center justify-center rounded-full bg-purple-800 text-xs font-bold text-white border-2 border-white shadow';
            marker.textContent = String(index + 1);
            viewer.addOverlay(marker, viewer.viewport.imageToViewportCoordinates(position[0], position[1]), osd.Placement.CENTER);
        });
    }, [points, pending, resource]);

    useEffect(() => {
        const map = mapRef.current;
        const maplibre = maplibreRef.current;
        if (!map || !maplibre || !mapReady) return;
        const markers = points.map((point, index) => {
            const element = document.createElement('span');
            element.className = 'pointer-events-none flex h-6 w-6 items-center justify-center rounded-full bg-purple-800 text-xs font-bold text-white border-2 border-white shadow';
            element.textContent = String(index + 1);
            return new maplibre.Marker({ element }).setLngLat(point.geo).addTo(map);
        });
        return () => markers.forEach((marker) => marker.remove());
    }, [points, mapReady]);

    useEffect(() => {
        const layer = layerRef.current;
        if (!layer || !mapReady) return;
        layer.clear();
        setOverlayError('');
        if (!resource || resource.type === 'Image' || !usable) return;
        try {
            const annotation = makeGeoreferenceAnnotation(resource, points);
            const results = layer.addGeoreferenceAnnotation(annotation);
            const failure = results.find((result) => !result.ok);
            if (failure && 'error' in failure) throw failure.error;
            layer.setOpacity(opacity);
        } catch (error) {
            setOverlayError(error instanceof Error ? error.message : 'Could not render the Allmaps overlay.');
        }
    }, [resource, points, usable, mapReady, opacity]);

    const searchPlace = async () => {
        if (!place.trim()) return;
        setSearching(true);
        setSearchError('');
        try {
            const response = await fetch(`/api/v1/lookups/places?q=${encodeURIComponent(place.trim())}`);
            if (!response.ok) throw new Error('Place search is unavailable. Please try again.');
            const results = await response.json();
            const lat = Number(results?.[0]?.lat);
            const lon = Number(results?.[0]?.lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('No matching place found.');
            mapRef.current?.flyTo({ center: [lon, lat], zoom: 12 });
        } catch (error) {
            setSearchError(error instanceof Error ? error.message : 'Place search failed.');
        } finally {
            setSearching(false);
        }
    };

    const submit = async () => {
        if (!resource || !usable || pending) return;
        try {
            const map = makeGeoreferencedMap(resource, points);
            await submitAnswer({
                image: resource,
                manifest_url: info.manifest_url ?? null,
                canvas_id: info.canvas_id ?? null,
                control_points: points,
                georeferenced_map: map,
            });
        } catch (error) {
            setOverlayError(error instanceof Error ? error.message : 'Could not create the georeference annotation.');
        }
    };

    const addManualPoint = () => {
        if (!resource || pending || points.length >= 200) return;
        const values = [manualPoint.x, manualPoint.y, manualPoint.lon, manualPoint.lat];
        const [x, y, lon, lat] = values.map(Number);
        if (values.some((value) => value.trim() === '') || !values.map(Number).every(Number.isFinite)
            || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > resource.width || y > resource.height
            || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
            setManualError('Enter image pixels within the image and valid longitude and latitude.');
            return;
        }
        setPoints((previous) => [...previous, { resource: [x, y], geo: [lon, lat] }]);
        setManualPoint({ x: '', y: '', lon: '', lat: '' });
        setManualError('');
    };

    const downloadAnnotation = () => {
        if (!resource || !usable) return;
        try {
            const annotation = makeGeoreferenceAnnotation(resource, points);
            if (!annotation) return;
            const url = URL.createObjectURL(new Blob([JSON.stringify(annotation, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = 'georeference-annotation.json';
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            setOverlayError(error instanceof Error ? error.message : 'Could not create the georeference annotation.');
        }
    };

    return (
        <div className="space-y-4">
            <div className="p-4 bg-white border border-slate-200 space-y-2">
                <h2 className="font-bold">{info.question || question || 'Match locations on the historic image to the modern map'}</h2>
                <p className="text-sm text-slate-700">Click a feature on the image, then the same place on the reference map. Add at least three well-spaced, non-collinear pairs. Drag to pan and scroll to zoom.</p>
                <p className="text-sm font-semibold" role="status">{pending ? 'Now click the matching location on the reference map.' : 'Click a feature on the image to start a pair.'}</p>
                {pending && <button type="button" className={buttonClass} onClick={() => { pendingRef.current = null; setPending(null); }}>Cancel unfinished point</button>}
                <p className="text-xs text-slate-600">Edits are saved with your submission, not published to Allmaps. The reference map uses OpenStreetMap tiles.</p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
                <section className="space-y-2">
                    <h3 className="font-semibold">Historic map image</h3>
                    <div ref={imageElement} className="h-[500px] bg-slate-950 border border-slate-300" aria-label="Historic map image" />
                    <div className="flex gap-2">
                        <button type="button" className={buttonClass} disabled={!resource} onClick={() => viewerRef.current?.viewport.zoomBy(1.5)}>Zoom in</button>
                        <button type="button" className={buttonClass} disabled={!resource} onClick={() => viewerRef.current?.viewport.zoomBy(1 / 1.5)}>Zoom out</button>
                        <button type="button" className={buttonClass} disabled={!resource} onClick={() => viewerRef.current?.viewport.goHome()}>Reset image view</button>
                    </div>
                    {imageError && <p role="alert" className="text-sm text-red-700">{imageError}</p>}
                </section>
                <section className="space-y-2">
                    <h3 className="font-semibold">Reference map</h3>
                    <div className="flex gap-2">
                        <input aria-label="Search for a place" value={place} onChange={(event) => setPlace(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void searchPlace(); } }} className="min-w-0 flex-1 border border-slate-300 px-3 py-2 text-sm" placeholder="Find a place" />
                        <button type="button" className={buttonClass} disabled={searching} onClick={() => void searchPlace()}>{searching ? 'Searching…' : 'Find'}</button>
                    </div>
                    {searchError && <p role="alert" className="text-sm text-red-700">{searchError}</p>}
                    <div ref={mapElement} className="h-[500px] border border-slate-300" aria-label="Modern reference map" />
                    {mapError && <p role="alert" className="text-sm text-red-700">{mapError}</p>}
                    {overlayError && <p role="alert" className="text-sm text-red-700">Allmaps overlay: {overlayError}</p>}
                    {resource?.type === 'Image'
                        ? <p className="text-xs text-slate-600">Ordinary images support control-point capture. An Allmaps overlay and IIIF annotation require an IIIF image service.</p>
                        : <label className="flex items-center gap-2 text-sm">Overlay opacity <input type="range" min="0" max="1" step="0.05" value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} /></label>}
                </section>
            </div>
            <div className="p-4 bg-white border border-slate-200 space-y-3">
                <h3 className="font-semibold">Control points ({points.length})</h3>
                {points.length >= 200 && <p className="text-sm text-slate-600">The maximum of 200 control points has been reached. Remove a point to add another.</p>}
                {points.length > 0 && <ol className="space-y-2">
                    {points.map((point, index) => <li key={index} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span>{index + 1}. Image [{point.resource.join(', ')}] → longitude {point.geo[0].toFixed(6)}, latitude {point.geo[1].toFixed(6)}</span>
                        <button type="button" className={buttonClass} onClick={() => setPoints((previous) => previous.filter((_, i) => i !== index))}>Remove point {index + 1}</button>
                    </li>)}
                </ol>}
                {points.length >= 3 && !usable && <p role="alert" className="text-sm text-red-700">Choose points that are not in a straight line on either map.</p>}
                <details className="space-y-2">
                    <summary className="cursor-pointer text-sm font-semibold">Enter a control point manually</summary>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {([
                            ['x', 'Image X pixel'],
                            ['y', 'Image Y pixel'],
                            ['lon', 'Longitude'],
                            ['lat', 'Latitude'],
                        ] as const).map(([key, label]) => <label key={key} className="space-y-1 text-sm">
                            <span>{label}</span>
                            <input type="number" step={key === 'x' || key === 'y' ? '1' : 'any'} value={manualPoint[key]} onChange={(event) => setManualPoint((previous) => ({ ...previous, [key]: event.target.value }))} className="block w-full border border-slate-300 px-2 py-1" />
                        </label>)}
                    </div>
                    {manualError && <p role="alert" className="text-sm text-red-700">{manualError}</p>}
                    <button type="button" className={buttonClass} disabled={!resource || !!pending || points.length >= 200} onClick={addManualPoint}>Add control point</button>
                </details>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className="px-4 py-2 bg-[#2c1f6d] text-white font-semibold disabled:opacity-50" disabled={!resource || !usable || !!pending || submitting} onClick={() => void submit()}>{submitting ? 'Submitting…' : 'Submit georeference'}</button>
                    {resource?.type !== 'Image' && <button type="button" className={buttonClass} disabled={!resource || !usable || !!pending} onClick={downloadAnnotation}>Download IIIF annotation</button>}
                    <button type="button" className={buttonClass} disabled={submitting} onClick={() => void skipTask()}>Skip task</button>
                </div>
            </div>
        </div>
    );
}
