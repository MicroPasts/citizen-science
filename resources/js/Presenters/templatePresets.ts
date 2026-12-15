export interface MapFieldConfig {
    center?: [number, number];
    zoom?: number;
    tileUrl?: string;
    enableSearch?: boolean;
}

export interface PresenterField {
    key: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'radio' | 'multiselect' | 'geopoint';
    placeholder?: string;
    options?: string[];
    width?: 'half' | 'full';
    step?: string;
    required?: boolean;
    maxLength?: number;
    mapConfig?: MapFieldConfig;
}

export interface DiscoveredTemplateManifest {
    slug: string;
    label: string;
    shortLabel?: string;
    category?: string;
    kind: 'component' | 'schema';
    component?: string;
    description: string;
    question: string;
    expectedTaskFields?: string[];
    fields?: PresenterField[];
}

// Vite compile-time auto-discovery of every JSON template manifest in ./templates/*.json
const rawManifests = import.meta.glob('./templates/*.json', {
    eager: true,
    import: 'default',
}) as Record<string, DiscoveredTemplateManifest>;

export const DISCOVERED_TEMPLATES: Record<string, DiscoveredTemplateManifest> = {};
export const TEMPLATE_PRESETS: Record<
    string,
    { label: string; question: string; fields: PresenterField[] }
> = {};
export const PRESENTER_LABELS: Record<string, string> = {
    custom_html: 'Custom Presenter',
};

for (const [path, manifest] of Object.entries(rawManifests)) {
    const fallbackSlug = path.replace('./templates/', '').replace(/\.json$/, '');
    const slug = manifest.slug || fallbackSlug;
    DISCOVERED_TEMPLATES[slug] = { ...manifest, slug };
    PRESENTER_LABELS[slug] = manifest.shortLabel || manifest.label;

    if (manifest.kind === 'schema' && Array.isArray(manifest.fields)) {
        TEMPLATE_PRESETS[slug] = {
            label: manifest.label,
            question: manifest.question,
            fields: manifest.fields,
        };
    }
}

export const DISCOVERED_TEMPLATE_LIST: DiscoveredTemplateManifest[] = Object.values(
    DISCOVERED_TEMPLATES
);
