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

export const TEMPLATE_PRESETS: Record<
    string,
    { label: string; question: string; fields: PresenterField[] }
> = {
    bronze_age_index: {
        label: 'MicroPasts: Bronze Age Index',
        question: 'Transcribe this Bronze Age Index card',
        fields: [
            { key: 'objectType', label: 'Object Type', type: 'text', placeholder: 'e.g. Palstave, Flat axe', width: 'half' },
            { key: 'rightCorner', label: 'Top-Right Corner Ref', type: 'text', width: 'half' },
            { key: 'site', label: 'Site / Findspot', type: 'text', width: 'half' },
            { key: 'gridRef', label: 'Grid Reference', type: 'text', width: 'half' },
            { key: 'collection', label: 'Collection / Museum', type: 'text', width: 'full' },
            { key: 'dateDiscoveryYear', label: 'Discovery Year', type: 'text', placeholder: 'YYYY', width: 'half' },
            { key: 'composition', label: 'Composition', type: 'text', width: 'half' },
            { key: 'length', label: 'Length', type: 'text', width: 'half' },
            { key: 'width', label: 'Width', type: 'text', width: 'half' },
            { key: 'patina', label: 'Patina', type: 'text', width: 'half' },
            { key: 'surface', label: 'Surface', type: 'text', width: 'half' },
            { key: 'description', label: 'Description', type: 'textarea', width: 'full' },
            { key: 'publications', label: 'Publications', type: 'text', width: 'full' },
            { key: 'remarks', label: 'Remarks', type: 'textarea', width: 'full' },
        ],
    },
    middle_east_postcards: {
        label: 'MicroPasts: Middle East Postcards',
        question: 'Please help us to transcribe this postcard',
        fields: [
            { key: 'date', label: 'Date / Postmark', type: 'text', placeholder: 'e.g. 14 May 1923', width: 'full' },
            { key: 'address', label: 'Recipient & Address', type: 'textarea', width: 'full' },
            { key: 'message', label: 'Message Transcription', type: 'textarea', width: 'full' },
            { key: 'translation', label: 'Translation (if not in English)', type: 'textarea', width: 'full' },
            { key: 'comments', label: 'Comments / Notes', type: 'textarea', width: 'full' },
        ],
    },
    horsfield: {
        label: 'MicroPasts: Horsfield Archive',
        question: 'Tag and geolocate this archival photograph',
        fields: [
            { key: 'imageLabel', label: 'Image Label / Subject', type: 'text', placeholder: 'e.g. Petra Treasury, Jerash Arch', width: 'full' },
            {
                key: 'activities',
                label: 'Activities',
                type: 'multiselect',
                options: [
                    'agriculture', 'craft', 'dance', 'excavation', 'field camp',
                    'food preparation', 'landscape', 'mining', 'procession',
                    'reconstruction', 'recreation', 'religion', 'site view',
                    'surveying', 'trade', 'transport', 'warfare', 'wedding',
                ],
                width: 'full',
            },
            {
                key: 'things',
                label: 'Things / Objects',
                type: 'multiselect',
                options: [
                    'altar', 'animal', 'aqueduct', 'arch', 'bridge', 'building',
                    'camel', 'car', 'castle', 'cemetery', 'column', 'inscription',
                    'mosaic', 'pottery', 'relief', 'ruin', 'statue', 'temple',
                    'tent', 'theatre', 'tomb', 'wall',
                ],
                width: 'full',
            },
            {
                key: 'theme',
                label: 'Theme',
                type: 'multiselect',
                options: [
                    'archaeology', 'architecture', 'daily life', 'epigraphy',
                    'ethnography', 'landscape', 'monument', 'portrait', 'religion', 'travel',
                ],
                width: 'full',
            },
            {
                key: 'people',
                label: 'People',
                type: 'multiselect',
                options: [
                    'archaeologist', 'bedouin', 'child', 'crowd', 'family',
                    'group', 'man', 'soldier', 'woman', 'worker',
                ],
                width: 'full',
            },
            { key: 'keywordsUser', label: 'Additional Keywords', type: 'text', placeholder: 'comma-separated', width: 'full' },
            { key: 'orientation', label: 'Camera Orientation', type: 'select', options: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], width: 'half' },
            {
                key: 'pleiadesID',
                label: 'Pleiades Place',
                type: 'select',
                options: [
                    'Petra (697725)', 'Gerasa / Jerash (678158)', 'Philadelphia / Amman (697728)',
                    'Bostra / Bosra (678068)', 'Gadara / Umm Qais (678140)', 'Pella (678327)',
                    'Qasr Amra', 'Kerak', 'Madaba (697696)', 'Jericho (687928)', 'Jerusalem (687928)',
                ],
                width: 'half',
            },
            {
                key: 'location',
                label: 'Geo-Tagging Map (click to drop pin)',
                type: 'geopoint',
                width: 'full',
                mapConfig: {
                    center: [30.3285, 35.4444],
                    zoom: 7,
                    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                    enableSearch: true,
                },
            },
            { key: 'comments', label: 'Comments', type: 'textarea', width: 'full' },
        ],
    },
    nhm_specimen: {
        label: 'NHM: Herbarium & Specimen Label Transcription',
        question: 'Transcribe Darwin Core metadata from this museum specimen label',
        fields: [
            { key: 'scientificName', label: 'Scientific Name (Taxon)', type: 'text', placeholder: 'e.g. Papaver rhoeas L.', width: 'half', step: 'Taxonomy & Specimen' },
            { key: 'family', label: 'Family', type: 'text', placeholder: 'e.g. Papaveraceae', width: 'half', step: 'Taxonomy & Specimen' },
            { key: 'catalogNumber', label: 'Catalogue / Barcode Number', type: 'text', placeholder: 'e.g. BM000123456', width: 'half', step: 'Taxonomy & Specimen' },
            {
                key: 'typeStatus',
                label: 'Type Status',
                type: 'select',
                options: ['Not a type', 'Holotype', 'Isotype', 'Syntype', 'Paratype', 'Lectotype'],
                width: 'half',
                step: 'Taxonomy & Specimen',
            },
            {
                key: 'condition',
                label: 'Specimen Condition',
                type: 'select',
                options: ['Intact / Good', 'Partial / Fragile', 'Damaged / Pest damage', 'Label obscured'],
                width: 'full',
                step: 'Taxonomy & Specimen',
            },
            { key: 'recordedBy', label: 'Collector (recordedBy)', type: 'text', placeholder: 'e.g. J. Banks & D. Solander', width: 'half', step: 'Collection & Locality' },
            { key: 'eventDate', label: 'Collection Date (eventDate)', type: 'text', placeholder: 'YYYY-MM-DD or verbatim', width: 'half', step: 'Collection & Locality' },
            { key: 'country', label: 'Country', type: 'text', placeholder: 'e.g. United Kingdom', width: 'half', step: 'Collection & Locality' },
            { key: 'locality', label: 'Locality / Vice-County', type: 'text', placeholder: 'e.g. Box Hill, Surrey', width: 'half', step: 'Collection & Locality' },
            { key: 'habitat', label: 'Habitat & Elevation', type: 'text', placeholder: 'e.g. Chalk grassland, 180m', width: 'full', step: 'Collection & Locality' },
            {
                key: 'location',
                label: 'Georeference Collection Locality (click to drop pin)',
                type: 'geopoint',
                width: 'full',
                step: 'Georeference & Label',
                mapConfig: {
                    center: [51.5074, -0.1278],
                    zoom: 5,
                    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                    enableSearch: true,
                },
            },
            { key: 'verbatimLabel', label: 'Verbatim Label Transcription & Remarks', type: 'textarea', width: 'full', step: 'Georeference & Label' },
        ],
    },
    inaturalist_observation: {
        label: 'iNaturalist: Wildlife & Phenology Observation',
        question: 'Identify this species and record its life stage, habitat, and location',
        fields: [
            {
                key: 'iconicTaxon',
                label: 'Taxonomic Group',
                type: 'select',
                options: [
                    'Insects & Pollinators',
                    'Birds',
                    'Plants & Wildflowers',
                    'Fungi & Lichens',
                    'Mammals',
                    'Amphibians & Reptiles',
                    'Marine & Intertidal',
                    'Arachnids',
                    'Molluscs',
                ],
                width: 'half',
            },
            { key: 'speciesGuess', label: 'Species or Common Name', type: 'text', placeholder: 'e.g. Bombus terrestris (Buff-tailed Bumblebee)', width: 'half' },
            {
                key: 'confidence',
                label: 'Identification Confidence',
                type: 'select',
                options: ['Certain (Research Grade)', 'Likely (Needs Confirmation)', 'Genus / Family Only', 'Uncertain'],
                width: 'half',
            },
            {
                key: 'lifeStage',
                label: 'Life Stage / Phenology',
                type: 'select',
                options: ['Adult', 'Juvenile / Immature', 'Larva / Caterpillar', 'Egg / Pupa', 'Flowering', 'Fruiting / Seeding', 'Budding', 'Dormant'],
                width: 'half',
            },
            { key: 'individualCount', label: 'Organism Count', type: 'text', placeholder: 'e.g. 1, 2-5, 10+', width: 'half' },
            {
                key: 'evidence',
                label: 'Evidence of Presence',
                type: 'select',
                options: ['Live Organism', 'Track / Footprint', 'Feather / Shell / Shed', 'Nest / Burrow', 'Gall / Leaf Mine', 'Scat'],
                width: 'half',
            },
            {
                key: 'habitatTags',
                label: 'Habitat & Microhabitat',
                type: 'multiselect',
                options: [
                    'woodland', 'hedgerow', 'meadow / grassland', 'urban garden', 'wetland / marsh',
                    'coastal / intertidal', 'heathland', 'chalk downland', 'deadwood', 'nectar plant',
                ],
                width: 'full',
            },
            {
                key: 'location',
                label: 'Observation Location (click to drop pin)',
                type: 'geopoint',
                width: 'full',
                mapConfig: {
                    center: [52.3555, -1.1743],
                    zoom: 6,
                    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                    enableSearch: true,
                },
            },
            { key: 'notes', label: 'Behaviour & Field Notes', type: 'textarea', width: 'full' },
        ],
    },
    medical_histology: {
        label: 'Medical Science: Cancer Cell & Histology Spotting',
        question: 'Inspect this stained tissue micrograph and classify cancer cell presence and staining',
        fields: [
            {
                key: 'cellPresence',
                label: 'Cancer Cell Presence',
                type: 'select',
                options: [
                    'Cancer Cells Present',
                    'Hyperplasia / Abnormal Growth',
                    'Normal Tissue Only',
                    'Necrotic / Stroma Only',
                    'Image Unclear / Artefact',
                ],
                width: 'half',
            },
            {
                key: 'stainIntensity',
                label: 'Staining Intensity (IHC / H&E)',
                type: 'select',
                options: ['None / Unstained (0)', 'Weak (1+)', 'Moderate (2+)', 'Strong (3+)'],
                width: 'half',
            },
            {
                key: 'positivePct',
                label: 'Estimated Proportion of Abnormal Cells',
                type: 'select',
                options: ['0%', '1–10%', '11–50%', '51–75%', '>75%'],
                width: 'half',
            },
            {
                key: 'confidence',
                label: 'Reviewer Confidence',
                type: 'select',
                options: ['High', 'Medium', 'Low — Flag for Pathologist Review'],
                width: 'half',
            },
            {
                key: 'cellMorphology',
                label: 'Observed Cellular Features',
                type: 'multiselect',
                options: [
                    'irregular nuclei',
                    'mitotic figures',
                    'clustered glands',
                    'infiltrating lymphocytes',
                    'normal stroma',
                    'necrosis',
                    'tissue fold / artefact',
                ],
                width: 'full',
            },
            { key: 'notes', label: 'Pathology & Quality Notes', type: 'textarea', width: 'full' },
        ],
    },
    aerial_cropmarks: {
        label: 'Aerial Archaeology: Crop Mark Identification & Mapping',
        question: 'Identify buried archaeological crop marks in this aerial photograph and map their location',
        fields: [
            {
                key: 'featuresPresent',
                label: 'Crop Mark / Earthwork Features Observed',
                type: 'multiselect',
                options: [
                    'ring ditch / barrow',
                    'rectilinear enclosure',
                    'linear boundary / trackway',
                    'Roman villa / building foundations',
                    'ridge and furrow',
                    'hillfort / earthwork',
                    'parch marks',
                    'modern agricultural mark',
                    'no archaeological features',
                ],
                width: 'full',
            },
            {
                key: 'cropMarkClarity',
                label: 'Visibility & Clarity',
                type: 'select',
                options: ['Very Clear', 'Moderate', 'Faint / Partial', 'Obscured by Cloud or Shadow'],
                width: 'half',
            },
            {
                key: 'estimatedPeriod',
                label: 'Suspected Period',
                type: 'select',
                options: ['Prehistoric / Bronze Age', 'Iron Age', 'Romano-British', 'Medieval', 'Post-Medieval', 'Unknown'],
                width: 'half',
            },
            {
                key: 'preservationRisk',
                label: 'Land Use / Preservation Risk',
                type: 'select',
                options: ['Active Ploughing (Arable)', 'Stable Pasture / Meadow', 'Development / Erosion Risk', 'Unknown'],
                width: 'full',
            },
            {
                key: 'location',
                label: 'Pin Feature Location on Map (click to drop pin)',
                type: 'geopoint',
                width: 'full',
                mapConfig: {
                    center: [52.9, -0.5],
                    zoom: 7,
                    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
                    enableSearch: true,
                },
            },
            { key: 'notes', label: 'Interpretation & Tracing Notes', type: 'textarea', width: 'full' },
        ],
    },
    text_transcription: {
        label: 'Text / Image Transcription',
        question: 'Transcribe or annotate the item below',
        fields: [
            { key: 'transcription', label: 'Transcription', type: 'textarea', width: 'full' },
        ],
    },
};
