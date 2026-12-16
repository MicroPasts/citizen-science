import React, { useId } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { SliderFieldConfig } from '../templatePresets';

interface Props {
    value: number | '';
    onChange: (val: number) => void;
    config?: SliderFieldConfig;
    label?: string;
}

export default function NumericSliderField({ value, onChange, config, label }: Props) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const min = config?.min ?? 0;
    const max = config?.max ?? 100;
    const step = config?.step ?? 1;
    const unit = config?.unit ?? '';
    const numericValue = typeof value === 'number' && !Number.isNaN(value) ? value : min;

    const handleNumberChange = (raw: string) => {
        const parsed = parseFloat(raw);
        if (Number.isNaN(parsed)) return;
        const clamped = Math.min(max, Math.max(min, parsed));
        onChange(clamped);
    };

    return (
        <div className="space-y-2 p-3 border border-slate-200 bg-slate-50/60">
            <div className="flex items-center gap-3">
                <input
                    id={`${idPrefix}-range`}
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={numericValue}
                    aria-label={label || t('fields.slider.label', 'Numeric slider')}
                    aria-valuemin={min}
                    aria-valuemax={max}
                    aria-valuenow={numericValue}
                    aria-valuetext={unit ? `${numericValue} ${unit}` : String(numericValue)}
                    onChange={(e) => onChange(parseFloat(e.target.value))}
                    className="flex-1 accent-[#2c1f6d] cursor-pointer"
                />
                <div className="flex items-center gap-1 shrink-0">
                    <input
                        id={`${idPrefix}-number`}
                        type="number"
                        min={min}
                        max={max}
                        step={step}
                        value={numericValue}
                        aria-label={
                            label
                                ? `${label} (${t('fields.slider.exact_value', 'exact value')})`
                                : t('fields.slider.exact_value', 'Exact numeric value')
                        }
                        onChange={(e) => handleNumberChange(e.target.value)}
                        className="w-20 px-2 py-1 border border-slate-300 bg-white text-sm text-right font-mono"
                    />
                    {unit && (
                        <span className="text-xs font-semibold text-slate-600">{unit}</span>
                    )}
                </div>
            </div>

            {(config?.minLabel || config?.maxLabel) && (
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>{config?.minLabel ?? `${min}${unit}`}</span>
                    <span>{config?.maxLabel ?? `${max}${unit}`}</span>
                </div>
            )}
        </div>
    );
}
