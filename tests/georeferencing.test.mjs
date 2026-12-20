import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAnnotation } from '@allmaps/annotation';
import { hasUsableControlPoints, makeGeoreferenceAnnotation, makeGeoreferencedMap, sourceFromManifest } from '../resources/js/Presenters/georeferencing.ts';

const points = [
    { resource: [0, 0], geo: [-1, 51] },
    { resource: [1000, 0], geo: [0, 51] },
    { resource: [0, 800], geo: [-1, 50] },
];
const resource = { id: 'https://example.test/iiif/map', type: 'ImageService3', width: 1000, height: 800 };

test('IIIF annotations preserve image pixels and longitude-latitude pairs', () => {
    const annotation = makeGeoreferenceAnnotation(resource, points);
    const [map] = parseAnnotation(annotation);
    assert.deepEqual(map.gcps, points);
    assert.deepEqual(
        { id: map.resource.id, type: map.resource.type, width: map.resource.width, height: map.resource.height },
        resource,
    );
    assert.deepEqual(map.resourceMask, [[0, 0], [1000, 0], [1000, 800], [0, 800]]);
    assert.deepEqual(makeGeoreferencedMap(resource, points).gcps, points);
});

test('plain images retain control points but do not claim IIIF annotation support', () => {
    const image = { ...resource, type: 'Image' };
    assert.equal(makeGeoreferenceAnnotation(image, points), null);
    assert.equal(makeGeoreferencedMap(image, points), null);
});

test('rejects collinear, invalid, and incomplete pairs but accepts small geographic areas', () => {
    assert.equal(hasUsableControlPoints(points.slice(0, 2)), false);
    assert.equal(hasUsableControlPoints(points.map((p, i) => ({ ...p, geo: [i, i] }))), false);
    assert.equal(hasUsableControlPoints(points.map((p) => ({ ...p, resource: [1, 1] }))), false);
    assert.equal(hasUsableControlPoints(points.map((p, i) => ({ ...p, geo: [i === 1 ? 0.000001 : 0, i === 2 ? 0.000001 : 0] }))), true);
    assert.equal(hasUsableControlPoints(points.map((p) => ({ ...p, geo: [181, 50] }))), false);
    assert.throws(() => makeGeoreferenceAnnotation(resource, points.slice(0, 2)), /three non-collinear/);
});

test('resolves the selected IIIF v2 and v3 canvas without guessing among multiple canvases', () => {
    const v3 = { items: [
        { id: 'canvas-a', items: [{ items: [{ body: { id: 'image-a', service: [{ id: 'service-a' }] } }] }] },
        { id: 'canvas-b', items: [{ items: [{ body: { id: 'image-b' } }] }] },
    ] };
    assert.deepEqual(sourceFromManifest(v3, 'canvas-a'), { service: 'service-a', image: 'image-a' });
    assert.deepEqual(sourceFromManifest(v3, undefined, 2), { service: undefined, image: 'image-b' });
    assert.throws(() => sourceFromManifest(v3), /Select a canvas/);
    const v2 = { sequences: [{ canvases: [{ '@id': 'canvas', images: [{ resource: { '@id': 'image', service: { '@id': 'service' } } }] }] }] };
    assert.deepEqual(sourceFromManifest(v2), { service: 'service', image: 'image' });
});
