import React, { useId, useRef, useState } from 'react';
import Tooltip from './Tooltip';
import { useTranslation } from '../hooks/useTranslation';

interface MarkdownEditorProps {
    label?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    rows?: number;
    helperText?: string;
}

function escapeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderSimpleMarkdown(md: string): string {
    if (!md.trim()) return '<p class="text-slate-400 italic">Nothing to preview yet.</p>';

    const lines = escapeHtml(md).split('\n');
    const out: string[] = [];
    let inList = false;

    const inline = (s: string) =>
        s
            .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 bg-slate-100 text-[#2c1f6d] font-mono text-xs">$1</code>')
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/\*([^*]+)\*/g, '<em>$1</em>')
            .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" class="text-[#2c1f6d] underline">$1</a>');

    for (const raw of lines) {
        const line = raw.trim();
        if (line.startsWith('- ') || line.startsWith('* ')) {
            if (!inList) {
                out.push('<ul class="list-disc pl-5 space-y-1 my-2">');
                inList = true;
            }
            out.push(`<li>${inline(line.slice(2))}</li>`);
            continue;
        }
        if (inList) {
            out.push('</ul>');
            inList = false;
        }
        if (line.startsWith('### ')) {
            out.push(`<h4 class="font-bold text-sm mt-3 mb-1">${inline(line.slice(4))}</h4>`);
        } else if (line.startsWith('## ')) {
            out.push(`<h3 class="font-bold text-base mt-3 mb-1">${inline(line.slice(3))}</h3>`);
        } else if (line.startsWith('# ')) {
            out.push(`<h2 class="font-bold text-lg mt-3 mb-1">${inline(line.slice(2))}</h2>`);
        } else if (line === '') {
            out.push('<div class="h-2"></div>');
        } else {
            out.push(`<p class="leading-relaxed">${inline(line)}</p>`);
        }
    }
    if (inList) out.push('</ul>');
    return out.join('');
}

export default function MarkdownEditor({
    label,
    value,
    onChange,
    placeholder,
    rows = 4,
    helperText,
}: MarkdownEditorProps) {
    const { t } = useTranslation();
    const [mode, setMode] = useState<'write' | 'preview'>('write');
    const ref = useRef<HTMLTextAreaElement>(null);
    const textareaId = useId();

    const wrap = (before: string, after = '', fallback = 'text') => {
        const el = ref.current;
        if (!el) return;
        const start = el.selectionStart ?? value.length;
        const end = el.selectionEnd ?? value.length;
        const selected = value.slice(start, end) || fallback;
        const next = value.slice(0, start) + before + selected + after + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + before.length, start + before.length + selected.length);
        });
    };

    return (
        <div className="space-y-1">
            {label && (
                <label htmlFor={textareaId} className="block text-xs font-semibold text-slate-700">
                    {label}
                </label>
            )}
            <div className="border border-slate-200 bg-white">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border-b border-slate-200">
                    <div className="flex items-center gap-1" role="group" aria-label={t("ui.components.markdown_editor.editor_mode", "Editor mode")}>
                        <button
                            type="button"
                            aria-pressed={mode === 'write'}
                            onClick={() => setMode('write')}
                            className={`min-h-7 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition ${
                                mode === 'write'
                                    ? 'bg-[#2c1f6d] text-white underline underline-offset-4'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {t("ui.components.markdown_editor.write", "Write")}</button>
                        <button
                            type="button"
                            aria-pressed={mode === 'preview'}
                            onClick={() => setMode('preview')}
                            className={`min-h-7 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition ${
                                mode === 'preview'
                                    ? 'bg-[#2c1f6d] text-white underline underline-offset-4'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {t("ui.components.markdown_editor.preview", "Preview")}</button>
                    </div>

                    {mode === 'write' && (
                        <div className="flex items-center gap-1 text-xs" role="toolbar" aria-label={t("ui.components.markdown_editor.markdown_formatting", "Markdown formatting")}>
                            <Tooltip content="Bold">
                                <button
                                    type="button"
                                    aria-label={t("ui.components.markdown_editor.bold", "Bold")}
                                    onClick={() => wrap('**', '**', 'bold text')}
                                    className="min-w-7 min-h-7 inline-flex items-center justify-center px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                                >
                                    <span aria-hidden="true">B</span>
                                </button>
                            </Tooltip>
                            <Tooltip content="Italic">
                                <button
                                    type="button"
                                    aria-label={t("ui.components.markdown_editor.italic", "Italic")}
                                    onClick={() => wrap('*', '*', 'italic text')}
                                    className="min-w-7 min-h-7 inline-flex items-center justify-center px-2 py-0.5 italic text-slate-700 hover:bg-slate-200 cursor-pointer"
                                >
                                    <span aria-hidden="true">I</span>
                                </button>
                            </Tooltip>
                            <Tooltip content="Heading">
                                <button
                                    type="button"
                                    aria-label={t("ui.components.markdown_editor.heading", "Heading")}
                                    onClick={() => wrap('## ', '', 'Heading')}
                                    className="min-w-7 min-h-7 inline-flex items-center justify-center px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                                >
                                    <span aria-hidden="true">H2</span>
                                </button>
                            </Tooltip>
                            <Tooltip content="Bullet list">
                                <button
                                    type="button"
                                    aria-label={t("ui.components.markdown_editor.bullet_list", "Bullet list")}
                                    onClick={() => wrap('- ', '', 'List item')}
                                    className="min-w-7 min-h-7 inline-flex items-center justify-center px-2 py-0.5 text-slate-700 hover:bg-slate-200 cursor-pointer"
                                >
                                    <span aria-hidden="true">• </span>{t("ui.components.markdown_editor.list", "List")}</button>
                            </Tooltip>
                            <Tooltip content="Insert link">
                                <button
                                    type="button"
                                    aria-label={t("ui.components.markdown_editor.insert_link", "Insert link")}
                                    onClick={() => wrap('[', '](https://example.org)', 'link text')}
                                    className="min-w-7 min-h-7 inline-flex items-center justify-center px-2 py-0.5 text-slate-700 hover:bg-slate-200 cursor-pointer"
                                >
                                    {t("ui.components.markdown_editor.link", "Link")}</button>
                            </Tooltip>
                            <Tooltip content="Inline code">
                                <button
                                    type="button"
                                    aria-label={t("ui.components.markdown_editor.inline_code", "Inline code")}
                                    onClick={() => wrap('`', '`', 'code')}
                                    className="min-w-7 min-h-7 inline-flex items-center justify-center px-2 py-0.5 font-mono text-slate-700 hover:bg-slate-200 cursor-pointer"
                                >
                                    <span aria-hidden="true">{'</>'}</span>
                                </button>
                            </Tooltip>
                        </div>
                    )}
                </div>

                {mode === 'write' ? (
                    <textarea
                        id={textareaId}
                        ref={ref}
                        rows={rows}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        placeholder={placeholder}
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2c1f6d] resize-y"
                    />
                ) : (
                    <div
                        className="px-3.5 py-3 text-sm text-slate-700 min-h-[100px] bg-white"
                        dangerouslySetInnerHTML={{ __html: renderSimpleMarkdown(value) }}
                    />
                )}
            </div>
            {helperText && <p className="text-[11px] text-slate-500">{helperText}</p>}
        </div>
    );
}
