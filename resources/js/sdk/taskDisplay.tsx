import React, { createContext, useContext } from 'react';
import TaskDisplayBlocks from '../Presenters/TaskDisplayBlocks';

export type DisplayBlockType = 'image' | 'iiif' | 'model3d' | 'audio' | 'video' | 'title' | 'text' | 'field' | 'link';
export interface DisplayBlock {
    type: DisplayBlockType;
    key: string;
    label?: string;
}

export interface TaskDisplayConfig {
    /** Ordered blocks for the left-hand source column. Overrides the legacy fields below when non-empty. */
    blocks?: DisplayBlock[];
    title_field?: string;
    image_field?: string;
    text_field?: string;
    question_field?: string;
    extra_fields?: { key: string; label?: string }[];
}

/** Resolve a top-level or dotted/nested path (e.g. "meta.title", "creators.0.name"). */
export function getInfoPath(info: unknown, path?: string): unknown {
    if (!path || !info) return undefined;
    if (typeof info === 'object' && path in (info as object)) return (info as Record<string, unknown>)[path];
    let cur: unknown = info;
    for (const part of path.split('.')) {
        if (cur === null || typeof cur !== 'object') return undefined;
        cur = (cur as Record<string, unknown>)[part];
    }
    return cur;
}

export function pickInfo(info: unknown, path?: string): string | undefined {
    const v = getInfoPath(info, path);
    if (v === undefined || v === null || v === '') return undefined;
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

export const TaskInfoReporterContext = createContext<((info: unknown) => void) | null>(null);

export function useReportTaskInfo() {
    return useContext(TaskInfoReporterContext);
}

/** Blocks panel, used for presenters that don't render the display config themselves. */
export function TaskDisplayPanel({ info, display }: { info: unknown; display?: TaskDisplayConfig }) {
    if (!display || !info || typeof info !== 'object') return null;
    if (display.blocks && display.blocks.length > 0) {
        return (
            <div className="mb-4 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-3">
                <TaskDisplayBlocks blocks={display.blocks} info={info as Record<string, unknown>} taskId={0} />
            </div>
        );
    }
    const title = pickInfo(info, display.title_field);
    const extras = (display.extra_fields ?? [])
        .map((f) => ({ label: f.label || f.key, value: pickInfo(info, f.key) }))
        .filter((f) => f.value !== undefined);
    if (!title && extras.length === 0) return null;
    return (
        <div className="mb-4 p-4 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-2">
            {title && <h3 className="text-base font-semibold">{title}</h3>}
            {extras.length > 0 && (
                <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    {extras.map((f) => (
                        <React.Fragment key={f.label}>
                            <dt className="font-semibold text-slate-500">{f.label}</dt>
                            <dd className="break-words">{f.value}</dd>
                        </React.Fragment>
                    ))}
                </dl>
            )}
        </div>
    );
}
