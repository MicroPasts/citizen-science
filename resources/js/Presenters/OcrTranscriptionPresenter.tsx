import { useTranslation } from '../hooks/useTranslation';
import React, { useEffect, useRef, useState } from 'react';
import Tooltip from '../Components/Tooltip';
import { useTaskPresenter } from '../sdk/useTaskPresenter';
import TaskProgressIndicator from './TaskProgressIndicator';
import TaskAttribution from './TaskAttribution';
import IiifMinimalViewer from './IiifMinimalViewer';

interface OcrTaskInfo {
    title?: string;
    question?: string;
    image_url?: string;
    url_b?: string;
    manifest_url?: string;
    ocr_draft?: string;
    language?: string;
    shelfmark?: string;
}

interface OcrAnswer {
    transcription: string;
    language: string;
    script_type: string;
    quality: string;
    status: string;
    marginalia: string;
}

export default function OcrTranscriptionPresenter({
    projectShortName,
}: {
    projectShortName: string;
}) {
    const { t } = useTranslation();
    const { task, progress, loading, submitting, completedAll, error, submitAnswer, skipTask } =
        useTaskPresenter<OcrTaskInfo, OcrAnswer>(projectShortName);

    const [transcription, setTranscription] = useState('');
    const [language, setLanguage] = useState('English');
    const [scriptType, setScriptType] = useState('Handwritten / Cursive');
    const [quality, setQuality] = useState('Clear / Legible');
    const [status, setStatus] = useState('Proofread & Verified');
    const [marginalia, setMarginalia] = useState('');
    const [validationError, setValidationError] = useState<string | null>(null);

    // 2D image reading aids (zoom, rotate, high-contrast for faded ink)
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [highContrast, setHighContrast] = useState(false);

    const editorRef = useRef<HTMLTextAreaElement>(null);

    // Pre-populate HTR/OCR draft when a new task loads
    useEffect(() => {
        if (!task) return;
        const info = task.info ?? {};
        setTranscription(info.ocr_draft ?? '');
        setLanguage(info.language ?? 'English');
        setMarginalia('');
        setValidationError(null);
        setZoom(1);
        setRotation(0);
        setHighContrast(false);
    }, [task?.id]);

    const insertTag = (before: string, after = '') => {
        const el = editorRef.current;
        if (!el) return;
        const start = el.selectionStart ?? transcription.length;
        const end = el.selectionEnd ?? transcription.length;
        const selected = transcription.slice(start, end);
        const next =
            transcription.slice(0, start) + before + selected + after + transcription.slice(end);
        setTranscription(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + before.length, start + before.length + selected.length);
        });
    };

    if (loading) return <div className="p-8 text-center opacity-70">Loading next document…</div>;
    if (error) return <div className="p-6 bg-red-50 text-red-700 border border-red-200">{error}</div>;
    if (completedAll || !task) {
        return (
            <div className="p-8 text-center space-y-2 bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                <h2 className="text-2xl font-bold">All documents transcribed!</h2>
                <p className="text-sm opacity-75">
                    You have completed {progress.done} of {progress.total} pages.
                </p>
            </div>
        );
    }

    const info = task.info ?? {};
    const imageUrl = info.image_url || info.url_b;
    const lineCount = Math.max(1, transcription.split('\n').length);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!transcription.trim()) {
            setValidationError('Please enter or verify the transcription text before submitting.');
            return;
        }
        setValidationError(null);
        await submitAnswer({
            transcription: transcription.trim(),
            language,
            script_type: scriptType,
            quality,
            status,
            marginalia: marginalia.trim(),
        });
    };

    return (
        <div className="space-y-4">
            <TaskProgressIndicator
                label="OCR / HTR Document Transcription"
                taskId={task.id}
                done={progress.done}
                total={progress.total}
            />
            <TaskAttribution info={task.info} />

            <div className="grid lg:grid-cols-12 gap-5 items-start">
                {/* Left: Document Viewer (7 cols) */}
                <div className="lg:col-span-7 lg:sticky lg:top-20 bg-white border border-slate-200 shadow-xs">
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-xs font-bold text-[#192036] truncate">
                                {info.title || `Document Page #${task.id}`}
                            </p>
                            {info.shelfmark && (
                                <p className="text-[11px] font-mono text-slate-500">{info.shelfmark}</p>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                                className="px-2 py-1 border border-slate-300 bg-white hover:border-[#2c1f6d] font-semibold cursor-pointer"
                            >
                                −
                            </button>
                            <span className="font-mono text-[11px] px-1">{Math.round(zoom * 100)}%</span>
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                                className="px-2 py-1 border border-slate-300 bg-white hover:border-[#2c1f6d] font-semibold cursor-pointer"
                            >
                                +
                            </button>
                            <button
                                type="button"
                                onClick={() => setRotation((r) => (r + 90) % 360)}
                                className="px-2.5 py-1 border border-slate-300 bg-white hover:border-[#2c1f6d] font-semibold cursor-pointer"
                            >
                                Rotate 90°
                            </button>
                            <Tooltip content="Boost contrast for faded ink">
                                <button
                                    type="button"
                                    aria-pressed={highContrast}
                                    onClick={() => setHighContrast((c) => !c)}
                                    className={`min-h-7 px-2.5 py-1 border font-semibold cursor-pointer transition ${
                                        highContrast
                                            ? 'bg-[#2c1f6d] text-white border-[#2c1f6d] underline underline-offset-4'
                                            : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d]'
                                    }`}
                                >
                                    {highContrast && <span aria-hidden="true">✓ </span>}
                                    Ink Boost
                                </button>
                            </Tooltip>
                        </div>
                    </div>

                    {info.manifest_url ? (
                        <IiifMinimalViewer manifestUrl={info.manifest_url} taskInfo={info} height="560px" />
                    ) : (
                        <div className="overflow-auto bg-slate-900/95 h-[560px] flex items-center justify-center p-4">
                            {imageUrl ? (
                                <img
                                    src={imageUrl}
                                    alt={info.title || `Task ${task.id}`}
                                    style={{
                                        transform: `scale(${zoom}) rotate(${rotation}deg)`,
                                        filter: highContrast ? 'contrast(1.45) grayscale(0.6)' : undefined,
                                    }}
                                    className="max-h-full max-w-full object-contain transition-transform duration-150 origin-center"
                                />
                            ) : (
                                <p className="text-xs text-slate-400">
                                    No image_url or manifest_url attached to this OCR task.
                                </p>
                            )}
                        </div>
                    )}

                    {info.manifest_url && (
                        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                            <span className="font-mono truncate">IIIF: {info.manifest_url}</span>
                            <a
                                href={info.manifest_url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-semibold text-[#2c1f6d] hover:underline shrink-0 ml-2"
                            >
                                Open Manifest ↗
                            </a>
                        </div>
                    )}
                </div>

                {/* Right: Transkribus-style Transcription Workspace (5 cols) */}
                <form
                    onSubmit={handleSubmit}
                    className="lg:col-span-5 bg-white border border-slate-200 shadow-xs p-5 space-y-4"
                >
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[#192036]">
                            {info.question || 'Transcribe & Proofread Text'}
                        </h2>
                        {info.ocr_draft && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
                                HTR Draft Loaded
                            </span>
                        )}
                    </div>

                    {/* Paleography Tag Toolbar */}
                    <div className="flex flex-wrap gap-1 p-1.5 bg-slate-50 border border-slate-200 text-[11px] font-mono">
                        {[
                            ['[unclear]', '[/unclear]', 'unclear'],
                            ['[illegible]', '', 'illegible'],
                            ['[+ ', ']', 'insertion'],
                            ['[- ', ']', 'deletion'],
                            ['¶\n', '', '¶ para'],
                        ].map(([before, after, label]) => (
                            <button
                                key={label}
                                type="button"
                                onClick={() => insertTag(before, after)}
                                className="px-2 py-1 bg-white border border-slate-200 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer"
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {/* Line-numbered Editor */}
                    <div className="border border-slate-300 flex bg-white focus-within:border-[#2c1f6d]">
                        <div
                            aria-hidden="true"
                            className="py-2.5 px-2 bg-slate-50 border-r border-slate-200 text-[11px] font-mono text-slate-400 select-none text-right leading-6"
                        >
                            {Array.from({ length: Math.max(lineCount, 10) }, (_, i) => (
                                <div key={i}>{i + 1}</div>
                            ))}
                        </div>
                        <textarea
                            ref={editorRef}
                            rows={11}
                            value={transcription}
                            onChange={(e) => setTranscription(e.target.value)}
                            placeholder="Transcribe line-by-line preserving original spelling and line breaks…"
                            className="w-full px-3 py-2.5 text-sm font-mono leading-6 bg-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2c1f6d] resize-y"
                        />
                    </div>
                    {validationError && (
                        <p className="text-xs font-medium text-red-600">{validationError}</p>
                    )}

                    {/* Structured Paleography Metadata */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Language</label>
                            <input
                                type="text"
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                className="w-full px-2.5 py-1.5 border border-slate-200 bg-white"
                            />
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Script / Hand</label>
                            <select
                                value={scriptType}
                                onChange={(e) => setScriptType(e.target.value)}
                                className="w-full px-2.5 py-1.5 border border-slate-200 bg-white"
                            >
                                <option>Handwritten / Cursive</option>
                                <option>Printed / Typeset</option>
                                <option>Secretary Hand</option>
                                <option>Copperplate</option>
                                <option>Blackletter / Gothic</option>
                                <option>Mixed Print &amp; Manuscript</option>
                            </select>
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Legibility</label>
                            <select
                                value={quality}
                                onChange={(e) => setQuality(e.target.value)}
                                className="w-full px-2.5 py-1.5 border border-slate-200 bg-white"
                            >
                                <option>Clear / Legible</option>
                                <option>Faded / Partially Legible</option>
                                <option>Damaged / Obscured</option>
                            </select>
                        </div>
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Status</label>
                            <select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="w-full px-2.5 py-1.5 border border-slate-200 bg-white"
                            >
                                <option>Proofread &amp; Verified</option>
                                <option>Needs Second Review</option>
                                <option>Blank / No Text</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Marginalia / Editorial Notes
                        </label>
                        <input
                            type="text"
                            value={marginalia}
                            onChange={(e) => setMarginalia(e.target.value)}
                            placeholder="Stamps, marginal notes, watermarks, or uncertain readings…"
                            className="w-full px-3 py-2 border border-slate-200 bg-white text-xs"
                        />
                    </div>

                    <div className="flex items-center gap-3 pt-2 border-t border-slate-100">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {submitting ? 'Saving…' : 'Submit Transcription'}
                        </button>
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={skipTask}
                            className="ml-auto px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                        >
                            Skip
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
