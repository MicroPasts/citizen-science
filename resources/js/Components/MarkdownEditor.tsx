import React, { useRef, useState } from 'react';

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
    const [mode, setMode] = useState<'write' | 'preview'>('write');
    const ref = useRef<HTMLTextAreaElement>(null);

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
            {label && <label className="block text-xs font-semibold text-slate-700">{label}</label>}
            <div className="border border-slate-200 bg-white">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border-b border-slate-200">
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => setMode('write')}
                            className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition ${
                                mode === 'write'
                                    ? 'bg-[#2c1f6d] text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Write
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('preview')}
                            className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition ${
                                mode === 'preview'
                                    ? 'bg-[#2c1f6d] text-white'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            Preview
                        </button>
                    </div>

                    {mode === 'write' && (
                        <div className="flex items-center gap-1 text-xs">
                            <button
                                type="button"
                                title="Bold"
                                onClick={() => wrap('**', '**', 'bold text')}
                                className="px-2 py-0.5 font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                                B
                            </button>
                            <button
                                type="button"
                                title="Italic"
                                onClick={() => wrap('*', '*', 'italic text')}
                                className="px-2 py-0.5 italic text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                                I
                            </button>
                            <button
                                type="button"
                                title="Heading"
                                onClick={() => wrap('## ', '', 'Heading')}
                                className="px-2 py-0.5 font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                                H2
                            </button>
                            <button
                                type="button"
                                title="Bullet List"
                                onClick={() => wrap('- ', '', 'List item')}
                                className="px-2 py-0.5 text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                                • List
                            </button>
                            <button
                                type="button"
                                title="Link"
                                onClick={() => wrap('[', '](https://example.org)', 'link text')}
                                className="px-2 py-0.5 text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                                Link
                            </button>
                            <button
                                type="button"
                                title="Inline Code"
                                onClick={() => wrap('`', '`', 'code')}
                                className="px-2 py-0.5 font-mono text-slate-700 hover:bg-slate-200 cursor-pointer"
                            >
                                {'</>'}
                            </button>
                        </div>
                    )}
                </div>

                {mode === 'write' ? (
                    <textarea
                        ref={ref}
                        rows={rows}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        placeholder={placeholder}
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white focus:outline-none resize-y"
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
