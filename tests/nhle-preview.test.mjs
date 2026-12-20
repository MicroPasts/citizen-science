import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchNhlePreview, parseBounds } from '../resources/js/Components/Projects/Manage/nhlePreview.ts';

const bounds = { west: '-2', south: '51', east: '-1', north: '52' };
const area = { west: -2, south: 51, east: -1, north: 52 };

test('requires a valid complete bounding box, ignoring other form fields', () => {
    assert.deepEqual(parseBounds({ ...bounds, query: '', mode: 'area' }), area);
    assert.equal(parseBounds({ ...bounds, east: '' }), null);
    assert.equal(parseBounds({ ...bounds, east: '-3' }), null);
    assert.equal(parseBounds({ ...bounds, north: '91' }), null);
    assert.equal(parseBounds({ ...bounds, west: 'NaN' }), null);
});

test('loads point and polygon pages with the selected area and WGS84 geometry', async () => {
    const originalFetch = globalThis.fetch;
    const requests = [];
    globalThis.fetch = async (url, options) => {
        const params = options.body;
        requests.push({ url, params });
        const features = url.includes('/0/query')
            ? [{ attributes: { ListEntry: 1 }, geometry: { points: [[-5, 50], [-1.5, 51.5]] } }]
            : url.includes('/6/query') ? [
                { attributes: { ListEntry: 1 }, centroid: { x: -1.5, y: 51.5 } },
                { attributes: { ListEntry: 2 }, centroid: { x: -1.6, y: 51.6 } },
                { attributes: { ListEntry: 3 } },
            ] : [];
        return Response.json({ features });
    };
    try {
        const result = await fetchNhlePreview(area, 'all', new AbortController().signal);
        assert.deepEqual(result, { points: [[51.5, -1.5], [51.6, -1.6]], truncated: false, unavailable: 1 });
        assert.equal(requests.length, 6);
        assert.equal(requests[0].params.get('geometry'), '-2,51,-1,52');
        assert.equal(requests[0].params.get('spatialRel'), 'esriSpatialRelIntersects');
        assert.equal(requests[0].params.get('returnGeometry'), 'true');
        assert.equal(requests[1].params.get('returnCentroid'), 'true');
        assert.equal(requests[1].params.get('outSR'), '4326');
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('paginates a selected layer and reports an incomplete preview above 2,000 features', async () => {
    const originalFetch = globalThis.fetch;
    const offsets = [];
    globalThis.fetch = async (url, { body }) => {
        assert.match(url, /\/0\/query$/);
        const offset = Number(body.get('resultOffset'));
        const count = Number(body.get('resultRecordCount'));
        offsets.push(offset);
        return Response.json({
            features: Array.from({ length: count }, (_, index) => ({ attributes: { ListEntry: offset + index + 1 }, geometry: { points: [[-1.5, 51.5]] } })),
            exceededTransferLimit: true,
        });
    };
    try {
        const result = await fetchNhlePreview(area, '0', new AbortController().signal);
        assert.equal(result.points.length, 2000);
        assert.equal(result.truncated, true);
        assert.deepEqual(offsets, [0, 500, 1000, 1500, 2000]);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('surfaces service errors instead of showing an empty preview', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ error: { message: 'Unavailable' } });
    try {
        await assert.rejects(fetchNhlePreview(area, '6', new AbortController().signal), /Unavailable/);
    } finally {
        globalThis.fetch = originalFetch;
    }
});
