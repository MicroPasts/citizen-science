import React, { useState } from 'react';
import AppLayout from '../Layouts/AppLayout';

type DocTab = 'api' | 'templates' | 'mapping' | 'themes' | 'queues';

const CodeBlock = ({ code }: { code: string }) => (
    <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
        <code>{code}</code>
    </pre>
);

export default function Docs() {
    const [tab, setTab] = useState<DocTab>('api');

    return (
        <AppLayout>
            <div className="max-w-5xl mx-auto space-y-8">
                <div className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Developer &amp; Curator Documentation
                    </p>
                    <h1 className="text-3xl font-bold tracking-tight">
                        API, Presenter Templates &amp; Theme Framework
                    </h1>
                    <p className="text-sm text-slate-600 max-w-3xl">
                        Reference guide for integrating external museum pipelines, adapting React presenter schemas, writing custom HTML/JS presenters, and building institutional themes.
                    </p>
                    <p className="text-sm text-slate-600">
                        For setup and deployment instructions, see the <a className="underline" href="/install-guide/">installation guide</a>.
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
                            <h2 className="text-xl font-bold">Core Crowdsourcing &amp; Data Out Endpoints</h2>
                            <p className="text-sm text-slate-600">
                                All endpoints are rooted at <code className="px-1.5 py-0.5 rounded bg-slate-100">/api/v1</code>. Authenticate with a Sanctum bearer token or a configured stateful browser session.
                            </p>
                            <p className="text-sm text-slate-600">
                                Explore the <a className="underline" href="/api-docs/">interactive Swagger reference</a>, download the <a className="underline" href="/api-docs/openapi.json">OpenAPI specification</a>, or import the <a className="underline" href="/api-docs/postman.json">Postman collection</a>. Authenticated users share a default limit of 120 requests per minute across their tokens and sessions; guests are limited to 60 per IP. Administrators can change individual user limits, and stricter endpoint limits also apply. If you receive HTTP 429, wait for the Retry-After interval before retrying.
                            </p>
                            <p className="text-sm text-slate-600">
                                Create and revoke personal API tokens under Security &amp; Multi-Factor Authentication. Tokens are shown once and expire after 90 days. Administrators can review aggregate API usage and export CSV from the API Requests card on the Pulse dashboard.
                            </p>
                            <p className="text-sm text-slate-600">
                                Swagger requests use a separate public demo sandbox when configured; its data resets daily. Never enter real credentials or sensitive data there. The downloaded OpenAPI and Postman files, and direct API requests, can target live data.
                            </p>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">Method</th>
                                            <th className="py-2 pr-4">Endpoint</th>
                                            <th className="py-2">Description</th>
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
                                Task search requires project opt-in and follows project access and anonymous-contributor rules. The query must be 2–100 characters; results contain up to 12 items per page and exclude tasks already answered by the contributor. Selecting a result rechecks availability. Search reads the database directly, not the Meilisearch project index.
                            </p>
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-lg font-bold">Example: Fetch W3C Annotations &amp; Submit a TaskRun</h2>
                            <p className="text-sm text-slate-600">The POST changes data on the target server. Use a disposable test project and the appropriate authentication where required.</p>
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
                            <h2 className="text-xl font-bold">Schema-Driven React Templates</h2>
                            <p className="text-sm text-slate-600">
                                Every form-based React template (Bronze Age Index, Middle East Postcards, Horsfield Archive, Text Transcription) is driven by a JSON array in <code className="px-1.5 py-0.5 rounded bg-slate-100">project.presenter_config.schema</code>. Project managers can edit fields visually or switch to <strong>Edit Raw JSON</strong> in Presenter Studio.
                            </p>
                            <p className="text-sm text-slate-600">
                                In <strong>Manage → Presenter Studio</strong>, choose <strong>Start a new adaptive template</strong>, add fields by type, and save the fields and question with a name and existing badge category. Select the saved template and choose <strong>Save Presenter</strong> to apply it. Its creator can reuse it in other projects they manage and receive it from an authenticated <code>/api/v1/templates</code> request; guest and other-user requests do not receive it. Project-specific edits do not change the saved template, and badge categories are recorded at submission time.
                            </p>
                            <p className="text-sm text-slate-600">
                                Importers accept a maximum record count. Museum imports additionally support a custom public JSON endpoint with <code>{'{query}'}</code>, <code>{'{page}'}</code>, and <code>{'{limit}'}</code> placeholders, dot-path item and total locations, and a JSON field map that controls which source values enter <code>task.info</code>. Custom endpoints are use-at-your-own-risk and remain subject to public-address SSRF protection.
                            </p>
                            <p className="text-sm text-slate-600">
                                Linked Art, CSV, and JSON imports also support task-info field maps and an explicit image URL dot path. IIIF imports retain manifest and canvas metadata so presenters can use catalogue fields beyond the image URL.
                            </p>
                            <p className="text-sm text-slate-600">
                                Every production frontend build runs the project-wide <code>npm run typecheck</code> gate before Vite. Run it independently while developing to validate the full React/TypeScript tree.
                            </p>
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
                            <h2 className="text-xl font-bold">Map Georeferencing</h2>
                            <p className="text-sm text-slate-600">
                                Supply an <code>iiif_service</code>, <code>iiif_info_json</code>, or ordinary <code>image_url</code>. A IIIF <code>manifest_url</code> can also be used with a <code>canvas_id</code> or 1-based <code>canvas_index</code>. IIIF services must allow cross-origin browser requests.
                                Volunteers match at least three non-collinear image pixels to WGS84 longitude/latitude points. IIIF images can be previewed as an Allmaps overlay and downloaded as a IIIF Georeference Annotation; ordinary images support point capture without an overlay.
                            </p>
                            <p className="text-sm text-slate-600">
                                Submissions store <code>control_points</code> and, for IIIF, <code>georeferenced_map</code>. Generate an annotation from that map with <code>@allmaps/annotation</code>. The work remains in this application rather than being published to Allmaps. The reference map uses OpenStreetMap tiles.
                            </p>
                        </section>

                        <section className="p-6 sm:p-8 rounded-2xl bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">Custom HTML / JS Presenters (Sandboxed)</h2>
                            <p className="text-sm text-slate-600">
                                Switch Presenter Studio to <strong>Custom HTML / JS</strong> to author raw HTML/CSS/JS. Your code runs in a sandboxed iframe with three injected globals:
                            </p>
                            <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1">
                                <li><code>window.CITSCI_TASK</code> (alias: <code>window.PYBOSSA_TASK</code>) — the current task object (including <code>.id</code> and <code>.info</code>).</li>
                                <li><code>window.citsciSave(answerObj)</code> (alias: <code>window.pybossaSave</code>) — submits the answer and loads the next task.</li>
                                <li><code>window.citsciSkip()</code> (alias: <code>window.pybossaSkip</code>) — skips to the next available task.</li>
                            </ul>
                            <p className="text-sm text-slate-600">
                                The presenter can read task data and make browser network requests. Only trusted project managers should author custom scripts. Server-side enrichment and URL importers reject private and reserved destinations; use a trusted public HTTPS service.
                            </p>
                        </section>
                    </div>
                )}

                {/* TAB 3: TASK DATA MAPPING */}
                {tab === 'mapping' && (
                    <div className="space-y-6">
                        <section className="p-6 sm:p-8 bg-[var(--theme-surface)] border border-[var(--theme-border)] shadow-sm space-y-4">
                            <h2 className="text-xl font-bold">Canonical <code>task.info</code> Contract</h2>
                            <p className="text-sm text-slate-600">
                                Every ingestion engine writes a JSON object into PostgreSQL <code>tasks.info</code> (<code>jsonb</code>). Presenters read these standard keys automatically:
                            </p>
                            <p className="text-sm text-slate-600">
                                Project managers can enable <strong>Allow contributors to search incomplete tasks</strong> in Project Settings. Contributors can then search <code>title</code>, <code>description</code>, <code>place</code>, and <code>text</code> on the contribution page. Enable this only when those fields are suitable to share. Opening another result discards unsaved answers after confirmation.
                            </p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">Key in <code>task.info</code></th>
                                            <th className="py-2 pr-4">Consumed By</th>
                                            <th className="py-2">Presenter Element / Behavior</th>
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
                            <h2 className="text-xl font-bold">Importer Engine → <code>task.info</code> Matrix</h2>
                            <p className="text-sm text-slate-600">Museum searches show pages of results for review. Approve selected records to queue them and advance, or import all matches in the background. Unchecked records remain excluded, and the configured maximum of up to 500 records applies across the search. Provider totals include records that may not be importable.</p>
                            <p className="text-sm text-slate-600">For NHLE, choose a layer or all layers. Draw a bounding box or enter coordinates to preview up to 2,000 features directly from Historic England; the queued import pages through all matches without that preview cap. Polygon dots show centroids and may lie outside the selected area.</p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">Ingestion Engine</th>
                                            <th className="py-2 pr-4">Populated Keys</th>
                                            <th className="py-2">Recommended Presenters</th>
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
                            <h2 className="text-lg font-bold">Starter CSV &amp; JSON Task Templates</h2>
                            <p className="text-sm text-slate-600">CSV template (2D Image / Index Card / Postcard / Horsfield):</p>
                            <CodeBlock
                                code={`title,question,image_url,source_uri,license
"Bronze Palstave Card 01","Transcribe this index card","https://example.org/cards/001.jpg","https://example.org/items/001","CC-BY-4.0"
"Bronze Palstave Card 02","Transcribe this index card","https://example.org/cards/002.jpg","https://example.org/items/002","CC-BY-4.0"`}
                            />
                            <p className="text-sm text-slate-600 pt-2">JSON template (3D GLB / Gaussian Splat Viewer):</p>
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
                        <h2 className="text-xl font-bold">Pluggable Whole-System Theme Framework</h2>
                        <p className="text-sm text-slate-600">
                            Themes control the overall layout, branding, institutional partner strip, and footer for the entire instance. Drop a new folder in <code className="px-1.5 py-0.5 rounded bg-slate-100">themes/&lt;slug&gt;/</code> with <code className="px-1.5 py-0.5 rounded bg-slate-100">theme.json</code> and <code className="px-1.5 py-0.5 rounded bg-slate-100">theme.css</code>, optionally add a custom React shell at <code className="px-1.5 py-0.5 rounded bg-slate-100">resources/js/Themes/&lt;slug&gt;/Layout.tsx</code>, and set <code className="px-1.5 py-0.5 rounded bg-slate-100">CITSCI_THEME=&lt;slug&gt;</code> in <code>.env</code>.
                        </p>
                        <div className="mt-4 p-4 bg-[#eef4f6] border border-slate-200 border-l-4 border-l-[#2c1f6d] space-y-1">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#2c1f6d]">
                                Inspired by PyBossa
                            </h3>
                            <p className="text-xs text-slate-700 leading-relaxed">
                                <strong>MicroPasts CitSci</strong> is a ground-up modern platform built with Laravel, PostgreSQL/PostGIS, Inertia, React, IIIF, and 3D/Splat viewers. Its core crowdsourcing workflow envelope (<code>Project → Task → TaskRun → Result</code>) and legacy project import adapter are gratefully inspired by{' '}
                                <a
                                    href="https://pybossa.com"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-[#2c1f6d] underline"
                                >
                                    PyBossa
                                </a>{' '}
                                by Scifabric.
                            </p>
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
                            <h2 className="text-xl font-bold">Running Horizon Queues &amp; Scheduler</h2>
                            <p className="text-sm text-slate-600">
                                Background jobs run across three isolated Laravel Horizon supervisors (<code className="px-1.5 py-0.5 rounded bg-slate-100">critical</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">default</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">low</code>) on a dedicated non-evicting AOF Redis connection (<code className="px-1.5 py-0.5 rounded bg-slate-100">queue</code>), with Redis <code className="px-1.5 py-0.5 rounded bg-slate-100">retry_after = 660s</code> exceeding the longest <code className="px-1.5 py-0.5 rounded bg-slate-100">low</code> queue timeout (<code className="px-1.5 py-0.5 rounded bg-slate-100">600s</code>).
                            </p>
                            <p className="text-sm text-slate-600">
                                Admin navigation links to Horizon when the Horizon gate permits access. Pulse is available separately at <code>/pulse</code> using an application-owned Blade layout. After changing PHP jobs in the bind-mounted Docker stack, use <code>docker compose exec horizon php artisan horizon:terminate</code> to let active jobs finish and reload workers.
                            </p>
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
                            <h2 className="text-xl font-bold">Scheduled Recurring Jobs (routes/console.php)</h2>
                            <p className="text-sm text-slate-600">
                                Every scheduled command chains <code className="px-1.5 py-0.5 rounded bg-slate-100">withoutOverlapping()</code> (locked on the cache Redis DB) and <code className="px-1.5 py-0.5 rounded bg-slate-100">onOneServer()</code>.
                            </p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500">
                                            <th className="py-2 pr-4">Command</th>
                                            <th className="py-2 pr-4">Schedule</th>
                                            <th className="py-2 pr-4">Queue</th>
                                            <th className="py-2">Purpose</th>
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
                            <h2 className="text-xl font-bold">Internationalisation (UI &amp; Projects)</h2>
                            <p className="text-sm text-slate-600">
                                Supported locales (<code className="px-1.5 py-0.5 rounded bg-slate-100">en</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">es</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">fr</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">de</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">it</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">el</code>, <code className="px-1.5 py-0.5 rounded bg-slate-100">ar</code> with RTL) are configured in <code className="px-1.5 py-0.5 rounded bg-slate-100">config/citsci.php</code>. Switch interface language via <code className="px-1.5 py-0.5 rounded bg-slate-100">POST /locale</code> and update per-project translations via <code className="px-1.5 py-0.5 rounded bg-slate-100">PUT /projects/&#123;slug&#125;/translations</code>.
                            </p>
                        </section>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
