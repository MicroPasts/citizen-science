import React, { useId, useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import type { GeoNamesFieldConfig } from '../templatePresets';

export interface GeoNamesValue {
    geonameId: number;
    name: string;
    adminName1?: string;
    countryName?: string;
    countryCode?: string;
    lat?: string;
    lng?: string;
    uri: string;
}

interface Props {
    value: GeoNamesValue | null;
    onChange: (val: GeoNamesValue | null) => void;
    config?: GeoNamesFieldConfig;
    placeholder?: string;
}

export default function GeoNamesLookupField({ value, onChange, config, placeholder }: Props) {
    const { t } = useTranslation();
    const idPrefix = useId();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<GeoNamesValue[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const runSearch = async () => {
        const trimmed = query.trim();
        if (trimmed.length < 2) return;
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ q: trimmed });
            if (config?.country) params.set('country', config.country);
            if (config?.featureClass) params.set('featureClass', config.featureClass);
            if (config?.maxRows) params.set('maxRows', String(config.maxRows));

            const res = await fetch(`/api/v1/lookups/geonames?${params.toString()}`, {
                headers: { Accept: 'application/json' },
            });
            const data = await res.json();
            if (data.error_code === 'missing_username') {
                setError(
                    t(
                        'fields.geonames.missing_username',
                        'GeoNames lookup requires a free GeoNames username. Set GEONAMES_USERNAME in .env.'
                    )
                );
                setResults([]);
            } else if (data.error) {
                setError(String(data.error));
                setResults([]);
            } else {
                setResults(Array.isArray(data.results) ? data.results : []);
            }
        } catch {
            setError(t('fields.geonames.error', 'Could not search GeoNames right now.'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-2.5 p-3 border border-slate-200 bg-slate-50/60">
            {value && value.geonameId ? (
                <div className="flex items-start justify-between gap-3 p-2.5 bg-white border border-[#2c1f6d]/30">
                    <div className="min-w-0 text-xs space-y-0.5">
                        <div className="font-bold text-[#192036]">
                            {value.name}
                            <span className="ml-2 px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 text-slate-700">
                                ID: {value.geonameId}
                            </span>
                        </div>
                        <p className="text-slate-600">
                            {[value.adminName1, value.countryName].filter(Boolean).join(', ')}
                            {value.lat && value.lng ? ` · ${value.lat}, ${value.lng}` : ''}
                        </p>
                        <a
                            href={value.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-[11px] font-semibold text-[#2c1f6d] underline"
                        >
                            {value.uri}
                        </a>
                    </div>
                    <button
                        type="button"
                        aria-label={t('fields.geonames.clear', 'Clear selected GeoNames place')}
                        onClick={() => onChange(null)}
                        className="min-w-7 min-h-7 px-2 text-xs font-semibold text-red-600 hover:bg-red-50 border border-slate-200 cursor-pointer"
                    >
                        {t('fields.common.clear', 'Clear')}
                    </button>
                </div>
            ) : null}

            <div className="flex gap-2">
                <input
                    id={`${idPrefix}-search`}
                    type="search"
                    value={query}
                    placeholder={
                        placeholder ||
                        t('fields.geonames.placeholder', 'Search GeoNames place (e.g. Petra, Bath, York)…')
                    }
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            runSearch();
                        }
                    }}
                    className="flex-1 px-3 py-1.5 border border-slate-300 bg-white text-sm"
                />
                <button
                    type="button"
                    disabled={loading || query.trim().length < 2}
                    onClick={runSearch}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer"
                >
                    {loading
                        ? t('fields.common.searching', 'Searching…')
                        : t('fields.common.search', 'Search')}
                </button>
            </div>

            {error && (
                <p role="alert" className="text-xs font-medium text-red-600">
                    {error}
                </p>
            )}

            {results.length > 0 && (
                <ul
                    role="listbox"
                    aria-label={t('fields.geonames.results', 'GeoNames search results')}
                    className="max-h-48 overflow-y-auto divide-y divide-slate-200 border border-slate-200 bg-white"
                >
                    {results.map((item) => (
                        <li key={item.geonameId}>
                            <button
                                type="button"
                                onClick={() => {
                                    onChange(item);
                                    setResults([]);
                                }}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2"
                            >
                                <span>
                                    <strong className="text-[#192036]">{item.name}</strong>
                                    <span className="text-slate-500 ml-1.5">
                                        {[item.adminName1, item.countryName].filter(Boolean).join(', ')}
                                    </span>
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                                    #{item.geonameId}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
