export interface MapFieldConfig {
    center?: [number, number];
    zoom?: number;
    tileUrl?: string;
    enableSearch?: boolean;
}

export interface DateFieldConfig {
    min?: string;
    max?: string;
    includeTime?: boolean;
    startLabel?: string;
    endLabel?: string;
    allowApproximate?: boolean;
}

export interface SliderFieldConfig {
    min?: number;
    max?: number;
    step?: number;
    unit?: string;
    minLabel?: string;
    maxLabel?: string;
}

export interface RatingFieldConfig {
    min?: number;
    max?: number;
    minLabel?: string;
    maxLabel?: string;
    style?: 'numbers' | 'stars';
}

export interface TagsFieldConfig {
    suggestions?: string[];
    maxTags?: number;
}

export interface MeasurementFieldConfig {
    units?: string[];
    min?: number;
    max?: number;
    step?: number | 'any';
    allowUncertain?: boolean;
}

export interface ColorFieldConfig {
    swatches?: Array<{ label: string; hex: string }>;
    allowCustom?: boolean;
}

export interface MarkdownFieldConfig {
    rows?: number;
    helperText?: string;
    maxLength?: number;
}

export interface GeoNamesFieldConfig {
    country?: string;
    featureClass?: string;
    maxRows?: number;
}

export interface NhleFieldConfig {
    limit?: number;
}

export interface PresenterFieldTranslation {
    label?: string;
    placeholder?: string;
    options?: Record<string, string>;
}

export interface PresenterField {
    key: string;
    label: string;
    type:
        | 'text'
        | 'textarea'
        | 'markdown'
        | 'select'
        | 'radio'
        | 'multiselect'
        | 'geopoint'
        | 'geonames'
        | 'nhle'
        | 'date'
        | 'daterange'
        | 'slider'
        | 'rating'
        | 'tags'
        | 'measurement'
        | 'color';
    placeholder?: string;
    options?: string[];
    width?: 'half' | 'full';
    step?: string;
    required?: boolean;
    maxLength?: number;
    mapConfig?: MapFieldConfig;
    dateConfig?: DateFieldConfig;
    translations?: Record<string, PresenterFieldTranslation>;
    sliderConfig?: SliderFieldConfig;
    ratingConfig?: RatingFieldConfig;
    tagsConfig?: TagsFieldConfig;
    measurementConfig?: MeasurementFieldConfig;
    colorConfig?: ColorFieldConfig;
    markdownConfig?: MarkdownFieldConfig;
    geonamesConfig?: GeoNamesFieldConfig;
    nhleConfig?: NhleFieldConfig;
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
