import { generateAnnotation } from '@allmaps/annotation';

export type Coordinates = [number, number];

export interface ControlPoint {
    resource: Coordinates;
    geo: Coordinates;
}

export interface ImageResource {
    id: string;
    width: number;
    height: number;
    type: 'ImageService1' | 'ImageService2' | 'ImageService3' | 'Image';
}

export interface GeoreferenceTaskInfo {
    image_url?: string;
    url_b?: string;
    url_m?: string;
    iiif_service?: string;
    iiif_info_json?: string;
    manifest_url?: string;
    canvas_id?: string;
    canvas_index?: number;
    label?: string;
    question?: string;
}

function object(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value as Record<string, unknown>
        : null;
}

function first(value: unknown): unknown {
    return Array.isArray(value) ? value[0] : value;
}

function identifier(value: unknown): string | undefined {
    const item = object(value);
    const id = item?.id ?? item?.['@id'];
    return typeof id === 'string' && id ? id : undefined;
}

export function sourceFromManifest(manifest: unknown, canvasId?: string, canvasIndex?: number): { service?: string; image?: string } {
    const data = object(manifest);
    const sequence = object(first(data?.sequences));
    const canvases = Array.isArray(data?.items) ? data.items : sequence?.canvases;
    if (!Array.isArray(canvases) || canvases.length === 0) {
        throw new Error('The IIIF manifest has no canvases.');
    }

    const canvas = canvasId
        ? canvases.find((item) => identifier(item) === canvasId)
        : canvasIndex && canvasIndex > 0 ? canvases[canvasIndex - 1] : canvases.length === 1 ? canvases[0] : null;
    if (!canvas) {
        throw new Error('Select a canvas for this IIIF manifest before starting this task.');
    }
    const canvasObject = object(canvas);
    const page = object(first(canvasObject?.items));
    const annotation = object(first(page?.items));
    const legacyAnnotation = object(first(canvasObject?.images));
    const body = object(first(annotation?.body ?? legacyAnnotation?.resource));
    const service = identifier(first(body?.service));
    const image = identifier(body);
    if (!service && !image) {
        throw new Error('The selected IIIF canvas has no supported image.');
    }
    return { service, image };
}

export function hasUsableControlPoints(points: ControlPoint[]): boolean {
    if (points.length < 3 || points.some(({ resource, geo }) =>
        !resource.every(Number.isFinite) || !geo.every(Number.isFinite)
        || geo[0] < -180 || geo[0] > 180 || geo[1] < -90 || geo[1] > 90)) {
        return false;
    }
    const nonCollinear = (coordinates: Coordinates[]): boolean => {
        const [origin, ...others] = coordinates;
        return others.some((a, i) => others.slice(i + 1).some((b) => {
            const ax = a[0] - origin[0];
            const ay = a[1] - origin[1];
            const bx = b[0] - origin[0];
            const by = b[1] - origin[1];
            return Math.abs(ax * by - ay * bx) > 1e-10 * Math.hypot(ax, ay) * Math.hypot(bx, by);
        }));
    };
    return nonCollinear(points.map((point) => point.resource)) && nonCollinear(points.map((point) => point.geo));
}

export function makeGeoreferencedMap(resource: ImageResource, points: ControlPoint[]) {
    if (resource.type === 'Image') {
        return null;
    }
    if (!hasUsableControlPoints(points)) {
        throw new Error('Add at least three non-collinear matching control points.');
    }
    return {
        type: 'GeoreferencedMap',
        resource,
        gcps: points,
        resourceMask: [[0, 0], [resource.width, 0], [resource.width, resource.height], [0, resource.height]],
        transformation: { type: 'polynomial', options: { order: 1 } },
    };
}

export function makeGeoreferenceAnnotation(resource: ImageResource, points: ControlPoint[]) {
    const map = makeGeoreferencedMap(resource, points);
    return map ? generateAnnotation(map) : null;
}
