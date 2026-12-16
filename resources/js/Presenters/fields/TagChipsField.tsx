import React, { useId, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { TagsFieldConfig } from '../templatePresets';

interface Props {
    value: string[];
    onChange: (val: string[]) => void;
    config?: TagsFieldConfig;
    placeholder?: string;
}

export default function TagChipsField({ value, onChange, config, placeholder }: Props) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const [draft, setDraft] = useState('');
    const tags = Array.isArray(value) ? value : [];
    const maxTags = config?.maxTags;
    const suggestions = (config?.suggestions ?? []).filter((s) => !tags.includes(s));

    const addTag = (raw: string) => {
        const clean = raw.trim();
        if (!clean) return;
        if (tags.includes(clean)) {
            setDraft('');
            return;
        }
        if (maxTags && tags.length >= maxTags) return;
        onChange([...tags, clean]);
        setDraft('');
    };

    const removeTag = (tag: string) => {
        onChange(tags.filter((t) => t !== tag));
    };

    return (
        <div className="space-y-2 p-3 border border-slate-200 bg-slate-50/60">
            {tags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label={t('fields.tags.selected', 'Selected tags')}>
                    {tags.map((tag) => (
                        <li
                            key={tag}
                            className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 text-xs font-semibold bg-[#2c1f6d] text-white"
                        >
                            <span>{tag}</span>
                            <button
                                type="button"
                                aria-label={`Remove tag ${tag}`}
                                onClick={() => removeTag(tag)}
                                className="min-w-6 min-h-6 inline-flex items-center justify-center hover:bg-white/20 cursor-pointer"
                            >
                                <span aria-hidden="true">×</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <div className="flex gap-2">
                <input
                    id={`${idPrefix}-input`}
                    type="text"
                    value={draft}
                    disabled={Boolean(maxTags && tags.length >= maxTags)}
                    placeholder={placeholder || t('fields.tags.placeholder', 'Type a tag and press Enter…')}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault();
                            addTag(draft);
                        } else if (e.key === 'Backspace' && draft === '' && tags.length > 0) {
                            removeTag(tags[tags.length - 1]);
                        }
                    }}
                    className="flex-1 px-3 py-1.5 border border-slate-300 bg-white text-sm"
                />
                <button
                    type="button"
                    disabled={!draft.trim() || Boolean(maxTags && tags.length >= maxTags)}
                    onClick={() => addTag(draft)}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:border-[#2c1f6d] disabled:opacity-50 cursor-pointer"
                >
                    {t('fields.tags.add', 'Add')}
                </button>
            </div>

            {suggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500">
                        {t('fields.tags.suggestions', 'Suggestions:')}
                    </span>
                    {suggestions.map((s) => (
                        <button
                            key={s}
                            type="button"
                            disabled={Boolean(maxTags && tags.length >= maxTags)}
                            onClick={() => addTag(s)}
                            className="min-h-6 px-2 py-0.5 text-[11px] font-medium bg-white border border-slate-300 text-slate-700 hover:border-[#2c1f6d] hover:text-[#2c1f6d] disabled:opacity-50 cursor-pointer"
                        >
                            + {s}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
