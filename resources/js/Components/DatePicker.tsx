import React, { useEffect, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { format, isValid, parse } from 'date-fns';
import { useTranslation } from '../hooks/useTranslation';

interface Props {
    value: string;
    onChange: (val: string) => void;
    includeTime?: boolean;
    min?: string;
    max?: string;
    id?: string;
    className?: string;
}

const DATE_FMT = 'yyyy-MM-dd';

function parseValue(v: string): Date | undefined {
    if (!v) return undefined;
    const d = parse(v.slice(0, 10), DATE_FMT, new Date());
    return isValid(d) ? d : undefined;
}

/** Tailwind-styled date (and optional time) picker; emits native-compatible strings. */
export default function DatePicker({ value, onChange, includeTime, min, max, id, className }: Props) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const selected = parseValue(value);
    const time = includeTime && value.length > 10 ? value.slice(11, 16) : '00:00';

    useEffect(() => {
        if (!open) return;
        const onDoc = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onDoc);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDoc);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const emit = (d: Date | undefined, t: string) => {
        if (!d) return onChange('');
        const day = format(d, DATE_FMT);
        onChange(includeTime ? `${day}T${t}` : day);
    };

    const minD = parseValue(min ?? '');
    const maxD = parseValue(max ?? '');
    const display = selected
        ? format(selected, 'd MMM yyyy') + (includeTime ? `, ${time}` : '')
        : '';

    return (
        <div ref={ref} className="relative">
            <button
                id={id}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={() => setOpen((o) => !o)}
                className={
                    className ??
                    'w-full px-3 py-2 border border-slate-300 bg-white text-sm text-left flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-indigo-500'
                }
            >
                <span className={display ? 'text-slate-900' : 'text-slate-400'}>
                    {display || 'Select date…'}
                </span>
                <svg className="w-4 h-4 text-slate-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                    <path d="M6 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm10 6H4v8h12V8Z" />
                </svg>
            </button>

            {open && (
                <div
                    role="dialog"
                    className="absolute z-50 mt-1 p-3 bg-white border border-slate-200 shadow-lg rounded-md"
                >
                    <DayPicker
                        mode="single"
                        selected={selected}
                        defaultMonth={selected}
                        onSelect={(d) => {
                            emit(d, time);
                            if (!includeTime) setOpen(false);
                        }}
                        disabled={[...(minD ? [{ before: minD }] : []), ...(maxD ? [{ after: maxD }] : [])]}
                        classNames={{
                            months: 'relative',
                            month_caption: 'flex justify-center items-center h-8 text-sm font-semibold text-slate-800',
                            nav: 'absolute top-0 inset-x-0 flex justify-between',
                            button_previous: 'p-1.5 rounded hover:bg-slate-100 text-slate-600',
                            button_next: 'p-1.5 rounded hover:bg-slate-100 text-slate-600',
                            month_grid: 'mt-2 border-collapse',
                            weekday: 'w-9 text-[11px] font-medium text-slate-500 pb-1',
                            day: 'p-0 text-center',
                            day_button:
                                'w-9 h-9 text-sm rounded hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer',
                            selected: '[&>button]:bg-indigo-600 [&>button]:text-white [&>button:hover]:bg-indigo-600',
                            today: 'font-bold text-indigo-600',
                            outside: 'text-slate-300',
                            disabled: 'text-slate-300 [&>button]:cursor-not-allowed [&>button:hover]:bg-transparent',
                        }}
                    />
                    <div className="flex items-center justify-between gap-2 pt-2 mt-2 border-t border-slate-200">
                        {includeTime && (
                            <input
                                type="time"
                                value={time}
                                disabled={!selected}
                                onChange={(e) => emit(selected, e.target.value || '00:00')}
                                className="px-2 py-1 border border-slate-300 text-sm"
                            />
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                onChange('');
                                setOpen(false);
                            }}
                            className="text-xs font-semibold text-slate-600 hover:text-red-600 underline cursor-pointer"
                        >
                            {t("fields.common.clear", "Clear")}</button>
                        {includeTime && (
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="px-3 py-1 text-xs font-semibold bg-indigo-600 text-white cursor-pointer"
                            >
                                {t("ui.pages.settings.security.done", "Done")}</button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
