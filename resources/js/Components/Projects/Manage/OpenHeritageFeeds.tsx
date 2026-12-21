import React from 'react';
import { useTranslation } from '../../../hooks/useTranslation';

export default function OpenHeritageFeeds({ shortName }: { shortName: string }) {
    const { t } = useTranslation();
    return (
        <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="text-sm font-bold">{t("ui.components.projects.manage.open_heritage_feeds.open_heritage_feeds_and_citable_dataset", "Open-Heritage Feeds & Citable Dataset")}</h3>
            <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
                <a
                    href={`/api/v1/projects/${shortName}/annotations.jsonld`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                >
                    {t("ui.components.projects.manage.open_heritage_feeds.w3c_annotations_json_ld", "W3C Annotations (JSON-LD) ↗")}</a>
                <a
                    href={`/api/v1/projects/${shortName}/consensus-geojson`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                >
                    {t("ui.components.projects.manage.open_heritage_feeds.consensus_geojson", "Consensus GeoJSON ↗")}</a>
                <a
                    href={`/api/v1/projects/${shortName}/citation.json`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition"
                >
                    {t("ui.components.projects.manage.open_heritage_feeds.datacite_citation_metadata", "DataCite / Citation Metadata ↗")}</a>
            </div>
        </div>
    );
}
