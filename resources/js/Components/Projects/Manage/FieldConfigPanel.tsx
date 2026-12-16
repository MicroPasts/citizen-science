import DatePicker from '../../DatePicker';
import React from 'react';
import type { PresenterField } from '../../../Presenters/templatePresets';

const MAP_REGION_PRESETS: Record<string, { center: [number, number]; zoom: number }> = {
    uk: { center: [54.0, -2.5], zoom: 6 },
    london: { center: [51.5074, -0.1278], zoom: 10 },
    jordan: { center: [30.3285, 35.4444], zoom: 7 },
    mediterranean: { center: [37.9838, 23.7275], zoom: 5 },
    europe: { center: [48.8566, 10.0], zoom: 4 },
    world: { center: [20.0, 0.0], zoom: 2 },
};

interface FieldConfigPanelProps {
    field: PresenterField;
    updateField: (patch: Partial<PresenterField>) => void;
}

export default function FieldConfigPanel({ field, updateField }: FieldConfigPanelProps) {
    const needsOptions =
        field.type === 'select' || field.type === 'radio' || field.type === 'multiselect';

    if (needsOptions) {
        return (
            <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                    {(field.options ?? []).map((opt, optIdx) => (
                        <span
                            key={`${opt}-${optIdx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-300 text-xs font-medium text-slate-800"
                        >
                            <span>{opt}</span>
                            <button
                                type="button"
                                onClick={() =>
                                    updateField({
                                        options: (field.options ?? []).filter((_, i) => i !== optIdx),
                                    })
                                }
                                className="text-slate-400 hover:text-red-600 font-bold cursor-pointer"
                                aria-label={`Remove ${opt}`}
                            >
                                ×
                            </button>
                        </span>
                    ))}
                </div>
                <div className="flex gap-2">
                    <input
                        type="text"
                        placeholder="Add option(s) — press Enter (comma-separated supported)"
                        onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            const raw = e.currentTarget.value.trim();
                            if (!raw) return;
                            const additions = raw
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean);
                            if (additions.length === 0) return;
                            updateField({
                                options: [...(field.options ?? []), ...additions],
                            });
                            e.currentTarget.value = '';
                        }}
                        className="flex-1 px-2.5 py-1.5 border border-slate-200 bg-white text-xs"
                    />
                </div>
            </div>
        );
    }

    if (field.type === 'geopoint') {
        return (
            <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#2c1f6d]">
                        Geo Map Settings
                    </span>
                    <select
                        value=""
                        onChange={(e) => {
                            const p = MAP_REGION_PRESETS[e.target.value];
                            if (!p) return;
                            updateField({
                                mapConfig: {
                                    ...field.mapConfig,
                                    center: p.center,
                                    zoom: p.zoom,
                                },
                            });
                        }}
                        className="px-2 py-1 border border-slate-200 bg-white text-[11px]"
                    >
                        <option value="">Jump to region preset…</option>
                        <option value="uk">United Kingdom (54.0, -2.5)</option>
                        <option value="london">London (51.51, -0.13)</option>
                        <option value="jordan">Jordan / Petra (30.33, 35.44)</option>
                        <option value="mediterranean">Mediterranean (37.98, 23.73)</option>
                        <option value="europe">Europe (48.86, 10.0)</option>
                        <option value="world">World View (20.0, 0.0)</option>
                    </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    <div>
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            Center Lat
                        </label>
                        <input
                            type="number"
                            step="0.0001"
                            value={field.mapConfig?.center?.[0] ?? 51.5074}
                            onChange={(e) =>
                                updateField({
                                    mapConfig: {
                                        ...field.mapConfig,
                                        center: [
                                            parseFloat(e.target.value) || 0,
                                            field.mapConfig?.center?.[1] ?? 0,
                                        ],
                                    },
                                })
                            }
                            className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            Center Lng
                        </label>
                        <input
                            type="number"
                            step="0.0001"
                            value={field.mapConfig?.center?.[1] ?? -0.1278}
                            onChange={(e) =>
                                updateField({
                                    mapConfig: {
                                        ...field.mapConfig,
                                        center: [
                                            field.mapConfig?.center?.[0] ?? 0,
                                            parseFloat(e.target.value) || 0,
                                        ],
                                    },
                                })
                            }
                            className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            Zoom (1–18)
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={18}
                            value={field.mapConfig?.zoom ?? 6}
                            onChange={(e) =>
                                updateField({
                                    mapConfig: {
                                        ...field.mapConfig,
                                        zoom: Math.min(18, Math.max(1, parseInt(e.target.value, 10) || 6)),
                                    },
                                })
                            }
                            className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                        />
                    </div>
                </div>

                <div className="grid sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-8">
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            Basemap Tile URL
                        </label>
                        <input
                            type="text"
                            value={
                                field.mapConfig?.tileUrl ??
                                'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
                            }
                            onChange={(e) =>
                                updateField({
                                    mapConfig: {
                                        ...field.mapConfig,
                                        tileUrl: e.target.value,
                                    },
                                })
                            }
                            className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                        />
                    </div>
                    <div className="sm:col-span-4 flex items-center gap-2 pb-1">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={field.mapConfig?.enableSearch ?? true}
                                onChange={(e) =>
                                    updateField({
                                        mapConfig: {
                                            ...field.mapConfig,
                                            enableSearch: e.target.checked,
                                        },
                                    })
                                }
                            />
                            Place search
                        </label>
                    </div>
                </div>
            </div>
        );
    }

    if (field.type === 'date' || field.type === 'daterange') {
        return (
            <div className="pt-2 border-t border-slate-200/80 space-y-2">
                <div className="grid sm:grid-cols-2 gap-2">
                    <div>
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            Min Date
                        </label>
                        <DatePicker
                            value={field.dateConfig?.min ?? ''}
                            onChange={(v) =>
                                updateField({
                                    dateConfig: { ...field.dateConfig, min: v || undefined },
                                })
                            }
                            className="w-full px-2 py-1 border border-slate-200 bg-white text-xs text-left flex items-center justify-between"
                        />
                    </div>
                    <div>
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            Max Date
                        </label>
                        <DatePicker
                            value={field.dateConfig?.max ?? ''}
                            onChange={(v) =>
                                updateField({
                                    dateConfig: { ...field.dateConfig, max: v || undefined },
                                })
                            }
                            className="w-full px-2 py-1 border border-slate-200 bg-white text-xs text-left flex items-center justify-between"
                        />
                    </div>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={Boolean(field.dateConfig?.includeTime)}
                            onChange={(e) =>
                                updateField({
                                    dateConfig: { ...field.dateConfig, includeTime: e.target.checked },
                                })
                            }
                        />
                        Include time
                    </label>
                    {field.type === 'daterange' && (
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={Boolean(field.dateConfig?.allowApproximate)}
                                onChange={(e) =>
                                    updateField({
                                        dateConfig: { ...field.dateConfig, allowApproximate: e.target.checked },
                                    })
                                }
                            />
                            Allow &quot;approximate / circa&quot; toggle
                        </label>
                    )}
                </div>
            </div>
        );
    }

    if (field.type === 'slider') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-4 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">Min</label>
                    <input
                        type="number"
                        value={field.sliderConfig?.min ?? 0}
                        onChange={(e) =>
                            updateField({
                                sliderConfig: { ...field.sliderConfig, min: parseFloat(e.target.value) || 0 },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">Max</label>
                    <input
                        type="number"
                        value={field.sliderConfig?.max ?? 100}
                        onChange={(e) =>
                            updateField({
                                sliderConfig: { ...field.sliderConfig, max: parseFloat(e.target.value) || 100 },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">Step</label>
                    <input
                        type="number"
                        step="any"
                        value={field.sliderConfig?.step ?? 1}
                        onChange={(e) =>
                            updateField({
                                sliderConfig: { ...field.sliderConfig, step: parseFloat(e.target.value) || 1 },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">Unit</label>
                    <input
                        type="text"
                        placeholder="%, mm, °C"
                        value={field.sliderConfig?.unit ?? ''}
                        onChange={(e) =>
                            updateField({
                                sliderConfig: { ...field.sliderConfig, unit: e.target.value },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                    />
                </div>
            </div>
        );
    }

    if (field.type === 'rating') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-3 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Max (e.g. 5 or 10)
                    </label>
                    <input
                        type="number"
                        min={2}
                        max={10}
                        value={field.ratingConfig?.max ?? 5}
                        onChange={(e) =>
                            updateField({
                                ratingConfig: { ...field.ratingConfig, max: parseInt(e.target.value, 10) || 5 },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">Style</label>
                    <select
                        value={field.ratingConfig?.style ?? 'numbers'}
                        onChange={(e) =>
                            updateField({
                                ratingConfig: {
                                    ...field.ratingConfig,
                                    style: e.target.value as 'numbers' | 'stars',
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                    >
                        <option value="numbers">Numbers (1–N)</option>
                        <option value="stars">Stars (★)</option>
                    </select>
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        High Label
                    </label>
                    <input
                        type="text"
                        placeholder="e.g. Very confident"
                        value={field.ratingConfig?.maxLabel ?? ''}
                        onChange={(e) =>
                            updateField({
                                ratingConfig: { ...field.ratingConfig, maxLabel: e.target.value },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                    />
                </div>
            </div>
        );
    }

    if (field.type === 'tags') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Suggested Tags (comma-separated)
                    </label>
                    <input
                        type="text"
                        placeholder="pottery, bronze, inscription"
                        value={(field.tagsConfig?.suggestions ?? []).join(', ')}
                        onChange={(e) =>
                            updateField({
                                tagsConfig: {
                                    ...field.tagsConfig,
                                    suggestions: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Max Tags
                    </label>
                    <input
                        type="number"
                        min={1}
                        placeholder="Unlimited"
                        value={field.tagsConfig?.maxTags ?? ''}
                        onChange={(e) =>
                            updateField({
                                tagsConfig: {
                                    ...field.tagsConfig,
                                    maxTags: e.target.value ? parseInt(e.target.value, 10) : undefined,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
            </div>
        );
    }

    if (field.type === 'measurement') {
        return (
            <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[200px]">
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Units (comma-separated)
                    </label>
                    <input
                        type="text"
                        value={(field.measurementConfig?.units ?? ['mm', 'cm', 'm', 'g', 'kg']).join(', ')}
                        onChange={(e) =>
                            updateField({
                                measurementConfig: {
                                    ...field.measurementConfig,
                                    units: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 pb-1 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={Boolean(field.measurementConfig?.allowUncertain)}
                        onChange={(e) =>
                            updateField({
                                measurementConfig: {
                                    ...field.measurementConfig,
                                    allowUncertain: e.target.checked,
                                },
                            })
                        }
                    />
                    Allow &quot;estimated&quot; checkbox
                </label>
            </div>
        );
    }

    if (field.type === 'color') {
        return (
            <div className="pt-2 border-t border-slate-200/80">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={field.colorConfig?.allowCustom ?? true}
                        onChange={(e) =>
                            updateField({
                                colorConfig: {
                                    ...field.colorConfig,
                                    allowCustom: e.target.checked,
                                },
                            })
                        }
                    />
                    Allow custom hex color picker in addition to palette swatches
                </label>
            </div>
        );
    }

    if (field.type === 'geonames') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-3 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Country Code (ISO-2)
                    </label>
                    <input
                        type="text"
                        maxLength={2}
                        placeholder="e.g. GB, JO (blank = all)"
                        value={field.geonamesConfig?.country ?? ''}
                        onChange={(e) =>
                            updateField({
                                geonamesConfig: {
                                    ...field.geonamesConfig,
                                    country: e.target.value.toUpperCase() || undefined,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono uppercase"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Feature Class
                    </label>
                    <select
                        value={field.geonamesConfig?.featureClass ?? ''}
                        onChange={(e) =>
                            updateField({
                                geonamesConfig: {
                                    ...field.geonamesConfig,
                                    featureClass: e.target.value || undefined,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                    >
                        <option value="">All classes</option>
                        <option value="P">P — Populated places</option>
                        <option value="S">S — Spots / buildings / sites</option>
                        <option value="A">A — Administrative regions</option>
                        <option value="T">T — Terrain / mountains</option>
                        <option value="H">H — Hydrographic</option>
                    </select>
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Max Results
                    </label>
                    <input
                        type="number"
                        min={1}
                        max={20}
                        value={field.geonamesConfig?.maxRows ?? 10}
                        onChange={(e) =>
                            updateField({
                                geonamesConfig: {
                                    ...field.geonamesConfig,
                                    maxRows: parseInt(e.target.value, 10) || 10,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
            </div>
        );
    }

    if (field.type === 'nhle') {
        return (
            <div className="pt-2 border-t border-slate-200/80 flex items-center gap-3">
                <div className="w-40">
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Max Results
                    </label>
                    <input
                        type="number"
                        min={1}
                        max={20}
                        value={field.nhleConfig?.limit ?? 10}
                        onChange={(e) =>
                            updateField({
                                nhleConfig: {
                                    ...field.nhleConfig,
                                    limit: parseInt(e.target.value, 10) || 10,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <p className="text-[11px] text-slate-500 pt-3">
                    Uses local <code>public/data/nhle</code> shards when deployed, falling back to Historic England ArcGIS API.
                </p>
            </div>
        );
    }

    if (field.type === 'markdown') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-3 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Rows
                    </label>
                    <input
                        type="number"
                        min={2}
                        max={20}
                        value={field.markdownConfig?.rows ?? 5}
                        onChange={(e) =>
                            updateField({
                                markdownConfig: {
                                    ...field.markdownConfig,
                                    rows: parseInt(e.target.value, 10) || 5,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Max Characters
                    </label>
                    <input
                        type="number"
                        min={50}
                        placeholder="Unlimited"
                        value={field.markdownConfig?.maxLength ?? ''}
                        onChange={(e) =>
                            updateField({
                                markdownConfig: {
                                    ...field.markdownConfig,
                                    maxLength: e.target.value ? parseInt(e.target.value, 10) : undefined,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs font-mono"
                    />
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        Helper Text
                    </label>
                    <input
                        type="text"
                        placeholder="e.g. Supports Markdown"
                        value={field.markdownConfig?.helperText ?? ''}
                        onChange={(e) =>
                            updateField({
                                markdownConfig: {
                                    ...field.markdownConfig,
                                    helperText: e.target.value || undefined,
                                },
                            })
                        }
                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                    />
                </div>
            </div>
        );
    }

    return null;
}
