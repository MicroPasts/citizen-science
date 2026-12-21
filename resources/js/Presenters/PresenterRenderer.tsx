import React, { Suspense, lazy, useMemo, useState } from 'react';
import { TaskDisplayPanel, TaskInfoReporterContext, type TaskDisplayConfig } from '../sdk/taskDisplay';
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
    display?: TaskDisplayConfig;
}

export type { TaskDisplayConfig };

interface Props {
    projectShortName: string;
    presenterType: 'react' | 'custom_html';
    presenterConfig?: PresenterConfig | null;
}

const presenterModules = import.meta.glob('./*Presenter.tsx');
const componentLoaders = Object.fromEntries(
    Object.entries(presenterModules).map(([path, loader]) => [
        path.replace('./', '').replace(/\.tsx$/, ''),
        loader,
    ])
);
const CustomHtmlPresenter = lazy(() => import('./CustomHtmlPresenter'));
const AdaptiveFormPresenter = lazy(() => import('./AdaptiveFormPresenter'));
const ImageClassificationPresenter = lazy(() => import('./ImageClassificationPresenter'));

function PresenterLoading() {
    return (
        <div className="p-8 text-center text-sm text-slate-500 bg-[var(--theme-surface)] border border-[var(--theme-border)]">
            Loading presenter…
        </div>
    );
}

function PresenterRendererInner({
    projectShortName,
    presenterType,
    presenterConfig,
}: Props) {
    if (presenterType === 'custom_html' && presenterConfig?.html) {
        return (
            <Suspense fallback={<PresenterLoading />}>
                <CustomHtmlPresenter
                    projectShortName={projectShortName}
                    html={presenterConfig.html}
                />
            </Suspense>
        );
    }

    const template = presenterConfig?.template ?? 'image_classification';
    const manifest = DISCOVERED_TEMPLATES[template];

    // Special case: ImageClassificationPresenter also receives defaultChoices
    if (template === 'image_classification') {
        return (
            <Suspense fallback={<PresenterLoading />}>
                <ImageClassificationPresenter
                    projectShortName={projectShortName}
                    defaultChoices={
                        presenterConfig?.choices && presenterConfig.choices.length > 0
                            ? presenterConfig.choices
                            : undefined
                    }
                />
            </Suspense>
        );
    }

    // Dedicated auto-discovered React Presenter Component
    const loader = manifest?.component ? componentLoaders[manifest.component] : undefined;
    const Component = useMemo(
        () => loader ? lazy(loader as () => Promise<{ default: React.ComponentType<Record<string, unknown>> }>) : null,
        [loader]
    );
    if (manifest?.kind === 'component' && Component) {
        return (
            <Suspense fallback={<PresenterLoading />}>
                <Component projectShortName={projectShortName} presenterConfig={presenterConfig} />
            </Suspense>
        );
    }

    // Adaptive JSON-Schema Presenter
    const preset = TEMPLATE_PRESETS[template] ?? TEMPLATE_PRESETS.text_transcription;
    const schema =
        presenterConfig?.schema && presenterConfig.schema.length > 0
            ? presenterConfig.schema
            : (preset?.fields ?? []);

    return (
        <Suspense fallback={<PresenterLoading />}>
            <AdaptiveFormPresenter
                projectShortName={projectShortName}
                title={presenterConfig?.template_name || preset?.label || manifest?.label || 'Task'}
                defaultQuestion={presenterConfig?.question || preset?.question || 'Complete the fields below'}
                schema={schema}
                i18nKey={template}
                display={presenterConfig?.display}
            />
        </Suspense>
    );
}

export default function PresenterRenderer(props: Props) {
    const [info, setInfo] = useState<unknown>(null);
    const { presenterType, presenterConfig } = props;
    const template = presenterConfig?.template ?? 'image_classification';
    const manifest = DISCOVERED_TEMPLATES[template];
    const handlesOwnDisplay =
        presenterType === 'custom_html' ||
        (template !== 'image_classification' && manifest?.kind !== 'component');
    return (
        <TaskInfoReporterContext.Provider value={setInfo}>
            {!handlesOwnDisplay && <TaskDisplayPanel info={info} display={presenterConfig?.display} />}
            <PresenterRendererInner {...props} />
        </TaskInfoReporterContext.Provider>
    );
}
