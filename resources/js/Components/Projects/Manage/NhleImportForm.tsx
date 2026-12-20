import React, { useEffect, useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { loadLeaflet, type LeafletCoordinates } from '../../../Presenters/GeoMapPicker';
import { fetchNhlePreview, parseBounds, type Bounds } from './nhlePreview';
import { inputClass, primaryBtnClass } from './types';

type Place = {
    display_name: string;
    boundingbox: [string, string, string, string];
    geojson?: { type: string; coordinates: unknown };
};

function AreaMap({ bounds, layer, allowDraw, onChange }: { bounds: Bounds; layer: string; allowDraw: boolean; onChange: (bounds: Bounds) => void }) {
    const container = useRef<HTMLDivElement>(null);
    const onChangeRef = useRef(onChange);
    const allowDrawRef = useRef(allowDraw);
    const mapRef = useRef<ReturnType<NonNullable<Window['L']>['map']> | null>(null);
    const rectangleRef = useRef<{ setBounds: (bounds: LeafletCoordinates) => void; remove: () => void } | null>(null);
    const markersRef = useRef<{ clearLayers: () => void } | null>(null);
    const [ready, setReady] = useState(false);
    const [error, setError] = useState('');
    const [previewError, setPreviewError] = useState('');
    const [loading, setLoading] = useState(false);
    const [preview, setPreview] = useState<{ count: number; truncated: boolean; unavailable: number } | null>(null);
    onChangeRef.current = onChange;
    allowDrawRef.current = allowDraw;

    useEffect(() => {
        let cancelled = false;
        let map: ReturnType<NonNullable<Window['L']>['map']> | undefined;
        let first: [number, number] | null = null;

        loadLeaflet().then(() => {
            if (cancelled || !window.L || !container.current) return;
            const leaflet = window.L;
            map = leaflet.map(container.current);
            map.setView([52.7, -1.5], 6);
            leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap contributors',
                maxZoom: 19,
            }).addTo(map);
            mapRef.current = map;
            markersRef.current = leaflet.layerGroup().addTo(map);
            setReady(true);
            const setBounds = (south: number, west: number, north: number, east: number) => {
                onChangeRef.current({
                    south: south.toFixed(6), west: west.toFixed(6),
                    north: north.toFixed(6), east: east.toFixed(6),
                });
            };
            map.on('boxzoomend', ({ boxZoomBounds }) => {
                first = null;
                if (!allowDrawRef.current) return;
                setBounds(boxZoomBounds.getSouth(), boxZoomBounds.getWest(), boxZoomBounds.getNorth(), boxZoomBounds.getEast());
            });
            map.on('click', ({ latlng }) => {
                if (!allowDrawRef.current) return;
                if (!first) {
                    first = [latlng.lat, latlng.lng];
                    return;
                }
                setBounds(Math.min(first[0], latlng.lat), Math.min(first[1], latlng.lng), Math.max(first[0], latlng.lat), Math.max(first[1], latlng.lng));
                first = null;
            });
        }).catch(() => setError('Could not load the map. Enter coordinates instead.'));

        return () => {
            cancelled = true;
            map?.remove();
            mapRef.current = null;
            rectangleRef.current = null;
            markersRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!ready || !mapRef.current || !window.L) return;
        const area = parseBounds(bounds);
        const markers = markersRef.current;
        markers?.clearLayers();
        setPreview(null);
        setPreviewError('');
        setLoading(false);
        if (!area) {
            rectangleRef.current?.remove();
            rectangleRef.current = null;
            return;
        }

        const coordinates: LeafletCoordinates = [[area.south, area.west], [area.north, area.east]];
        if (rectangleRef.current) rectangleRef.current.setBounds(coordinates);
        else rectangleRef.current = window.L.rectangle(coordinates, { color: '#2c1f6d', weight: 2 }).addTo(mapRef.current);
        mapRef.current.fitBounds(coordinates);

        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            setLoading(true);
            try {
                const result = await fetchNhlePreview(area, layer, controller.signal);
                if (controller.signal.aborted || !markers || !window.L) return;
                for (const point of result.points) {
                    window.L.circleMarker(point, { radius: 4, color: '#b45309', weight: 1, fillColor: '#f59e0b', fillOpacity: 0.8 }).addTo(markers);
                }
                setPreview({ count: result.points.length, truncated: result.truncated, unavailable: result.unavailable });
            } catch (reason) {
                if (!controller.signal.aborted) setPreviewError(reason instanceof Error ? reason.message : 'Could not load the NHLE map preview.');
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }, 600);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [ready, bounds.west, bounds.south, bounds.east, bounds.north, layer]);

    return (
        <div className="space-y-2">
            {allowDraw && <p className="text-xs text-slate-600">Shift-drag a rectangle, or click two opposite corners.</p>}
            <div ref={container} className="h-72 w-full border border-slate-200 z-0" />
            {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
            {previewError && <p role="alert" className="text-xs text-red-600">{previewError}</p>}
            {[bounds.west, bounds.south, bounds.east, bounds.north].every((value) => value !== '') && !parseBounds(bounds)
                && <p role="alert" className="text-xs text-red-600">Enter valid coordinates with west less than east and south less than north.</p>}
            {loading && <p role="status" className="text-xs text-slate-600">Loading NHLE locations…</p>}
            {preview && <p role="status" className="text-xs text-slate-600">
                {preview.count} locations shown.{preview.truncated ? ' Preview limited to 2,000 features; select a smaller area. The import is not limited.' : ''}
                {preview.unavailable > 0 ? ` ${preview.unavailable} features have no usable list entry number or location.` : ''}
                {' '}Polygon dots are centroids and may lie outside the selected area.
            </p>}
            <p className="text-xs text-slate-500">NHLE data © Crown copyright, Historic England. Contains Ordnance Survey data © Crown copyright and database right.</p>
        </div>
    );
}

