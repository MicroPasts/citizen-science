import React, { useId } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { ColorFieldConfig } from '../templatePresets';

const DEFAULT_SWATCHES = [
    { label: 'Terracotta', hex: '#b45309' },
    { label: 'Ochre', hex: '#d97706' },
    { label: 'Charcoal', hex: '#334155' },
    { label: 'Ivory', hex: '#f5f5dc' },
    { label: 'Cobalt', hex: '#1d4ed8' },
    { label: 'Verdigris', hex: '#0f766e' },
];

interface Props {
    value: string;
    onChange: (val: string) => void;
    config?: ColorFieldConfig;
}

export default function ColorSwatchField({ value, onChange, config }: Props) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const swatches = config?.swatches?.length ? config.swatches : DEFAULT_SWATCHES;
    const allowCustom = config?.allowCustom ?? true;

    return (
        <div className="space-y-2.5 p-3 border border-slate-200 bg-slate-50/60">
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('fields.color.palette', 'Color palette')}>
                {swatches.map((s) => {
                    const selected = value?.toLowerCase() === s.hex.toLowerCase();
                    return (
                        <button
                            key={s.hex}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => onChange(s.hex)}
                            className={`min-h-8 inline-flex items-center gap-2 px-2.5 py-1 text-xs font-semibold border cursor-pointer transition ${
                                selected
                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d] underline underline-offset-4'
                                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d]'
                            }`}
                        >
                            <span
                                aria-hidden="true"
                                className="w-4 h-4 border border-black/20 shrink-0"
                                style={{ backgroundColor: s.hex }}
                            />
                            <span>{s.label}</span>
                        </button>
                    );
                })}
            </div>

            {allowCustom && (
                <div className="flex items-center gap-2">
                    <label
                        htmlFor={`${idPrefix}-custom`}
                        className="text-[11px] font-semibold text-slate-600"
                    >
                        {t('fields.color.custom', 'Custom color:')}
                    </label>
                    <input
                        id={`${idPrefix}-custom`}
                        type="color"
                        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#2c1f6d'}
                        onChange={(e) => onChange(e.target.value)}
                        className="w-8 h-8 border border-slate-300 bg-white cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-600">
                        {value || t('fields.color.none', 'None selected')}
                    </span>
                </div>
            )}
        </div>
    );
}
