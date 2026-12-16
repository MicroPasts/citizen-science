import React, { useId } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { MeasurementFieldConfig } from '../templatePresets';

export interface MeasurementValue {
    amount: string;
    unit: string;
    uncertain?: boolean;
}

interface Props {
    value: MeasurementValue;
    onChange: (val: MeasurementValue) => void;
    config?: MeasurementFieldConfig;
}

export default function MeasurementField({ value, onChange, config }: Props) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const units = config?.units?.length ? config.units : ['mm', 'cm', 'm', 'g', 'kg'];
    const amount = value?.amount ?? '';
    const unit = value?.unit || units[0];
    const uncertain = Boolean(value?.uncertain);

    return (
        <div className="space-y-2 p-3 border border-slate-200 bg-slate-50/60">
            <div className="flex items-end gap-2">
                <div className="flex-1">
                    <label
                        htmlFor={`${idPrefix}-amount`}
                        className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                        {t('fields.measurement.value', 'Value')}
                    </label>
                    <input
                        id={`${idPrefix}-amount`}
                        type="number"
                        min={config?.min}
                        max={config?.max}
                        step={config?.step ?? 'any'}
                        value={amount}
                        placeholder="0.0"
                        onChange={(e) => onChange({ amount: e.target.value, unit, uncertain })}
                        className="w-full px-3 py-2 border border-slate-300 bg-white text-sm font-mono"
                    />
                </div>
                <div className="w-28">
                    <label
                        htmlFor={`${idPrefix}-unit`}
                        className="block text-[11px] font-semibold text-slate-700 mb-1"
                    >
                        {t('fields.measurement.unit', 'Unit')}
                    </label>
                    <select
                        id={`${idPrefix}-unit`}
                        value={unit}
                        onChange={(e) => onChange({ amount, unit: e.target.value, uncertain })}
                        className="w-full"
                    >
                        {units.map((u) => (
                            <option key={u} value={u}>
                                {u}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {config?.allowUncertain && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={uncertain}
                        onChange={(e) =>
                            onChange({ amount, unit, uncertain: e.target.checked })
                        }
                    />
                    {t('fields.measurement.uncertain', 'Estimated / approximate measurement')}
                </label>
            )}
        </div>
    );
}
