import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { RatingFieldConfig } from '../templatePresets';

interface Props {
    value: number | '';
    onChange: (val: number) => void;
    config?: RatingFieldConfig;
    label?: string;
}

export default function RatingScaleField({ value, onChange, config, label }: Props) {
    const { t } = useTranslation();
    const min = config?.min ?? 1;
    const max = config?.max ?? 5;
    const style = config?.style ?? 'numbers';
    const steps: number[] = [];
    for (let i = min; i <= max; i++) {
        steps.push(i);
    }

    return (
        <div className="space-y-2 p-3 border border-slate-200 bg-slate-50/60">
            <div
                role="radiogroup"
                aria-label={label || t('fields.rating.label', 'Rating scale')}
                className="flex flex-wrap items-center gap-1.5"
            >
                {steps.map((n) => {
                    const selected = value === n;
                    const filledStar = style === 'stars' && typeof value === 'number' && n <= value;
                    return (
                        <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={`${n} of ${max}`}
                            onClick={() => onChange(n)}
                            className={`min-w-9 min-h-9 px-2.5 text-xs font-bold border cursor-pointer transition inline-flex items-center justify-center ${
                                selected
                                    ? 'bg-[#2c1f6d] text-white border-[#2c1f6d] underline underline-offset-4'
                                    : filledStar
                                      ? 'bg-amber-50 text-amber-700 border-amber-400'
                                      : 'bg-white text-slate-700 border-slate-300 hover:border-[#2c1f6d]'
                            }`}
                        >
                            {style === 'stars' ? (
                                <span aria-hidden="true">{filledStar ? '★' : '☆'}</span>
                            ) : (
                                n
                            )}
                        </button>
                    );
                })}
            </div>

            {(config?.minLabel || config?.maxLabel) && (
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>{config?.minLabel ?? `${min}`}</span>
                    <span>{config?.maxLabel ?? `${max}`}</span>
                </div>
            )}
        </div>
    );
}
