export type Bounds = { west: string; south: string; east: string; north: string };
export type NumericBounds = { west: number; south: number; east: number; north: number };
type Point = [number, number];

const server = 'https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/ArcGIS/rest/services/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer';
const layers = [0, 6, 7, 8, 9, 10] as const;
const previewLimit = 2000;
const pageSize = 500;

export function parseBounds(bounds: Bounds): NumericBounds | null {
    if ([bounds.west, bounds.south, bounds.east, bounds.north].some((value) => value.trim() === '')) return null;
    const west = Number(bounds.west);
    const south = Number(bounds.south);
    const east = Number(bounds.east);
    const north = Number(bounds.north);
    if (![west, south, east, north].every(Number.isFinite)
        || west < -180 || east > 180 || south < -90 || north > 90
        || west >= east || south >= north) return null;
    return { west, south, east, north };
}

export async function fetchNhlePreview(bounds: NumericBounds, layer: string, signal: AbortSignal): Promise<{
    points: Point[];
    truncated: boolean;
    unavailable: number;
}> {
    const selectedLayers = layer === 'all' ? [...layers] : layers.filter((id) => String(id) === layer);
    if (selectedLayers.length === 0) throw new Error('Invalid NHLE layer.');

    const points: Point[] = [];
    const seen = new Set<string>();
    let examined = 0;
    let unavailable = 0;
    for (const id of selectedLayers) {
        let offset = 0;
        let more = true;
        while (more) {
            const count = Math.min(pageSize, previewLimit + 1 - examined);
            const params = new URLSearchParams({
                f: 'json', where: '1=1', outFields: 'ListEntry', orderByFields: 'ListEntry ASC, OBJECTID ASC',
                geometry: [bounds.west, bounds.south, bounds.east, bounds.north].join(','),
                geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326',
                spatialRel: 'esriSpatialRelIntersects', returnGeometry: id === 0 ? 'true' : 'false',
                returnCentroid: id === 0 ? 'false' : 'true',
                resultOffset: String(offset), resultRecordCount: String(count),
            });
            const response = await fetch(`${server}/${id}/query`, { method: 'POST', body: params, signal });
            if (!response.ok) throw new Error(`Historic England map preview failed (HTTP ${response.status}).`);
            const data = await response.json();
            if (data?.error) {
                throw new Error(typeof data.error.message === 'string'
                    ? `Historic England map preview failed: ${data.error.message}`
                    : 'Historic England map preview failed.');
            }
            if (!data || !Array.isArray(data.features)
                || (data.exceededTransferLimit !== undefined && typeof data.exceededTransferLimit !== 'boolean')) {
                throw new Error('Historic England returned an invalid map preview.');
            }
            if (data.features.length > count) throw new Error('Historic England returned an invalid map page.');
            more = data.exceededTransferLimit ?? data.features.length === count;
            if (more && data.features.length === 0) throw new Error('Historic England returned an invalid map page.');
            for (const feature of data.features) {
                if (++examined > previewLimit) return { points, truncated: true, unavailable };
                const listEntry = String(feature?.attributes?.ListEntry ?? '');
                if (!/^\d+$/.test(listEntry)) {
                    unavailable++;
                    continue;
                }
                if (seen.has(listEntry)) continue;
                const candidates: unknown[] = id === 0 && Array.isArray(feature?.geometry?.points)
                    ? feature.geometry.points : [[feature?.centroid?.x, feature?.centroid?.y]];
                const valid = candidates.filter((point): point is [number, number] => Array.isArray(point)
                    && point.length >= 2 && typeof point[0] === 'number' && typeof point[1] === 'number'
                    && Number.isFinite(point[0]) && Number.isFinite(point[1])
                    && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90);
                const point = valid.find(([lon, lat]) => lon >= bounds.west && lon <= bounds.east && lat >= bounds.south && lat <= bounds.north) ?? valid[0];
                if (point) {
                    seen.add(listEntry);
                    points.push([point[1], point[0]]);
                }
                else unavailable++;
            }
            offset += data.features.length;
        }
    }

    return { points, truncated: false, unavailable };
}
