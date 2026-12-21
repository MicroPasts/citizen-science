import DatePicker from '../../DatePicker';
import React from 'react';
import type { PresenterField, PresenterFieldTranslation } from '../../../Presenters/templatePresets';
import { useTranslation } from '../../../hooks/useTranslation';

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
    return renderTypeConfig(field, updateField);
}

export function FieldTranslationsSection({ field, updateField }: FieldConfigPanelProps) {
    const { t, supportedLocales } = useTranslation();
    const [open, setOpen] = React.useState(false);
    const locales = supportedLocales.filter((l) => l.code !== 'en');

    if (locales.length === 0) return null;

    const translations = field.translations ?? {};
    const translatedCount = locales.filter((l) => {
        const entry = translations[l.code];
        if (!entry) return false;
        return Boolean(
            entry.label?.trim() ||
                entry.placeholder?.trim() ||
                (entry.options && Object.values(entry.options).some((v) => v.trim()))
        );
    }).length;

    const updateLocaleTranslation = (
        code: string,
        patch: Partial<PresenterFieldTranslation>
    ) => {
        const current = translations[code] ?? {};
        const nextEntry: PresenterFieldTranslation = {
            ...current,
            ...patch,
        };
        if (!nextEntry.label) delete nextEntry.label;
        if (!nextEntry.placeholder) delete nextEntry.placeholder;
        if (nextEntry.options) {
            const cleanedOptions: Record<string, string> = {};
            for (const [k, v] of Object.entries(nextEntry.options)) {
                if (v) cleanedOptions[k] = v;
            }
            if (Object.keys(cleanedOptions).length > 0) {
                nextEntry.options = cleanedOptions;
            } else {
                delete nextEntry.options;
            }
        }

        const nextTranslations = { ...translations };
        if (Object.keys(nextEntry).length > 0) {
            nextTranslations[code] = nextEntry;
        } else {
            delete nextTranslations[code];
        }

        updateField({
            translations: Object.keys(nextTranslations).length > 0 ? nextTranslations : undefined,
        });
    };

    return (
        <div className="pt-2 border-t border-slate-200/80">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="flex items-center justify-between w-full text-left text-[11px] font-semibold uppercase tracking-wider text-slate-600 hover:text-slate-900 cursor-pointer"
            >
                <span>
                    {t('ui.components.projects.manage.field_config_panel.translations', 'Translations')}
                    {translatedCount > 0 ? ` (${translatedCount})` : ''}
                </span>
                <span className="text-slate-400">{open ? '−' : '+'}</span>
            </button>
            {open && (
                <div className="mt-2 space-y-2.5">
                    {locales.map((loc) => {
                        const entry = translations[loc.code] ?? {};
                        return (
                            <div
                                key={loc.code}
                                className="p-2 bg-slate-50 border border-slate-200/80 space-y-1.5"
                            >
                                <div className="text-[11px] font-semibold text-slate-700">
                                    {loc.native} ({loc.code})
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    <input
                                        type="text"
                                        placeholder={`${t('ui.components.projects.manage.field_config_panel.label', 'Label')}: ${field.label}`}
                                        value={entry.label ?? ''}
                                        onChange={(e) =>
                                            updateLocaleTranslation(loc.code, {
                                                label: e.target.value,
                                            })
                                        }
                                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                                    />
                                    <input
                                        type="text"
                                        placeholder={`${t('ui.components.projects.manage.field_config_panel.placeholder', 'Placeholder')}${field.placeholder ? `: ${field.placeholder}` : ''}`}
                                        value={entry.placeholder ?? ''}
                                        onChange={(e) =>
                                            updateLocaleTranslation(loc.code, {
                                                placeholder: e.target.value,
                                            })
                                        }
                                        className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                                    />
                                </div>
                                {field.options && field.options.length > 0 && (
                                    <div className="pt-1 space-y-1">
                                        <div className="text-[10px] font-semibold uppercase text-slate-500">
                                            {t('ui.components.projects.manage.field_config_panel.options', 'Options')}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                            {field.options.map((opt) => (
                                                <input
                                                    key={opt}
                                                    type="text"
                                                    placeholder={opt}
                                                    value={entry.options?.[opt] ?? ''}
                                                    onChange={(e) =>
                                                        updateLocaleTranslation(loc.code, {
                                                            options: {
                                                                ...(entry.options ?? {}),
                                                                [opt]: e.target.value,
                                                            },
                                                        })
                                                    }
                                                    className="w-full px-2 py-1 border border-slate-200 bg-white text-xs"
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

function renderTypeConfig(field: PresenterField, updateField: (patch: Partial<PresenterField>) => void) {
    const { t } = useTranslation();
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
                        placeholder={t("ui.components.projects.manage.field_config_panel.add_option_s_press_enter_comma_separated_s", "Add option(s) — press Enter (comma-separated supported)")}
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
                        {t("ui.components.projects.manage.field_config_panel.geo_map_settings", "Geo Map Settings")}</span>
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
                        <option value="">{t("ui.components.projects.manage.field_config_panel.jump_to_region_preset", "Jump to region preset…")}</option>
                        <option value="uk">{t("ui.components.projects.manage.field_config_panel.united_kingdom_54_0_2_5", "United Kingdom (54.0, -2.5)")}</option>
                        <option value="london">{t("ui.components.projects.manage.field_config_panel.london_51_51_0_13", "London (51.51, -0.13)")}</option>
                        <option value="jordan">{t("ui.components.projects.manage.field_config_panel.jordan_petra_30_33_35_44", "Jordan / Petra (30.33, 35.44)")}</option>
                        <option value="mediterranean">{t("ui.components.projects.manage.field_config_panel.mediterranean_37_98_23_73", "Mediterranean (37.98, 23.73)")}</option>
                        <option value="europe">{t("ui.components.projects.manage.field_config_panel.europe_48_86_10_0", "Europe (48.86, 10.0)")}</option>
                        <option value="world">{t("ui.components.projects.manage.field_config_panel.world_view_20_0_0_0", "World View (20.0, 0.0)")}</option>
                    </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                    <div>
                        <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                            {t("ui.components.projects.manage.field_config_panel.center_lat", "Center Lat")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.center_lng", "Center Lng")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.zoom_1_18", "Zoom (1–18)")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.basemap_tile_url", "Basemap Tile URL")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.place_search", "Place search")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.min_date", "Min Date")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.max_date", "Max Date")}</label>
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
                        {t("ui.components.projects.manage.field_config_panel.include_time", "Include time")}</label>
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
                            {t("ui.components.projects.manage.field_config_panel.allow_quot_approximate_circa_quot_toggle", "Allow \"approximate / circa\" toggle")}</label>
                    )}
                </div>
            </div>
        );
    }

    if (field.type === 'slider') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-4 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">{t("ui.components.projects.manage.field_config_panel.min", "Min")}</label>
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
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">{t("ui.components.projects.manage.field_config_panel.max", "Max")}</label>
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
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">{t("studio.legend.step", "Step")}</label>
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
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">{t("fields.measurement.unit", "Unit")}</label>
                    <input
                        type="text"
                        placeholder={t("ui.components.projects.manage.field_config_panel.mm_c", "%, mm, °C")}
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
                        {t("ui.components.projects.manage.field_config_panel.max_e_g_5_or_10", "Max (e.g. 5 or 10)")}</label>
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
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">{t("ui.components.projects.manage.field_config_panel.style", "Style")}</label>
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
                        <option value="numbers">{t("ui.components.projects.manage.field_config_panel.numbers_1_n", "Numbers (1–N)")}</option>
                        <option value="stars">{t("ui.components.projects.manage.field_config_panel.stars", "Stars (★)")}</option>
                    </select>
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        {t("ui.components.projects.manage.field_config_panel.high_label", "High Label")}</label>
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
                        {t("ui.components.projects.manage.field_config_panel.suggested_tags_comma_separated", "Suggested Tags (comma-separated)")}</label>
                    <input
                        type="text"
                        placeholder={t("ui.components.projects.manage.field_config_panel.pottery_bronze_inscription", "pottery, bronze, inscription")}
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
                        {t("ui.components.projects.manage.field_config_panel.max_tags", "Max Tags")}</label>
                    <input
                        type="number"
                        min={1}
                        placeholder={t("ui.components.projects.manage.field_config_panel.unlimited", "Unlimited")}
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
                        {t("ui.components.projects.manage.field_config_panel.units_comma_separated", "Units (comma-separated)")}</label>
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
                    {t("ui.components.projects.manage.field_config_panel.allow_quot_estimated_quot_checkbox", "Allow \"estimated\" checkbox")}</label>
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
                    {t("ui.components.projects.manage.field_config_panel.allow_custom_hex_color_picker_in_addition_", "Allow custom hex color picker in addition to palette swatches")}</label>
            </div>
        );
    }

    if (field.type === 'geonames') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-3 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        {t("ui.components.projects.manage.field_config_panel.country_code_iso_2", "Country Code (ISO-2)")}</label>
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
                        {t("ui.components.projects.manage.field_config_panel.feature_class", "Feature Class")}</label>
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
                        <option value="">{t("ui.components.projects.manage.field_config_panel.all_classes", "All classes")}</option>
                        <option value="P">{t("ui.components.projects.manage.field_config_panel.p_populated_places", "P — Populated places")}</option>
                        <option value="S">{t("ui.components.projects.manage.field_config_panel.s_spots_buildings_sites", "S — Spots / buildings / sites")}</option>
                        <option value="A">{t("ui.components.projects.manage.field_config_panel.a_administrative_regions", "A — Administrative regions")}</option>
                        <option value="T">{t("ui.components.projects.manage.field_config_panel.t_terrain_mountains", "T — Terrain / mountains")}</option>
                        <option value="H">{t("ui.components.projects.manage.field_config_panel.h_hydrographic", "H — Hydrographic")}</option>
                    </select>
                </div>
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        {t("ui.components.projects.manage.field_config_panel.max_results", "Max Results")}</label>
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
                        {t("ui.components.projects.manage.field_config_panel.max_results", "Max Results")}</label>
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
                    {t("ui.components.projects.manage.field_config_panel.uses_local", "Uses local")}<code>{t("ui.components.projects.manage.field_config_panel.public_data_nhle", "public/data/nhle")}</code> {t("ui.components.projects.manage.field_config_panel.shards_when_deployed_falling_back_to_histo", "shards when deployed, falling back to Historic England ArcGIS API.")}</p>
            </div>
        );
    }

    if (field.type === 'markdown') {
        return (
            <div className="pt-2 border-t border-slate-200/80 grid sm:grid-cols-3 gap-2">
                <div>
                    <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-0.5">
                        {t("ui.components.projects.manage.field_config_panel.rows", "Rows")}</label>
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
                        {t("ui.components.projects.manage.field_config_panel.max_characters", "Max Characters")}</label>
                    <input
                        type="number"
                        min={50}
                        placeholder={t("ui.components.projects.manage.field_config_panel.unlimited", "Unlimited")}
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
                        {t("ui.components.projects.manage.field_config_panel.helper_text", "Helper Text")}</label>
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
