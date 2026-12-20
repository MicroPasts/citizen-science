import React from 'react';
import CustomHtmlPresenter from './CustomHtmlPresenter';
import AdaptiveFormPresenter from './AdaptiveFormPresenter';
import ImageClassificationPresenter from './ImageClassificationPresenter';
import {
    DISCOVERED_TEMPLATES,
    PresenterField,
    TEMPLATE_PRESETS,
} from './templatePresets';

export type PresenterTemplateName = string;

export interface PresenterConfig {
    template?: PresenterTemplateName;
    template_name?: string;
    question?: string;
    choices?: string[];
    fields?: string[];
    schema?: PresenterField[];
    pre_enricher_url?: string;
    html?: string;
}

interface Props {
    projectShortName: string;
    presenterType: 'react' | 'custom_html';
    presenterConfig?: PresenterConfig | null;
}

// Auto-discover all *Presenter.tsx components in this folder
const presenterModules = import.meta.glob('./*Presenter.tsx', {
    eager: true,
    import: 'default',
}) as Record<string, React.ComponentType<Record<string, unknown>>>;

const COMPONENT_MAP: Record<string, React.ComponentType<Record<string, unknown>>> = {};
for (const [path, Comp] of Object.entries(presenterModules)) {
    const name = path.replace('./', '').replace(/\.tsx$/, '');
    COMPONENT_MAP[name] = Comp;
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
    const manifest = DISCOVERED_TEMPLATES[template];

    // Special case: ImageClassificationPresenter also receives defaultChoices
    if (template === 'image_classification') {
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

    // Dedicated auto-discovered React Presenter Component
    if (manifest?.kind === 'component' && manifest.component && COMPONENT_MAP[manifest.component]) {
        const Comp = COMPONENT_MAP[manifest.component];
        return <Comp projectShortName={projectShortName} presenterConfig={presenterConfig} />;
    }

    // Adaptive JSON-Schema Presenter
    const preset = TEMPLATE_PRESETS[template] ?? TEMPLATE_PRESETS.text_transcription;
    const schema =
        presenterConfig?.schema && presenterConfig.schema.length > 0
            ? presenterConfig.schema
            : (preset?.fields ?? []);

    return (
        <AdaptiveFormPresenter
            projectShortName={projectShortName}
            title={presenterConfig?.template_name || preset?.label || manifest?.label || 'Task'}
            defaultQuestion={presenterConfig?.question || preset?.question || 'Complete the fields below'}
            schema={schema}
            i18nKey={template}
        />
    );
}
