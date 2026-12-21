import React, { useState } from 'react';
import AppLayout from '../Layouts/AppLayout';
import { useTranslation } from '../hooks/useTranslation';

type DocTab = 'api' | 'templates' | 'mapping' | 'themes' | 'queues';

const CodeBlock = ({ code }: { code: string }) => (
    <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
        <code>{code}</code>
    </pre>
);

export default function Docs() {
    const { t } = useTranslation();
    const [tab, setTab] = useState<DocTab>('api');

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-8">
                <div className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {t("ui.pages.docs.developer_and_curator_documentation", "Developer & Curator Documentation")}</p>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {t("ui.pages.docs.api_presenter_templates_and_theme_framewor", "API, Presenter Templates & Theme Framework")}</h1>
                    <p className="text-sm text-slate-600 max-w-3xl">
                        {t("ui.pages.docs.reference_guide_for_integrating_external_m", "Reference guide for integrating external museum pipelines, adapting React presenter schemas, writing custom HTML/JS presenters, and building institutional themes.")}</p>
                    <p className="text-sm text-slate-600">
                        {t("ui.pages.docs.for_setup_and_deployment_instructions_see_", "For setup and deployment instructions, see the")}<a className="underline" href="/install-guide/">{t("ui.pages.docs.installation_guide", "installation guide")}</a>.
                    </p>
                </div>

                {/* Section Tabs */}
                <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
                    {(
                        [
                            ['api', 'REST & Data Out API'],
                            ['templates', 'Presenter Templates & SDK'],
                            ['mapping', 'Task Data Mapping'],
                            ['themes', 'Theme Framework'],
                            ['queues', 'Queues, Scheduler & i18n'],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`flex-1 min-w-[160px] px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition ${
                                tab === key
                                    ? 'bg-white text-slate-900 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* TAB 1: API */}
                {tab === 'api' && (
                    <div className="space-y-6">
                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.core_crowdsourcing_and_data_out_endpoints", "Core Crowdsourcing & Data Out Endpoints")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.all_endpoints_are_rooted_at", "All endpoints are rooted at")}<code className="px-1.5 py-0.5 rounded bg-slate-100">/api/v1</code>{t("ui.pages.docs.authenticate_with_a_sanctum_bearer_token_o", ". Authenticate with a Sanctum bearer token or a configured stateful browser session.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.explore_the", "Explore the")}<a className="underline" href="/api-docs/">{t("ui.pages.docs.interactive_swagger_reference", "interactive Swagger reference")}</a>{t("ui.pages.docs.download_the", ", download the")}<a className="underline" href="/api-docs/openapi.json">{t("ui.pages.docs.openapi_specification", "OpenAPI specification")}</a>{t("ui.pages.docs.or_import_the", ", or import the")}<a className="underline" href="/api-docs/postman.json">{t("ui.pages.docs.postman_collection", "Postman collection")}</a>{t("ui.pages.docs.authenticated_users_share_a_default_limit_", ". Authenticated users share a default limit of 120 requests per minute across their tokens and sessions; guests are limited to 60 per IP. Administrators can change individual user limits, and stricter endpoint limits also apply. If you receive HTTP 429, wait for the Retry-After interval before retrying.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.create_and_revoke_personal_api_tokens_unde", "Create and revoke personal API tokens under Security & Multi-Factor Authentication. Tokens are shown once and expire after 90 days. Administrators can review aggregate API usage and export CSV from the API Requests card on the Pulse dashboard.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.swagger_requests_use_a_separate_public_dem", "Swagger requests use a separate public demo sandbox when configured; its data resets daily. Never enter real credentials or sensitive data there. The downloaded OpenAPI and Postman files, and direct API requests, can target live data.")}</p>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">{t("ui.pages.docs.method", "Method")}</th>
                                            <th className="py-2 pr-4">{t("ui.pages.docs.endpoint", "Endpoint")}</th>
                                            <th className="py-2">{t("badge.admin.description", "Description")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {[
                                            ['GET', '/api/v1/templates', 'List enabled templates; authenticated creators also receive their reusable templates'],
                                            ['GET', '/api/v1/projects', 'List published projects'],
                                            ['GET', '/api/v1/projects/{slug}/newtask', 'Claim and fetch the next available task (atomic Redis lease)'],
                                            ['GET', '/api/v1/projects/{slug}/task-search?q=...&page=1', 'Search eligible incomplete tasks in an opted-in project'],
                                            ['POST', '/api/v1/projects/{slug}/task-search/{taskId}', 'Claim a selected task; returns 409 if unavailable'],
                                            ['GET', '/api/v1/projects/{slug}/userprogress', 'Return { done, total } progress for current contributor'],
                                            ['POST', '/api/v1/projects/{slug}/import/csv', 'Stage and queue a CSV import on the shared IMPORTS_DISK'],
                                            ['POST', '/api/v1/projects/{slug}/import/json', 'Stage and queue a JSON import on the shared IMPORTS_DISK'],
                                            ['POST', '/api/v1/taskruns', 'Submit a TaskRun answer (/taskrun is also accepted)'],
                                            ['GET', '/api/v1/projects/{slug}/tasks.json', 'Cursor-paginated task records'],
                                            ['GET', '/api/v1/projects/{slug}/task_runs.json', 'Cursor-paginated task runs (user_ip stripped)'],
                                            ['GET', '/api/v1/projects/{slug}/annotations.jsonld', 'W3C Web AnnotationCollection JSON-LD (?consensus=1 optional)'],
                                            ['GET', '/api/v1/projects/{slug}/consensus-geojson', 'GeoJSON FeatureCollection of PostGIS ST_ClusterDBSCAN centroids'],
                                            ['GET', '/api/v1/projects/{slug}/citation.json', 'DataCite-compatible citation & contributor attribution metadata'],
                                            ['GET / POST', '/api/v1/tasks/{task}/comments', 'Contextual Talk discussion threads per task/canvas'],
                                        ].map(([method, path, desc]) => (
                                            <tr key={path}>
                                                <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--theme-accent)]">
                                                    {method}
                                                </td>
                                                <td className="py-2.5 pr-4 font-mono text-xs">{path}</td>
                                                <td className="py-2.5 text-slate-600">{desc}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.task_search_requires_project_opt_in_and_fo", "Task search requires project opt-in and follows project access and anonymous-contributor rules. The query must be 2–100 characters; results contain up to 12 items per page and exclude tasks already answered by the contributor. Selecting a result rechecks availability. Search reads the database directly, not the Meilisearch project index.")}</p>
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-lg font-bold">{t("ui.pages.docs.example_fetch_w3c_annotations_and_submit_a", "Example: Fetch W3C Annotations & Submit a TaskRun")}</h2>
                            <p className="text-sm text-slate-600">{t("ui.pages.docs.the_post_changes_data_on_the_target_server", "The POST changes data on the target server. Use a disposable test project and the appropriate authentication where required.")}</p>
                            <CodeBlock
                                code={`# Fetch W3C Web AnnotationCollection JSON-LD
curl -s http://localhost:8080/api/v1/projects/test-micropasts/annotations.jsonld | jq .

# Submit a TaskRun with a PostGIS geopoint
curl -X POST http://localhost:8080/api/v1/taskruns \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -d '{
    "project_id": 1,
    "task_id": 1,
    "info": {
      "imageLabel": "Petra Treasury",
      "location": { "lat": "30.3285", "lon": "35.4444" }
    }
  }'`}
                            />
                        </section>
                    </div>
                )}

                {/* TAB 2: TEMPLATES */}
                {tab === 'templates' && (
                    <div className="space-y-6">
                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.schema_driven_react_templates", "Schema-Driven React Templates")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.every_form_based_react_template_bronze_age", "Every form-based React template (Bronze Age Index, Middle East Postcards, Horsfield Archive, Text Transcription) is driven by a JSON array in")}<code className="px-1.5 py-0.5 rounded bg-slate-100">project.presenter_config.schema</code>{t("ui.pages.docs.project_managers_can_edit_fields_visually_", ". Project managers can edit fields visually or switch to")}<strong>{t("ui.pages.docs.edit_raw_json", "Edit Raw JSON")}</strong> {t("ui.pages.docs.in_presenter_studio", "in Presenter Studio.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.in", "In")}<strong>{t("ui.pages.docs.manage_presenter_studio", "Manage → Presenter Studio")}</strong>{t("ui.pages.docs.choose", ", choose")}<strong>{t("ui.pages.docs.start_a_new_adaptive_template", "Start a new adaptive template")}</strong>{t("ui.pages.docs.add_fields_by_type_and_save_the_fields_and", ", add fields by type, and save the fields and question with a name and existing badge category. Select the saved template and choose")}<strong>{t("ui.pages.docs.save_presenter", "Save Presenter")}</strong> {t("ui.pages.docs.to_apply_it_its_creator_can_reuse_it_in_ot", "to apply it. Its creator can reuse it in other projects they manage and receive it from an authenticated")}<code>/api/v1/templates</code> {t("ui.pages.docs.request_guest_and_other_user_requests_do_n", "request; guest and other-user requests do not receive it. Project-specific edits do not change the saved template, and badge categories are recorded at submission time.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.importers_accept_a_maximum_record_count_mu", "Importers accept a maximum record count. Museum imports additionally support a custom public JSON endpoint with")}<code>{'{query}'}</code>, <code>{'{page}'}</code>{t("ui.pages.docs.and", ", and")}<code>{'{limit}'}</code> {t("ui.pages.docs.placeholders_dot_path_item_and_total_locat", "placeholders, dot-path item and total locations, and a JSON field map that controls which source values enter")}<code>task.info</code>{t("ui.pages.docs.custom_endpoints_are_use_at_your_own_risk_", ". Custom endpoints are use-at-your-own-risk and remain subject to public-address SSRF protection.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.linked_art_csv_and_json_imports_also_suppo", "Linked Art, CSV, and JSON imports also support task-info field maps and an explicit image URL dot path. IIIF imports retain manifest and canvas metadata so presenters can use catalogue fields beyond the image URL.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.every_production_frontend_build_runs_the_p", "Every production frontend build runs the project-wide")}<code>{t("ui.pages.docs.npm_run_typecheck", "npm run typecheck")}</code> {t("ui.pages.docs.gate_before_vite_run_it_independently_whil", "gate before Vite. Run it independently while developing to validate the full React/TypeScript tree.")}</p>
                            <CodeBlock
                                code={`[
  { "key": "imageLabel", "label": "Subject", "type": "text", "width": "full" },
  {
    "key": "activities",
    "label": "Activities",
    "type": "multiselect",
    "options": ["excavation", "landscape", "architecture"],
    "width": "full"
  },
  {
    "key": "location",
    "label": "Geo-Tagging Map",
    "type": "geopoint",
    "width": "full",
    "mapConfig": {
      "center": [51.5074, -0.1278],
      "zoom": 6,
      "tileUrl": "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      "enableSearch": true
    }
  }
]`}
                            />
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.map_georeferencing", "Map Georeferencing")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.supply_an", "Supply an")}<code>{t("ui.pages.docs.iiif_service", "iiif_service")}</code>, <code>{t("ui.pages.docs.iiif_info_json", "iiif_info_json")}</code>{t("ui.pages.docs.or_ordinary", ", or ordinary")}<code>{t("ui.pages.docs.image_url", "image_url")}</code>{t("ui.pages.docs.a_iiif", ". A IIIF")}<code>{t("ui.pages.docs.manifest_url", "manifest_url")}</code> {t("ui.pages.docs.can_also_be_used_with_a", "can also be used with a")}<code>{t("ui.pages.docs.canvas_id", "canvas_id")}</code> {t("ui.pages.docs.or_1_based", "or 1-based")}<code>{t("ui.pages.docs.canvas_index", "canvas_index")}</code>{t("ui.pages.docs.iiif_services_must_allow_cross_origin_brow", ". IIIF services must allow cross-origin browser requests. Volunteers match at least three non-collinear image pixels to WGS84 longitude/latitude points. IIIF images can be previewed as an Allmaps overlay and downloaded as a IIIF Georeference Annotation; ordinary images support point capture without an overlay.")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.submissions_store", "Submissions store")}<code>{t("ui.pages.docs.control_points", "control_points")}</code> {t("ui.pages.docs.and_for_iiif", "and, for IIIF,")}<code>{t("ui.pages.docs.georeferenced_map", "georeferenced_map")}</code>{t("ui.pages.docs.generate_an_annotation_from_that_map_with", ". Generate an annotation from that map with")}<code>{t("ui.pages.docs.allmaps_annotation", "@allmaps/annotation")}</code>{t("ui.pages.docs.the_work_remains_in_this_application_rathe", ". The work remains in this application rather than being published to Allmaps. The reference map uses OpenStreetMap tiles.")}</p>
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.custom_html_js_presenters_sandboxed", "Custom HTML / JS Presenters (Sandboxed)")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.switch_presenter_studio_to", "Switch Presenter Studio to")}<strong>{t("ui.pages.docs.custom_html_js", "Custom HTML / JS")}</strong> {t("ui.pages.docs.to_author_raw_html_css_js_your_code_runs_i", "to author raw HTML/CSS/JS. Your code runs in a sandboxed iframe with three injected globals:")}</p>
                            <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1">
                                <li><code>window.CITSCI_TASK</code> {t("ui.pages.docs.alias", "(alias:")}<code>window.PYBOSSA_TASK</code>{t("ui.pages.docs.the_current_task_object_including", ") — the current task object (including")}<code>{t("ui.pages.docs.id", ".id")}</code> {t("ui.pages.docs.and_2", "and")}<code>{t("ui.pages.docs.info", ".info")}</code>).</li>
                                <li><code>window.citsciSave(answerObj)</code> {t("ui.pages.docs.alias", "(alias:")}<code>window.pybossaSave</code>{t("ui.pages.docs.submits_the_answer_and_loads_the_next_task", ") — submits the answer and loads the next task.")}</li>
                                <li><code>window.citsciSkip()</code> {t("ui.pages.docs.alias", "(alias:")}<code>window.pybossaSkip</code>{t("ui.pages.docs.skips_to_the_next_available_task", ") — skips to the next available task.")}</li>
                            </ul>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.the_presenter_can_read_task_data_and_make_", "The presenter can read task data and make browser network requests. Only trusted project managers should author custom scripts. Server-side enrichment and URL importers reject private and reserved destinations; use a trusted public HTTPS service.")}</p>
                        </section>
                    </div>
                )}

                {/* TAB 3: TASK DATA MAPPING */}
                {tab === 'mapping' && (
                    <div className="space-y-6">
                        <section className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.canonical", "Canonical")}<code>task.info</code> {t("ui.pages.docs.contract", "Contract")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.every_ingestion_engine_writes_a_json_objec", "Every ingestion engine writes a JSON object into PostgreSQL")}<code>tasks.info</code> (<code>{t("ui.pages.docs.jsonb", "jsonb")}</code>{t("ui.pages.docs.presenters_read_these_standard_keys_automa", "). Presenters read these standard keys automatically:")}</p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.project_managers_can_enable", "Project managers can enable")}<strong>{t("ui.pages.docs.allow_contributors_to_search_incomplete_ta", "Allow contributors to search incomplete tasks")}</strong> {t("ui.pages.docs.in_project_settings_contributors_can_then_", "in Project Settings. Contributors can then search")}<code>{t("ui.pages.docs.title", "title")}</code>, <code>{t("ui.pages.admin.badges.description", "description")}</code>, <code>{t("ui.pages.docs.place", "place")}</code>{t("ui.pages.docs.and", ", and")}<code>{t("ui.pages.docs.text", "text")}</code> {t("ui.pages.docs.on_the_contribution_page_enable_this_only_", "on the contribution page. Enable this only when those fields are suitable to share. Opening another result discards unsaved answers after confirmation.")}</p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">{t("ui.pages.docs.key_in", "Key in")}<code>task.info</code></th>
                                            <th className="py-2 pr-4">{t("ui.pages.docs.consumed_by", "Consumed By")}</th>
                                            <th className="py-2">{t("ui.pages.docs.presenter_element_behavior", "Presenter Element / Behavior")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {[
                                            ['image_url (or legacy url_b / url_m)', 'All 2D & MicroPasts Templates', 'Main rotatable image viewer / canvas backdrop'],
                                            ['iiif_service & iiif_info_json', '2D IIIF Annotator', 'Deep-zoom IIIF image service + info.json link'],
                                            ['canvas_id / source_uri', 'All Presenters & W3C Exports', 'W3C Web Annotation target.source URI & deduplication key'],
                                            ['model_url / splat_url', '3D / Gaussian Splat Viewer', 'GLB/GLTF mesh or .ply/.spz/.splat/.ksplat/.sog/.rad splat asset'],
                                            ['text', 'Adaptive Form / Transcription', 'Source text blockquote displayed above/beside the form'],
                                            ['question', 'All Presenters', 'Overrides the project default prompt for that specific task'],
                                            ['choices (array)', 'Image Classification', 'Overrides the project default choice buttons for that task'],
                                            ['title / label', 'All Presenters', 'Displayed in task header and W3C/citation metadata'],
                                            ['license', 'Task Envelope & Exports', 'Per-item rights flag (CC0-1.0, CC-BY-4.0, etc.)'],
                                        ].map(([k, usedBy, desc]) => (
                                            <tr key={k}>
                                                <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--theme-accent)]">{k}</td>
                                                <td className="py-2.5 pr-4 font-medium">{usedBy}</td>
                                                <td className="py-2.5 text-slate-600">{desc}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.importer_engine", "Importer Engine →")}<code>task.info</code> {t("ui.pages.docs.matrix", "Matrix")}</h2>
                            <p className="text-sm text-slate-600">{t("ui.pages.docs.museum_searches_show_pages_of_results_for_", "Museum searches show pages of results for review. Approve selected records to queue them and advance, or import all matches in the background. Unchecked records remain excluded, and the configured maximum of up to 500 records applies across the search. Provider totals include records that may not be importable.")}</p>
                            <p className="text-sm text-slate-600">{t("ui.pages.docs.for_nhle_choose_a_layer_or_all_layers_draw", "For NHLE, choose a layer or all layers. Draw a bounding box or enter coordinates to preview up to 2,000 features directly from Historic England; the queued import pages through all matches without that preview cap. Polygon dots show centroids and may lie outside the selected area.")}</p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">{t("ui.pages.docs.ingestion_engine", "Ingestion Engine")}</th>
                                            <th className="py-2 pr-4">{t("ui.pages.docs.populated_keys", "Populated Keys")}</th>
                                            <th className="py-2">{t("ui.pages.docs.recommended_presenters", "Recommended Presenters")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {[
                                            ['Museum APIs (V&A, AIC, Cleveland, The Met, Science Museum Group, Rijksmuseum, Smithsonian, Europeana)', 'title, source_uri, license, image_url, iiif_service, iiif_info_json, date, place', '2D IIIF Annotator, Image Classification, Horsfield'],
                                            ['Historic England NHLE', 'title, text, list_entry, category, grade, ngr, source_uri, license, attribution', 'Adaptive Form'],
                                            ['IIIF Manifest (v2/v3) & Change Discovery', 'manifest_url, canvas_id, label, image_url, iiif_service, iiif_info_json', '2D IIIF Annotator, Bronze Age Index, Postcards'],
                                            ['Linked Art (JSON-LD URL or Batch Files)', 'linked_art_id, type, title, image_url, classifications', 'Image Classification, Horsfield, Adaptive Form'],
                                            ['CSV / Google Sheets', 'Every column header becomes a key (use image_url, question, text, model_url)', 'Any Presenter'],
                                            ['Google Docs', 'paragraph_index, text, source_doc_id', 'Text / Image Transcription, Adaptive Form'],
                                            ['Image URL List', 'image_url, question, index', 'Image Classification, 2D IIIF Annotator, Postcards'],
                                            ['Generic REST API', 'Each JSON object at items_path is stored directly as task.info', 'Any Presenter / Custom HTML'],
                                        ].map(([engine, keys, rec]) => (
                                            <tr key={engine}>
                                                <td className="py-2.5 pr-4 font-semibold">{engine}</td>
                                                <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">{keys}</td>
                                                <td className="py-2.5 text-slate-600">{rec}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-lg font-bold">{t("ui.pages.docs.starter_csv_and_json_task_templates", "Starter CSV & JSON Task Templates")}</h2>
                            <p className="text-sm text-slate-600">{t("ui.pages.docs.csv_template_2d_image_index_card_postcard_", "CSV template (2D Image / Index Card / Postcard / Horsfield):")}</p>
                            <CodeBlock
                                code={`title,question,image_url,source_uri,license
"Bronze Palstave Card 01","Transcribe this index card","https://example.org/cards/001.jpg","https://example.org/items/001","CC-BY-4.0"
"Bronze Palstave Card 02","Transcribe this index card","https://example.org/cards/002.jpg","https://example.org/items/002","CC-BY-4.0"`}
                            />
                            <p className="text-sm text-slate-600 pt-2">{t("ui.pages.docs.json_template_3d_glb_gaussian_splat_viewer", "JSON template (3D GLB / Gaussian Splat Viewer):")}</p>
                            <CodeBlock
                                code={`[
  {
    "title": "Roman Samian Ware Bowl",
    "question": "Inspect 3D reconstruction quality and record paradata",
    "model_url": "https://example.org/models/samian-bowl.glb",
    "source_uri": "https://example.org/items/samian-01",
    "license": "CC0-1.0"
  },
  {
    "title": "Excavation Trench 4 Splat",
    "question": "Verify scale bar and annotate stratigraphic features",
    "splat_url": "https://example.org/splats/trench4.spz",
    "license": "CC-BY-4.0"
  }
]`}
                            />
                        </section>
                    </div>
                )}

                {/* TAB 4: THEMES */}
                {tab === 'themes' && (
                    <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                        <h2 className="text-xl font-bold">{t("ui.pages.docs.pluggable_whole_system_theme_framework", "Pluggable Whole-System Theme Framework")}</h2>
                        <p className="text-sm text-slate-600">
                            {t("ui.pages.docs.themes_control_the_overall_layout_branding", "Themes control the overall layout, branding, institutional partner strip, and footer for the entire instance. Drop a new folder in")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.themes_lt_slug_gt", "themes/<slug>/")}</code> {t("ui.pages.auth.social_login_buttons.with", "with")}<code className="px-1.5 py-0.5 rounded bg-slate-100">theme.json</code> {t("ui.pages.docs.and_2", "and")}<code className="px-1.5 py-0.5 rounded bg-slate-100">theme.css</code>{t("ui.pages.docs.optionally_add_a_custom_react_shell_at", ", optionally add a custom React shell at")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.resources_js_themes_lt_slug_gt_layout_tsx", "resources/js/Themes/<slug>/Layout.tsx")}</code>{t("ui.pages.docs.and_set", ", and set")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.citsci_theme_lt_slug_gt", "CITSCI_THEME=<slug>")}</code> {t("ui.pages.docs.in_2", "in")}<code>{t("ui.pages.docs.env", ".env")}</code>.
                        </p>
                        <div className="mt-4 p-4 bg-[#eef4f6] border border-slate-200 border-l-4 border-l-[#2c1f6d] space-y-1">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#2c1f6d]">
                                {t("ui.pages.docs.inspired_by_pybossa", "Inspired by PyBossa")}</h3>
                            <p className="text-xs text-slate-700 leading-relaxed">
                                <strong>{t("ui.pages.docs.micropasts_citsci", "MicroPasts CitSci")}</strong> {t("ui.pages.docs.is_a_ground_up_modern_platform_built_with_", "is a ground-up modern platform built with Laravel, PostgreSQL/PostGIS, Inertia, React, IIIF, and 3D/Splat viewers. Its core crowdsourcing workflow envelope (")}<code>{t("ui.pages.docs.project_task_taskrun_result", "Project → Task → TaskRun → Result")}</code>{t("ui.pages.docs.and_legacy_project_import_adapter_are_grat", ") and legacy project import adapter are gratefully inspired by")}{' '}
                                <a
                                    href="https://pybossa.com"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-[#2c1f6d] underline"
                                >
                                    {t("ui.pages.docs.pybossa", "PyBossa")}</a>{' '}
                                {t("ui.pages.docs.by_scifabric", "by Scifabric.")}</p>
                        </div>
                        <CodeBlock
                            code={`{
  "name": "My Institution",
  "slug": "my-institution",
  "brand_name": "Museum Crowdsourcing",
  "tokens": {
    "bg": "#ffffff",
    "fg": "#0f172a",
    "accent": "#2c1f6d",
    "accent-fg": "#ffffff",
    "surface": "#ffffff",
    "border": "#e2e8f0"
  },
  "partners": {
    "heading": "Our Partners",
    "logos": [{ "name": "Museum", "src": "/themes/my-institution/logo.png" }]
  },
  "footer": {
    "bg": "#192036",
    "about_heading": "My Institution",
    "contact_email": "info@example.org"
  }
}`}
                        />
                    </section>
                )}

                {/* TAB 5: QUEUES, SCHEDULER & I18N */}
                {tab === 'queues' && (
                    <div className="space-y-6">
                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.running_horizon_queues_and_scheduler", "Running Horizon Queues & Scheduler")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.background_jobs_run_across_three_isolated_", "Background jobs run across three isolated Laravel Horizon supervisors (")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.critical", "critical")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.default", "default")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.low", "low")}</code>{t("ui.pages.docs.on_a_dedicated_non_evicting_aof_redis_conn", ") on a dedicated non-evicting AOF Redis connection (")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.queue", "queue")}</code>{t("ui.pages.docs.with_redis", "), with Redis")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.retry_after_660s", "retry_after = 660s")}</code> {t("ui.pages.docs.exceeding_the_longest", "exceeding the longest")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.low", "low")}</code> {t("ui.pages.docs.queue_timeout", "queue timeout (")}<code className="px-1.5 py-0.5 rounded bg-slate-100">600s</code>).
                            </p>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.admin_navigation_links_to_horizon_when_the", "Admin navigation links to Horizon when the Horizon gate permits access. Pulse is available separately at")}<code>/pulse</code> {t("ui.pages.docs.using_an_application_owned_blade_layout_af", "using an application-owned Blade layout. After changing PHP jobs in the bind-mounted Docker stack, use")}<code>{t("ui.pages.docs.docker_compose_exec_horizon_php_artisan_ho", "docker compose exec horizon php artisan horizon:terminate")}</code> {t("ui.pages.docs.to_let_active_jobs_finish_and_reload_worke", "to let active jobs finish and reload workers.")}</p>
                            <CodeBlock
                                code={`# Start or restart Horizon workers (after config or Job changes)
docker compose up -d horizon
docker compose restart horizon

# Check worker status & active supervisors (or visit /horizon as admin)
docker compose exec app php artisan horizon:status
docker compose exec app php artisan horizon:supervisors

# Run the Laravel scheduler locally (production uses the scheduler service)
docker compose exec app php artisan schedule:work
docker compose exec app php artisan schedule:list`}
                            />
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.scheduled_recurring_jobs_routes_console_ph", "Scheduled Recurring Jobs (routes/console.php)")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.every_scheduled_command_chains", "Every scheduled command chains")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.withoutoverlapping", "withoutOverlapping()")}</code> {t("ui.pages.docs.locked_on_the_cache_redis_db_and", "(locked on the cache Redis DB) and")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.ononeserver", "onOneServer()")}</code>.
                            </p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">{t("ui.pages.docs.command", "Command")}</th>
                                            <th className="py-2 pr-4">{t("ui.pages.docs.schedule", "Schedule")}</th>
                                            <th className="py-2 pr-4">{t("ui.pages.docs.queue_2", "Queue")}</th>
                                            <th className="py-2">{t("ui.pages.docs.purpose", "Purpose")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {[
                                            ['citsci:reclaim-task-leases', 'Every minute', 'critical', 'Releases stalled tasks whose Redis/DB claim lease expired without submission.'],
                                            ['horizon:snapshot', 'Every 5 min', 'critical', 'Captures Horizon throughput, wait-time, and failed-job trend metrics.'],
                                            ['citsci:build-outbox-snapshots', 'Hourly', 'default', 'Regenerates W3C AnnotationCollection outbox feeds and citable dataset snapshots.'],
                                            ['citsci:harvest-iiif-changes', 'Hourly', 'low', 'Polls IIIF Change Discovery OrderedCollection streams and dispatches incremental ingest jobs.'],
                                            ['citsci:sync-museum-deltas', 'Daily 01:30', 'low', 'Runs rate-limited museum API delta syncs (Smithsonian, V&A, AIC, Rijksmuseum, Cleveland, Europeana).'],
                                            ['citsci:backup-db', 'Daily 02:30', '—', 'Writes gzipped pg_dump backups to BACKUP_DISK.'],
                                            ['citsci:prune-orphaned-artifacts', 'Daily 03:30', 'low', 'Cleans up expired pre-enrichment payloads, temporary mask ZIPs, and abandoned drafts.'],
                                        ].map(([cmd, sched, q, desc]) => (
                                            <tr key={cmd}>
                                                <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--theme-accent)]">{cmd}</td>
                                                <td className="py-2.5 pr-4 whitespace-nowrap">{sched}</td>
                                                <td className="py-2.5 pr-4 font-mono">{q}</td>
                                                <td className="py-2.5 text-slate-600">{desc}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">{t("ui.pages.docs.internationalisation_ui_and_projects", "Internationalisation (UI & Projects)")}</h2>
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.docs.supported_locales", "Supported locales (")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.en", "en")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.es", "es")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.fr", "fr")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.de", "de")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.it", "it")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.el", "el")}</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.ar", "ar")}</code> {t("ui.pages.docs.with_rtl_are_configured_in", "with RTL) are configured in")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.config_citsci_php", "config/citsci.php")}</code>{t("ui.pages.docs.switch_interface_language_via", ". Switch interface language via")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.post_locale", "POST /locale")}</code> {t("ui.pages.docs.and_update_per_project_translations_via", "and update per-project translations via")}<code className="px-1.5 py-0.5 rounded bg-slate-100">{t("ui.pages.docs.put_projects_123_slug_125_translations", "PUT /projects/{slug}/translations")}</code>.
                            </p>
                        </section>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
