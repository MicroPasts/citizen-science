import React, { useId } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { DateFieldConfig } from '../templatePresets';

export interface DateRangeValue {
    start: string;
    end: string;
    approximate?: boolean;
}

interface Props {
    value: DateRangeValue;
    onChange: (val: DateRangeValue) => void;
    config?: DateFieldConfig;
}

export default function DateRangePicker({ value, onChange, config }: Props) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const inputType = config?.includeTime ? 'datetime-local' : 'date';
    const startLabel = config?.startLabel || t('fields.daterange.start', 'Start date');
    const endLabel = config?.endLabel || t('fields.daterange.end', 'End date');

    const start = value?.start ?? '';
    const end = value?.end ?? '';
    const approximate = Boolean(value?.approximate);

    const invalidOrder = Boolean(start && end && end < start);

    return (
        <div className="space-y-2.5 p-3 border border-slate-200 bg-slate-50/60">
            <div className="grid sm:grid-cols-2 gap-3">
                <div>
                    <label
                        htmlFor={`${idPrefix}-start`}
                        className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                        {startLabel}
                    </label>
                    <input
                        id={`${idPrefix}-start`}
                        type={inputType}
                        min={config?.min}
                        max={config?.max}
                        value={start}
                        onChange={(e) => onChange({ ...value, start: e.target.value, end })}
                        className="w-full px-3 py-2 border border-slate-300 bg-white text-sm"
                    />
                </div>
                <div>
                    <label
                        htmlFor={`${idPrefix}-end`}
                        className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                        {endLabel}
                    </label>
                    <input
                        id={`${idPrefix}-end`}
                        type={inputType}
                        min={start || config?.min}
                        max={config?.max}
                        value={end}
                        onChange={(e) => onChange({ ...value, start, end: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 bg-white text-sm"
                    />
                </div>
            </div>

            {invalidOrder && (
                <p role="alert" className="text-xs font-medium text-red-600">
                    {t('fields.daterange.invalid_order', 'End date must be on or after the start date.')}
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                {config?.allowApproximate && (
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={approximate}
                            onChange={(e) =>
                                onChange({ start, end, approximate: e.target.checked })
                            }
                        />
                        {t('fields.daterange.approximate', 'Approximate / circa date range')}
                    </label>
                )}
                {(start || end) && (
                    <button
                        type="button"
                        onClick={() => onChange({ start: '', end: '', approximate: false })}
                        className="ml-auto text-xs font-semibold text-slate-600 hover:text-red-600 underline cursor-pointer"
                    >
                        {t('fields.daterange.clear', 'Clear dates')}
                    </button>
                )}
            </div>
        </div>
    );
}
