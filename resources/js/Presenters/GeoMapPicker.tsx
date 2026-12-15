import React, { useEffect, useRef, useState } from 'react';
import type { MapFieldConfig } from './templatePresets';

interface GeoPointValue {
    lat: string;
    lon: string;
}

interface Props {
    value: GeoPointValue;
    onChange: (val: GeoPointValue) => void;
    mapConfig?: MapFieldConfig;
}

declare global {
    interface Window {
        L?: {
            map: (el: HTMLElement) => {
                setView: (center: [number, number], zoom: number) => unknown;
                on: (event: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
                remove: () => void;
            };
            tileLayer: (url: string, opts: Record<string, unknown>) => { addTo: (map: unknown) => void };
            marker: (pos: [number, number]) => {
                addTo: (map: unknown) => { setLatLng: (pos: [number, number]) => void };
            };
        };
    }
}

function loadLeaflet(): Promise<void> {
    if (window.L) return Promise.resolve();
    return new Promise((resolve, reject) => {
        if (!document.getElementById('leaflet-css')) {
            const link = document.createElement('link');
            link.id = 'leaflet-css';
            link.rel = 'stylesheet';
            link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
            document.head.appendChild(link);
        }
        const existing = document.getElementById('leaflet-js') as HTMLScriptElement | null;
        if (existing) {
            existing.addEventListener('load', () => resolve());
            return;
        }
        const script = document.createElement('script');
        script.id = 'leaflet-js';
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Leaflet'));
        document.body.appendChild(script);
    });
}

export default function GeoMapPicker({ value, onChange, mapConfig }: Props) {
    const defaultCenter: [number, number] = mapConfig?.center ?? [30.3285, 35.4444];
    const defaultZoom = mapConfig?.zoom ?? 7;
    const tileUrl = mapConfig?.tileUrl || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const enableSearch = mapConfig?.enableSearch ?? true;

    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<{ setView: (c: [number, number], z: number) => unknown } | null>(null);
    const markerRef = useRef<{ setLatLng: (pos: [number, number]) => void } | null>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [searching, setSearching] = useState(false);

    useEffect(() => {
        let mapInstance: { remove: () => void } | null = null;
        let cancelled = false;

        loadLeaflet()
            .then(() => {
                if (cancelled || !containerRef.current || !window.L) return;
                const L = window.L;
                const startLat = parseFloat(value.lat) || defaultCenter[0];
                const startLon = parseFloat(value.lon) || defaultCenter[1];

                const map = L.map(containerRef.current);
                map.setView([startLat, startLon], defaultZoom);
                L.tileLayer(tileUrl, {
                    attribution: '&copy; OpenStreetMap contributors',
                    maxZoom: 19,
                }).addTo(map);

                if (value.lat && value.lon) {
                    markerRef.current = L.marker([startLat, startLon]).addTo(map);
                }

                map.on('click', (e) => {
                    const lat = e.latlng.lat.toFixed(6);
                    const lon = e.latlng.lng.toFixed(6);
                    if (markerRef.current) {
                        markerRef.current.setLatLng([e.latlng.lat, e.latlng.lng]);
                    } else {
                        markerRef.current = L.marker([e.latlng.lat, e.latlng.lng]).addTo(map);
                    }
                    onChange({ lat, lon });
                });

                mapRef.current = map;
                mapInstance = map;
            })
            .catch(() => {});

        return () => {
            cancelled = true;
            if (mapInstance) mapInstance.remove();
            mapRef.current = null;
            markerRef.current = null;
        };
    }, [defaultCenter[0], defaultCenter[1], defaultZoom, tileUrl]);

    const handlePlaceSearch = async () => {
        if (!searchQuery.trim()) return;
        setSearching(true);
        try {
            const res = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
                    searchQuery.trim()
                )}`
            );
            const results = await res.json();
            if (Array.isArray(results) && results[0]) {
                const latNum = parseFloat(results[0].lat);
                const lonNum = parseFloat(results[0].lon);
                if (mapRef.current && window.L) {
                    mapRef.current.setView([latNum, lonNum], Math.max(defaultZoom, 12));
                    if (markerRef.current) {
                        markerRef.current.setLatLng([latNum, lonNum]);
                    } else {
                        markerRef.current = window.L.marker([latNum, lonNum]).addTo(mapRef.current);
                    }
                }
                onChange({ lat: latNum.toFixed(6), lon: lonNum.toFixed(6) });
            }
        } finally {
            setSearching(false);
        }
    };

    return (
        <div className="space-y-2.5">
            {enableSearch && (
                <div className="flex gap-2">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handlePlaceSearch();
                            }
                        }}
                        placeholder="Search place name (e.g. Petra, Avebury)…"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                        type="button"
                        onClick={handlePlaceSearch}
                        disabled={searching}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                    >
                        {searching ? '…' : 'Find'}
                    </button>
                </div>
            )}
            <div
                ref={containerRef}
                className="w-full h-64 rounded-xl border border-slate-200 overflow-hidden bg-slate-100 z-0"
            />
            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Latitude (click map or enter)
                    </label>
                    <input
                        type="text"
                        value={value.lat}
                        onChange={(e) => onChange({ ...value, lat: e.target.value })}
                        placeholder={String(defaultCenter[0])}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                </div>
                <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Longitude
                    </label>
                    <input
                        type="text"
                        value={value.lon}
                        onChange={(e) => onChange({ ...value, lon: e.target.value })}
                        placeholder={String(defaultCenter[1])}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                </div>
            </div>
        </div>
    );
}
