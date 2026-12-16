export interface SinglePageIiifInput {
    manifest_url?: string;
    canvas_id?: string;
    iiif_service?: string;
    iiif_info_json?: string;
    image_url?: string;
    label?: string;
    manifest_label?: string;
}

/**
 * Builds a single-canvas IIIF Presentation 3.0 manifest object for a single task page
 * so @micropasts/iiif-viewer renders ONLY this task's page (with full IIIF deep-zoom
 * tiles and exact W3C canvas_id targeting) rather than the entire multi-page manifest.
 */
export function buildSinglePageIiifManifest(info: SinglePageIiifInput): Record<string, unknown> | null {
    const serviceId = info.iiif_service || (info.iiif_info_json ? info.iiif_info_json.replace(/\/info\.json$/i, '') : '');
    const imageUrl = info.image_url || (serviceId ? `${serviceId.replace(/\/$/, '')}/full/max/0/default.jpg` : '');

    if (!serviceId && !imageUrl) {
        return null;
    }

    const canvasId = info.canvas_id || imageUrl || serviceId;
    const pageLabel = info.label || info.manifest_label || 'Page';

    const body: Record<string, unknown> = {
        id: imageUrl,
        type: 'Image',
        format: 'image/jpeg',
    };

    if (serviceId) {
        body.service = [
            {
                id: serviceId.replace(/\/$/, ''),
                type: 'ImageService2',
                profile: 'level2',
            },
        ];
    }

    return {
        '@context': 'http://iiif.io/api/presentation/3/context.json',
        id: info.manifest_url ? `${info.manifest_url}#canvas=${encodeURIComponent(canvasId)}` : canvasId,
        type: 'Manifest',
        label: { none: [info.manifest_label || pageLabel] },
        items: [
            {
                id: canvasId,
                type: 'Canvas',
                label: { none: [pageLabel] },
                width: 2000,
                height: 2000,
                items: [
                    {
                        id: `${canvasId}/page/1`,
                        type: 'AnnotationPage',
                        items: [
                            {
                                id: `${canvasId}/annotation/1`,
                                type: 'Annotation',
                                motivation: 'painting',
                                body,
                                target: canvasId,
                            },
                        ],
                    },
                ],
            },
        ],
    };
}
