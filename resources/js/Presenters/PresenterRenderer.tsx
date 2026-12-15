import React from 'react';
import ImageClassificationPresenter from './ImageClassificationPresenter';
import CustomHtmlPresenter from './CustomHtmlPresenter';
import AdaptiveFormPresenter from './AdaptiveFormPresenter';
import IiifAnnotatorPresenter from './IiifAnnotatorPresenter';
import Heritage3dPresenter from './Heritage3dPresenter';
import OcrTranscriptionPresenter from './OcrTranscriptionPresenter';
import AudioTranscriptionPresenter from './AudioTranscriptionPresenter';
import { PresenterField, TEMPLATE_PRESETS } from './templatePresets';

export type PresenterTemplateName =
    | 'image_classification'
    | 'text_transcription'
    | 'bronze_age_index'
    | 'middle_east_postcards'
    | 'horsfield'
    | 'nhm_specimen'
    | 'inaturalist_observation'
    | 'medical_histology'
    | 'aerial_cropmarks'
    | 'ocr_transcription'
    | 'audio_transcription'
    | 'iiif_annotator'
    | 'heritage_3d';

export interface PresenterConfig {
    template?: PresenterTemplateName;
    question?: string;
    choices?: string[];
    fields?: string[];
    schema?: PresenterField[];
    html?: string;
}

interface Props {
    projectShortName: string;
    presenterType: 'react' | 'custom_html';
    presenterConfig?: PresenterConfig | null;
}

export default function PresenterRenderer({
    projectShortName,
    presenterType,
    presenterConfig,
}: Props) {
    if (presenterType === 'custom_html' && presenterConfig?.html) {
        return (
            <CustomHtmlPresenter
                projectShortName={projectShortName}
                html={presenterConfig.html}
            />
        );
    }

    const template = presenterConfig?.template ?? 'image_classification';

    if (template === 'iiif_annotator') {
        return <IiifAnnotatorPresenter projectShortName={projectShortName} />;
    }

    if (template === 'heritage_3d') {
        return <Heritage3dPresenter projectShortName={projectShortName} />;
    }

    if (template === 'ocr_transcription') {
        return <OcrTranscriptionPresenter projectShortName={projectShortName} />;
    }

    if (template === 'audio_transcription') {
        return <AudioTranscriptionPresenter projectShortName={projectShortName} />;
    }

    if (template !== 'image_classification') {
        const preset = TEMPLATE_PRESETS[template] ?? TEMPLATE_PRESETS.text_transcription;
        const schema =
            presenterConfig?.schema && presenterConfig.schema.length > 0
                ? presenterConfig.schema
                : preset.fields;

        return (
            <AdaptiveFormPresenter
                projectShortName={projectShortName}
                title={preset.label}
                defaultQuestion={presenterConfig?.question || preset.question}
                schema={schema}
            />
        );
    }

    return (
        <ImageClassificationPresenter
            projectShortName={projectShortName}
            defaultChoices={
                presenterConfig?.choices && presenterConfig.choices.length > 0
                    ? presenterConfig.choices
                    : undefined
            }
        />
    );
}
