import React, { useEffect, useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { loadLeaflet, type LeafletCoordinates } from '../../../Presenters/GeoMapPicker';
import { inputClass, primaryBtnClass } from './types';

type Bounds = { west: string; south: string; east: string; north: string };
type Place = {
    display_name: string;
    boundingbox: [string, string, string, string];
    geojson?: { type: string; coordinates: unknown };
};

function AreaMap({ bounds, onChange }: { bounds: Bounds; onChange: (bounds: Bounds) => void }) {
    const container = useRef<HTMLDivElement>(null);
    const onChangeRef = useRef(onChange);
    const [error, setError] = useState('');
    onChangeRef.current = onChange;

    useEffect(() => {
        let cancelled = false;
        let map: ReturnType<NonNullable<Window['L']>['map']> | undefined;
        let first: [number, number] | null = null;
        let rectangle: { setBounds: (bounds: LeafletCoordinates) => void } | undefined;

        loadLeaflet().then(() => {
            if (cancelled || !window.L || !container.current) return;
            const leaflet = window.L;
            map = leaflet.map(container.current);
            map.setView([52.7, -1.5], 6);
            leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap contributors',
                maxZoom: 19,
            }).addTo(map);
            const setBounds = (south: number, west: number, north: number, east: number) => {
                const coordinates: LeafletCoordinates = [[south, west], [north, east]];
                if (rectangle) rectangle.setBounds(coordinates);
                else rectangle = leaflet.rectangle(coordinates, { color: '#2c1f6d', weight: 2 }).addTo(map);
                onChangeRef.current({
                    south: south.toFixed(6), west: west.toFixed(6),
                    north: north.toFixed(6), east: east.toFixed(6),
                });
            };
            map.on('boxzoomend', ({ boxZoomBounds }) => {
                first = null;
                setBounds(boxZoomBounds.getSouth(), boxZoomBounds.getWest(), boxZoomBounds.getNorth(), boxZoomBounds.getEast());
            });
            map.on('click', ({ latlng }) => {
                if (!first) {
                    first = [latlng.lat, latlng.lng];
                    return;
                }
                setBounds(Math.min(first[0], latlng.lat), Math.min(first[1], latlng.lng), Math.max(first[0], latlng.lat), Math.max(first[1], latlng.lng));
                first = null;
            });
        }).catch(() => setError('Could not load the map. Enter coordinates instead.'));

        return () => { cancelled = true; map?.remove(); };
    }, []);

    return (
        <div className="space-y-2">
            <p className="text-xs text-slate-600">Shift-drag a rectangle, or click two opposite corners.</p>
            <div ref={container} className="h-72 w-full border border-slate-200 z-0" />
            {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
            {bounds.west && <p className="text-xs text-slate-600">Selected: {bounds.south}, {bounds.west} to {bounds.north}, {bounds.east}</p>}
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
        boundary: '', layer: 'all', question: '',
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
            {selection === 'map' && <AreaMap bounds={form.data} onChange={(bounds) => setBounds(bounds)} />}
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
            <button type="submit" className={primaryBtnClass} disabled={form.processing || (selection === 'place' && (placeIndex === '' || (boundaryMode === 'exact' && !hasPolygon)))}>
                {form.processing ? 'Queuing…' : 'Queue NHLE Import'}
            </button>
        </form>
    );
}