export default function NhleImportForm({ shortName }: { shortName: string }) {
    const [selection, setSelection] = useState<'search' | 'coordinates' | 'map' | 'place'>('search');
    const [placeQuery, setPlaceQuery] = useState('');
    const [places, setPlaces] = useState<Place[]>([]);
    const [placeIndex, setPlaceIndex] = useState('');
    const [placeError, setPlaceError] = useState('');
    const [searching, setSearching] = useState(false);
    const [boundaryMode, setBoundaryMode] = useState<'rectangle' | 'exact'>('rectangle');
    const form = useForm({
        mode: 'search' as 'search' | 'area', query: '', west: '', south: '', east: '', north: '',
        boundary: '', layer: 'all', question: '', max_records: 500,
    });

    const setBounds = (bounds: Bounds, boundary = '') => form.setData((data) => ({ ...data, ...bounds, boundary }));
    const selectPlace = (index: string, mode = boundaryMode) => {
        setPlaceIndex(index);
        const place = places[Number(index)];
        if (index === '' || !place) {
            setBounds({ west: '', south: '', east: '', north: '' });
            return;
        }
        const [south, north, west, east] = place.boundingbox;
        const polygon = place.geojson && ['Polygon', 'MultiPolygon'].includes(place.geojson.type);
        setBounds({ south, north, west, east }, mode === 'exact' && polygon ? JSON.stringify(place.geojson) : '');
    };
    const findPlaces = async () => {
        if (placeQuery.trim().length < 2) {
            setPlaceError('Enter at least two characters.');
            return;
        }
        setSearching(true);
        setPlaceError('');
        setPlaceIndex('');
        setPlaces([]);
        setBounds({ west: '', south: '', east: '', north: '' });
        try {
            const response = await fetch(`/api/v1/lookups/places?q=${encodeURIComponent(placeQuery.trim())}&polygon=1`);
            const results = await response.json();
            if (!response.ok) throw new Error(results.error || 'Place search failed.');
            if (!Array.isArray(results)) throw new Error('Invalid place search response.');
            setPlaces(results.filter((item: Place) => Array.isArray(item.boundingbox) && item.boundingbox.length === 4));
            if (!results.length) setPlaceError('No matching places found.');
        } catch (error) {
            setPlaceError(error instanceof Error ? error.message : 'Place search failed.');
        } finally {
            setSearching(false);
        }
    };
    const selectedPlace = placeIndex === '' ? undefined : places[Number(placeIndex)];
    const hasPolygon = !!selectedPlace?.geojson && ['Polygon', 'MultiPolygon'].includes(selectedPlace.geojson.type);

    return (
        <form className="space-y-4 max-w-xl" onSubmit={(event) => {
            event.preventDefault();
            form.post(`/projects/${shortName}/import/nhle`, { preserveScroll: true });
        }}>
            <p className="text-xs text-slate-600">Import all matching listings as tasks. These records do not include images. Large imports are processed in pages.</p>
            <label className="block text-sm font-semibold">NHLE layer
                <select className={inputClass} value={form.data.layer} onChange={(e) => form.setData('layer', e.target.value)}>
                    <option value="all">All layers</option>
                    <option value="0">Listed buildings</option>
                    <option value="6">Scheduled monuments</option>
                    <option value="7">Parks and gardens</option>
                    <option value="8">Battlefields</option>
                    <option value="9">Protected wrecks</option>
                    <option value="10">World Heritage sites</option>
                </select>
                {form.errors.layer && <span className="text-xs text-red-600">{form.errors.layer}</span>}
            </label>
            <label className="block text-sm font-semibold">Select listings by
                <select className={inputClass} value={selection} onChange={(event) => {
                    const next = event.target.value as typeof selection;
                    setSelection(next);
                    setPlaceIndex('');
                    form.setData((data) => ({ ...data, mode: next === 'search' ? 'search' : 'area', west: '', south: '', east: '', north: '', boundary: '' }));
                }}>
                    <option value="search">Name, list-entry number or grid reference</option>
                    <option value="coordinates">Coordinate bounding box</option>
                    <option value="map">Draw an area on a map</option>
                    <option value="place">Place or administrative area</option>
                </select>
            </label>
            {selection === 'search' && <label className="block text-sm font-semibold">Search
                <input className={inputClass} value={form.data.query} onChange={(e) => form.setData('query', e.target.value)} required minLength={2} placeholder="e.g. Stonehenge or 1010140" />
                {form.errors.query && <span className="text-xs text-red-600">{form.errors.query}</span>}
            </label>}
            {(selection === 'map' || selection === 'coordinates') && <AreaMap bounds={form.data} layer={form.data.layer} allowDraw={selection === 'map'} onChange={(bounds) => setBounds(bounds)} />}
            {selection === 'place' && <>
                <div className="flex gap-2">
                    <label className="flex-1 text-sm font-semibold">Find a place
                        <input className={inputClass} value={placeQuery} onChange={(e) => {
                            setPlaceQuery(e.target.value);
                            setPlaces([]);
                            setPlaceIndex('');
                            setBounds({ west: '', south: '', east: '', north: '' });
                        }} onKeyDown={(e) => {
                            if (e.key === 'Enter') { e.preventDefault(); void findPlaces(); }
                        }} />
                    </label>
                    <button type="button" className={primaryBtnClass} disabled={searching} onClick={findPlaces}>{searching ? 'Searching…' : 'Find'}</button>
                </div>
                {placeError && <p role="alert" className="text-xs text-red-600">{placeError}</p>}
                {places.length > 0 && <label className="block text-sm font-semibold">Matching place
                    <select className={inputClass} value={placeIndex} onChange={(e) => selectPlace(e.target.value)}>
                        <option value="">Select a place…</option>
                        {places.map((place, index) => <option key={`${place.display_name}-${index}`} value={index}>{place.display_name}</option>)}
                    </select>
                </label>}
                {selectedPlace && <label className="block text-sm font-semibold">Area
                    <select className={inputClass} value={boundaryMode} onChange={(e) => {
                        const mode = e.target.value as 'rectangle' | 'exact';
                        setBoundaryMode(mode);
                        selectPlace(placeIndex, mode);
                    }}>
                        <option value="rectangle">Surrounding rectangle</option>
                        <option value="exact" disabled={!hasPolygon}>Exact boundary{!hasPolygon ? ' (unavailable)' : ''}</option>
                    </select>
                </label>}
                {selectedPlace && boundaryMode === 'exact' && !hasPolygon && <p role="alert" className="text-xs text-red-600">No boundary available; choose the surrounding rectangle.</p>}
                <p className="text-xs text-slate-500">Place data © <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Search uses <a className="underline" href="https://operations.osmfoundation.org/policies/nominatim/">Nominatim</a>.</p>
            </>}
            {selection !== 'search' && <div className="grid grid-cols-2 gap-3">
                {(['west', 'south', 'east', 'north'] as const).map((field) => <label key={field} className="block text-sm font-semibold capitalize">{field} ({field === 'east' || field === 'west' ? 'longitude' : 'latitude'})
                    <input type="number" step="any" className={inputClass} value={form.data[field]} required
                        readOnly={selection === 'map'}
                        onChange={(e) => {
                            if (selection === 'place') setSelection('coordinates');
                            setPlaceIndex('');
                            form.setData((data) => ({ ...data, [field]: e.target.value, boundary: '' }));
                        }} />
                    {form.errors[field] && <span className="text-xs text-red-600">{form.errors[field]}</span>}
                </label>)}
            </div>}
            {form.errors.boundary && <p role="alert" className="text-xs text-red-600">{form.errors.boundary}</p>}
            <label className="block text-sm font-semibold">Optional question
                <input className={inputClass} maxLength={500} value={form.data.question} onChange={(e) => form.setData('question', e.target.value)} />
            </label>
            <label className="block text-sm font-semibold">Maximum records
                <input type="number" min={1} max={100000} className={inputClass} value={form.data.max_records}
                    onChange={(e) => form.setData('max_records', Number(e.target.value))} />
                <span className="text-xs text-slate-500">Stops after this many newly created tasks.</span>
            </label>
            <button type="submit" className={primaryBtnClass} disabled={form.processing || (selection === 'place' && (placeIndex === '' || (boundaryMode === 'exact' && !hasPolygon)))}>
                {form.processing ? 'Queuing…' : 'Queue NHLE Import'}
            </button>
        </form>
    );
}
