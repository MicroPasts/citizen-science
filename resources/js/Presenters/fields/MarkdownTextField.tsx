import React from 'react';
import MarkdownEditor from '../../Components/MarkdownEditor';
import { useTranslation } from '../../hooks/useTranslation';
import type { MarkdownFieldConfig } from '../templatePresets';

interface Props {
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
    config?: MarkdownFieldConfig;
}

export default function MarkdownTextField({ value, onChange, placeholder, config }: Props) {
    const { t } = useTranslation();
    const maxLength = config?.maxLength;
    const handleChange = (next: string) => {
        if (maxLength && next.length > maxLength) {
            onChange(next.slice(0, maxLength));
            return;
        }
        onChange(next);
    };

    const helperParts: string[] = [];
    if (config?.helperText) helperParts.push(config.helperText);
    if (maxLength) helperParts.push(`${value.length} / ${maxLength} characters`);

    return (
        <MarkdownEditor
            value={value}
            onChange={handleChange}
            placeholder={
                placeholder ||
                t('fields.markdown.placeholder', 'Write Markdown (**bold**, *italic*, headings, lists, links)…')
            }
            rows={config?.rows ?? 5}
            helperText={helperParts.join(' · ') || undefined}
        />
    );
}
