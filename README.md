# MicroPasts CitSci

**MicroPasts CitSci** is an open-source citizen science, crowdsourcing, and open-heritage data publishing platform built with **Laravel 13**, **PHP 8.4**, **PostgreSQL + PostGIS**, **Inertia.js**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

It connects museum APIs, IIIF manifests, Linked Art JSON-LD, 3D photogrammetry models, Gaussian splats, natural history specimens, medical histology slides, and aerial archaeology imagery with volunteers, classrooms, and scholarly researchers.

> **Inspired by PyBossa**
> MicroPasts CitSci is a ground-up modern platform. Its core crowdsourcing workflow envelope (`Project → Task → TaskRun → Result`) and legacy project import adapter are gratefully inspired by [PyBossa](https://pybossa.com) by Scifabric.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Platform Capabilities](#platform-capabilities)
- [Built-in Presenter Templates](#built-in-presenter-templates)
  - [Configurable Presenter Studio Fields (`AdaptiveFormPresenter`)](#configurable-presenter-studio-fields-adaptiveformpresenter)
  - [Creating a New Presenter Template (Preset)](#creating-a-new-presenter-template-preset)
- [Zero-Script Task Ingestion ("Task Factory")](#zero-script-task-ingestion-task-factory)
- [API & Standards-Native Data Out (`/api/v1`)](#api--standards-native-data-out-apiv1)
- [Jobs, Queues & Scheduling (Laravel Horizon)](#jobs-queues--scheduling-laravel-horizon)
- [Internationalisation (Interfaces & Projects)](#internationalisation-interfaces--projects)
- [Quick Start (Docker)](#quick-start-docker)
  - [Initial Instance Setup (Admin & Configuration)](#initial-instance-setup-admin--configuration)
  - [Running Tests](#running-tests)
- [Production Deployment](#production-deployment)
  - [Deploying to Microsoft Azure](#deploying-to-microsoft-azure)
- [Linux Webserver Setup (Nginx + PHP 8.4-FPM)](#linux-webserver-setup-nginx--php-84-fpm)
- [Updating Code on a Deployed Server](#updating-code-on-a-deployed-server)

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser & React 19 / Inertia.js Frontend"]
        UI["Themeable Shell (MicroPasts / Heritage / Default)"]
        Viewers["Heritage & Science Viewers\n• @micropasts/iiif-viewer (2D IIIF + W3C)\n• @micropasts/glb-model-viewer (3D + W3C)\n• @micropasts/splat-viewer (Gaussian Splats)\n• Adaptive Multi-Step Forms + Leaflet GeoMap"]
        Tour["Driver.js Per-Project Guided Tours"]
    end

    subgraph App["Laravel 13 Application Layer (PHP 8.4-FPM + Nginx)"]
        Web["Inertia Web & RBAC Console\n(MFA TOTP, Socialite OAuth, Co-Creators, Audited Exports)"]
        API["Headless Task & Data-Out API (/api/v1)\n(W3C JSON-LD, GeoJSON, CSV/JSON, OpenBadges 2.0)"]
        Horizon["Laravel Horizon Workers\n(critical: Consensus · default: IIIF · low: Museum Sync)"]
        Reverb["Laravel Reverb WebSockets\n(Live QA & Progress Tickers)"]
    end

    subgraph Data["Persistence, Spatial, Search & Queues"]
        PG["PostgreSQL 17 + PostGIS 3.5\n(laravel-magellan, ST_ClusterDBSCAN, Audit Logs)"]
        RedisCache["Redis Cache (LRU)\n(Sessions, Cache, Task Claim Leases)"]
        RedisQueue["Redis Queue (AOF, noeviction)\n(Isolated Horizon Queues)"]
        Meili["Meilisearch\n(Laravel Scout · /discover typo-tolerant facets)"]
        S3["S3 / Cloudflare R2\n(Avatars, Project Logos, pg_dump Backups)"]
    end

    subgraph External["External Heritage & OAuth Integrations"]
        Museums["Museum & IIIF Sources\n(IIIF v2/v3, Change Discovery, V&A, AIC,\nCleveland, Rijksmuseum, Smithsonian, Europeana, Linked Art)"]
        OAuth["OAuth Providers\n(GitHub, Google)"]
        Gemini["Gemini Vision (opt-in)\n(HTR drafts, captions & tags)"]
        Flickr["Flickr / Flickr Commons API\n(per-user API key)"]
        Reducer["Optional Python Sidecar\n(HTR Text Alignment & Mask Compositing)"]
    end

    Client <-->|"Inertia / HttpOnly Session + CSRF"| Web
    Client <-->|"JSON / Sanctum"| API
    Client <-->|"Echo WebSockets"| Reverb

    Web --> PG
    Web --> RedisCache
    Web --> Meili
    API --> PG
    API --> RedisCache
    API --> RedisQueue
    Horizon --> RedisQueue
    Horizon --> PG
    Horizon -.->|"HTTP Contract + Local Fallback"| Reducer
    Horizon --> Museums
    Horizon -.-> Gemini
    Horizon --> Flickr
    Horizon --> S3
    Web --> S3
    Web --> OAuth
```

---

## Platform Capabilities

| Domain | Capability | Implementation Details |
| :--- | :--- | :--- |
| **Crowdsourcing Engine** | Headless Task Assignment & Leasing | Atomic Redis task-claim leases (`TaskClaimService`) backed by PostgreSQL state, replication/retirement (`n_answers`), timeouts, and cursor pagination. Tasks reach completion at their redundancy target without waiting for QA; a fully completed nonempty project displays a celebration on its contribution page. |
| **Consensus & Spatial** | Two-Tier Consensus Reducers | PostGIS `ST_ClusterDBSCAN` spatial clustering (`PostgisSpatialReducer`) on Horizon `critical` queue + optional stateless Python sidecar (`HttpPythonReducerClient`) with local fallback. |
| **2D / 3D Heritage Viewers** | Native MicroPasts React Ecosystem | `@micropasts/iiif-viewer@1.0.27` with native W3C `rectangle` / `polygon` / `point` annotation (`annotate`, `getAnnotations()`, `getAnnotationPage()`) and a `minimalControls` zoom/rotate mode (`IiifMinimalViewer`); Shadow DOM-isolated `@micropasts/glb-model-viewer` (W3C 3D annotations) & `@micropasts/splat-viewer`. |
| **Adaptive Forms & Maps** | Visual Studio, Multi-Step Forms & Validation | Declarative JSON schema templates with drag-and-drop field reordering, collapsible `select`/`radio`/`multiselect` choice chips, visual `GeoMapPicker` centre/zoom/basemap settings, multi-step wizard tabs, and client + server-side required-field validation & anti-XSS sanitization. |
| **AI & HTR Pre-Enrichment** | Opt-In Per-Project Enrichment | `CompositePreEnricher` runs once per newly imported task in Horizon: opt-in **Gemini Vision HTR** (`ocr_draft`), **Gemini Vision Archival Caption & Tags**, or external HTR/CV webhooks (Transkribus / eScriptorium / Python). |
| **Project Governance** | Visibility, Invitations & Co-Creators | `public`, `unlisted`, `invite_only` (email allowlist), and `draft` modes; shared ownership via `project_collaborators`; Markdown descriptions & goals; per-project Driver.js tour builder; safe uploaded project logos; paginated **Tasks & Data** JSON inspector. |
| **QA & Consensus Review** | Curator Review Console | `/projects/{slug}/qa` compares volunteer runs side-by-side, lets owners/co-creators/moderators edit consensus JSON, approve, and mark tasks complete. |
| **Education** | Classrooms & Service-Learning | `/classrooms` cohorts with 8-character join codes, per-student progress against a target task count, and participation CSV export. |
| **Discovery & Search** | Meilisearch via Laravel Scout | `/discover` and `GET /api/v1/discover` provide typo-tolerant search with `template` / `license` facets over public projects only (drafts are never indexed), with automatic PostgreSQL fallback. Discover cards show task completion; the template filter includes administrator-enabled templates used by public projects. |
| **Page Metadata** | Search and social cards | Page-specific titles, descriptions, canonical URLs, Open Graph and Twitter cards are rendered for crawlers and updated during Inertia navigation. Project images fall back to the MicroPasts logo. |
| **Security & Auth** | TOTP MFA, Social Login & Hardening | Encrypted TOTP 2FA (`google2fa` + inline SVG QR + 8 recovery codes), GitHub & Google OAuth (`laravel/socialite`), password reset flow, HTTP rate limiting on auth & task-run endpoints, Redis-backed sessions, safe raster-only avatars (presets + uploads) with circular expandable lightbox. |
| **RBAC & Auditing** | Admin Console & Data Export Audits | Roles (`admin`, `curator`, `moderator`, `volunteer`), admin/curator-only project creation (`User::canCreateProjects()`) with UI button gating, account suspension, admin MFA device revocation, and audited CSV/JSON user exports logged to `audit_logs`. |
| **Closed Beta & Invites** | Invite-Only Mode & Admin Tab | Toggleable in **Admin → Invites** (`/admin/invites`): restricts unauthenticated guests to a full-bleed `ClosedBetaHome` landing page (`CheckInviteOnlyMode`), requires valid invite codes for registration & OAuth sign-ups, supports single/multi-use, expiring, and email-locked invites, and displays an **Invite-Only** banner for signed-in users. |
| **Community & Gamification** | Leaderboards, Dashboards, Profiles & OpenBadges | Opt-in leaderboards with contributor breakdown drawer, global & per-project health dashboards, SVG progress indicators, public opt-in volunteer profiles (`/u/{id}`), and OpenBadges 2.0 JSON-LD assertions with Roman coin SVGs. |
| **Whole-System Theming** | Pluggable Institutional Themes | Drop-in themes under `themes/<slug>/` (`micropasts`, `heritage`, `default`) controlling layout, tokens, unrounded institutional logos, partner strip, and SVG social footer. |
| **Internationalisation** | Multilingual UI & Project Content | Built-in locale resolution (`en`, `es`, `fr`, `de`, `it`, `el`, `ar` with RTL support), `lang/*.json` UI dictionaries, `useTranslation()` React hook + `<LocaleSwitcher />`, and per-project `translations` JSON with `Project::translated()` fallback. |
| **Support Us & Sponsorships** | Optional Donation Tiers & Open Badges | Toggleable in **Admin → Site Settings** (`support_enabled`); when enabled, renders a home-page banner strip, `/support` page with 4 tiers, automated `POST /webhooks/support` badge issuance (`SUPPORT_WEBHOOK_SECRET`), and the **Grant Badge** action in `/admin/users`. |
| **Observability** | Local Dev & Queue Monitoring | Laravel Telescope (`/telescope`) and Horizon (`/horizon`) gated to admins, Laravel Debugbar (local only), and isolated cache vs. queue Redis instances. |
| **Operations** | Production Docker, CI & Backups | Multi-stage `Dockerfile.prod`, `docker-compose.prod.yml`, GitHub Actions CI with PostGIS, S3/R2 storage via Flysystem, and scheduled `citsci:backup-db` gzipped `pg_dump` backups. |

---

## Built-in Presenter Templates

| Template Key | Kind | Category | Highlights |
| :--- | :--- | :--- | :--- |
| `iiif_annotator` | `component` | Heritage & Archives | `@micropasts/iiif-viewer@1.0.27` 800px stage with native W3C rectangle, polygon & point tools, live captured-regions list, and full `AnnotationPage` submission. |
| `heritage_3d` | `component` | Heritage & Archives | `@micropasts/glb-model-viewer` with native W3C 3D spatial annotations & `@micropasts/splat-viewer`. |
| `ocr_transcription` | `component` | Heritage & Archives | Transkribus-style line-numbered editor, HTR draft proofreading (`ocr_draft`), paleography tags; IIIF manifests use the minimal-controls viewer, 2D images get zoom/rotate/Ink Boost. |
| `audio_transcription` | `component` | Audio & Oral History | Inspired by `BritishMuseumDH/audioTranscribe` — HTML5 player, ±5s skip, variable speed (`0.5×–1.5×`), one-click `[MM:SS]` timecode insertion, speaker tags. |
| `image_classification` | `component` | General Crowdsourcing | Fast multi-button image triage and classification with customizable choice buttons. |
| `text_transcription` | `component` | General Crowdsourcing | General-purpose single or multi-field image and document transcription. |
| `custom_html` | `component` | Custom HTML/JS | Sandboxed iframe runner exposing `window.CITSCI_TASK`, `window.citsciSave()`, `window.citsciSkip()` (with legacy `PYBOSSA_*` aliases). |
| `bronze_age_index` | `schema` | Heritage & Archives | Structured archival index card transcription for museum artefact catalogues. |
| `middle_east_postcards` | `schema` | Heritage & Archives | Rotatable postcard viewer with date, recipient address, message transcription, and translation fields. |
| `horsfield` | `schema` | Heritage & Archives | Archival photograph tagging with multi-select vocabularies, Pleiades gazetteer places, and interactive Leaflet map pin. |
| `aerial_cropmarks` | `schema` | Heritage & Archives | Identify buried archaeological crop marks, ring ditches, and enclosures from aerial imagery and pin coordinates. |
| `historic_photo_cataloguing` | `schema` | Heritage & Archives | Describe the subject, date, place and visible text of historic photographs from museum and archive collections. |
| `disaster_heritage_damage` | `schema` | Heritage & Resilience | Assess earthquake and disaster damage to historic buildings from photographs to support recovery planning. |
| `place_memory_recording` | `schema` | Heritage & Resilience | Capture community memories and meanings linked to places shown in photographs, especially places changed by disaster. |
| `reconstruction_progress` | `schema` | Heritage & Resilience | Record the stage of recovery of places affected by disasters, from repeated photographs. |
| `accession_register_transcription` | `schema` | Museum Collections | Transcribe handwritten museum accession register entries so historic acquisitions become searchable. |
| `museum_object_cataloguing` | `schema` | Museum Collections | Record object type, materials, size, markings and a short description from museum object photographs. |
| `object_condition_report` | `schema` | Museum Collections | Help conservators prioritise collections by recording visible damage and deterioration in object photographs. |
| `object_photo_quality_check` | `schema` | Museum Collections | Review digitised object photographs and flag those that need reshooting before going online. |
| `coastal_change_monitoring` | `schema` | Geography & Maps | Record signs of coastal erosion, defences and change from shoreline photographs. |
| `flood_evidence_recording` | `schema` | Geography & Maps | Record flood type, depth and affected features from photographs of flood events. |
| `historic_map_feature_recording` | `schema` | Geography & Maps | Record place names and landscape features shown on historic maps to study how the land has changed. |
| `landscape_land_cover` | `schema` | Geography & Maps | Classify land cover, human influence and visible features in landscape photographs. |
| `nhm_specimen` | `schema` | Natural History & Science | 3-step Darwin Core herbarium & entomology specimen label transcription with locality georeferencing. |
| `inaturalist_observation` | `schema` | Natural History & Science | Identify species, record life stage & phenology, tag microhabitats, and map observation coordinates. |
| `medical_histology` | `schema` | Natural History & Science | Cell Slider-style pathology scoring of stained tissue micrographs (cell presence, IHC/H&E intensity, nuclear morphology). |
| `fossil_identification` | `schema` | Natural World & Geology | Identify fossils in museum and field photographs and record preservation and find location. |
| `rock_mineral_description` | `schema` | Natural World & Geology | Describe rock and mineral specimens from geology collections: type, colour, grain size and visible features. |
| `weather_diary_transcription` | `schema` | Natural World & Geology | Transcribe historic weather observations from diaries and logbooks to support climate research. |

### Configurable Presenter Studio Fields (`AdaptiveFormPresenter`)

Schema-based presenters (editable visually in **Manage → Presenter Studio**) support the following configurable field types:

| Field Type | Config Key | Purpose |
| :--- | :--- | :--- |
| `text` / `textarea` | `maxLength` | Standard single-line and multi-line text inputs. |
| `markdown` | `markdownConfig` | Accessible Markdown editor with Write/Preview tabs, formatting toolbar, `rows`, `maxLength`, and `helperText`. |
| `select` / `radio` / `multiselect` | `options` | Controlled-vocabulary dropdowns, radio buttons, and multi-select chip groups. |
| `geopoint` | `mapConfig` | Interactive Leaflet map pin picker (`GeoMapPicker`) with configurable centre, zoom, basemap tiles, and place search. |
| `geonames` | `geonamesConfig` | GeoNames gazetteer lookup (`/api/v1/lookups/geonames`) returning `geonameId`, coordinates, and URI (`GEONAMES_USERNAME` in `.env`). |
| `nhle` | `nhleConfig` | Historic England NHLE lookup (`/api/v1/lookups/nhle`) by List Entry # or name; supports optional static GeoJSON shards in `public/data/nhle/` with live ArcGIS fallback. |
| `date` / `daterange` | `dateConfig` | Single date or start/end date range pickers with `min`/`max`, optional time, and "approximate / circa" flag. |
| `slider` | `sliderConfig` | Accessible numerical range slider synced with an exact number input (`min`, `max`, `step`, `unit`, endpoint labels). |
| `rating` | `ratingConfig` | Configurable numeric or star (`★`) Likert / confidence scale. |
| `tags` | `tagsConfig` | Freeform tag chips with optional suggested-vocabulary quick picks and `maxTags` limit. |
| `measurement` | `measurementConfig` | Numeric measurement paired with configurable unit dropdown (`mm`, `cm`, `m`, `g`, `kg`, etc.) and "estimated" flag. |
| `color` | `colorConfig` | Named color palette swatches (with text labels) plus optional custom hex color picker. |

> **GeoNames Setup**: The `geonames` field requires a free GeoNames account username (the shared `demo` account is rate-limited). Register at https://www.geonames.org/login, enable **Free Web Services** on your GeoNames account page, and set `GEONAMES_USERNAME=<your_username>` in `.env`.

### Creating a New Presenter Template (Preset)

Templates are auto-discovered at build time — no registry or PHP changes are needed. Everything lives in `resources/js/Presenters/`:

1. **Add a manifest** at `resources/js/Presenters/templates/<slug>.json`. `templatePresets.ts` globs `./templates/*.json` via `import.meta.glob`; the `slug` (or filename) becomes the template key.

   ```json
   {
     "slug": "my_template",
     "label": "My Template",
     "shortLabel": "My Tpl",
     "category": "Archaeology",
     "kind": "schema",
     "description": "Shown in the template picker.",
     "question": "What do you see in this image?",
     "fields": [
       { "key": "title", "label": "Title", "type": "text", "required": true },
       { "key": "period", "label": "Period", "type": "select", "options": ["Roman", "Medieval"] }
     ]
   }
   ```

2. **Pick a `kind`**:
   - `schema`: rendered by `AdaptiveFormPresenter` from the `fields` array (see field types above). It is also registered in `TEMPLATE_PRESETS`, so it appears as an editable preset in **Manage → Presenter Studio**. No React code required.
   - `component`: set `"component": "MyTemplatePresenter"` and create `resources/js/Presenters/MyTemplatePresenter.tsx` with a default-exported React component. `PresenterRenderer.tsx` auto-discovers every `./*Presenter.tsx` file and maps it by filename. Component templates are not editable presets in the Studio.

3. **Optional keys**: `expectedTaskFields` lists task input keys the presenter reads; `shortLabel` is used for compact labels in `PRESENTER_LABELS`.

4. **Rebuild** with `npm run dev` (or `npm run build`) and select the template in the project's presenter settings.

5. **Document it**: add a row to the *Built-in Presenter Templates* table above.


---

## Zero-Script Task Ingestion ("Task Factory")

| Connector | Source Type | Notes |
| :--- | :--- | :--- |
| **Museum APIs** | V&A, Art Institute of Chicago, Cleveland Museum of Art, Rijksmuseum, Smithsonian, Europeana | Rate-limited Horizon jobs with `source_uri` deduplication and license preservation. |
| **IIIF Presentation** | IIIF v2 & v3 Manifests / Collections | Extracts canvas metadata and loads tiles directly from institutional IIIF CDNs. |
| **IIIF Change Discovery** | Activity Streams `OrderedCollection` | Incremental sync of updated institutional manifests. |
| **Linked Art** | Single URL or batch JSON-LD folder upload | Parses CIDOC-CRM / Linked Art object records into tasks. |
| **Structured Files & Lists** | CSV, JSON, Google Sheets, Image URL Lists, Generic JSON API | Instant browser upload or URL ingestion with optional `TaskPreEnricher` hook. |
| **Flickr / Flickr Commons** | Album / photoset URL or Commons search | Per-user API key supplied at import time (never stored), falls back to `FLICKR_API_KEY`. |
| **Legacy Import** | `LegacyMicroPastsProjectAdapter` | Imports legacy PyBossa / MicroPasts `project.json` + `tasks.json` bundles. |

### Migrating legacy task runs

Back up the target database first and run the database migrations. In **Admin → Imports**, use the separate task, task run, and mapping uploads; import the tasks before the task runs. Each upload checks the file's basic JSON shape. Files uploaded before this separation remain available under **Previously uploaded (unclassified)**; select them carefully. Alternatively, run these commands inside the app container (or omit `docker compose exec app` outside Docker):

```sh
docker compose exec app php artisan citsci:import-tasks my-project tasks.json
docker compose exec app php artisan citsci:import-task-runs my-project task_runs.json --task-map=task-map.json --user-map=user-map.json
```

Files can be absolute paths or paths relative to `storage/app/imports/` (admin uploads are stored in the `tasks/`, `task-runs/`, and `mappings/` subdirectories). The task run export must be a JSON array with `id`, `task_id`, `info`, and optionally `user_id`, `created_at` (or `created`), and `finish_time`. The optional mapping files are JSON objects mapping positive integer **source IDs** to **local IDs**, for example `{"123": 456}`. Upload them through the admin page before selecting them there.

Tasks imported with `citsci:import-tasks` retain their source IDs and can be matched automatically. For tasks imported previously or by another method, supply a task mapping; explicit mappings take precedence, must point to tasks in the target project, and every run must resolve to a task. The import fails atomically if a task cannot be resolved: import the corresponding source task first or add its source-to-local ID mapping, then retry. Only explicitly mapped users that still exist are associated with runs; unmapped, anonymous, or deleted users are imported anonymously. IP addresses are never imported.

Task and task run source IDs are unique **per target project**. Import only one source project's ID namespace into each target project. Retrying a task-run import skips previously imported run IDs rather than updating them. After import, tasks referenced by the file are closed when their run count meets their individual redundancy target, including on retries of earlier imports. Project completion counts reflect those changes; consensus/results and QA are not changed, and submission side effects such as badges are not run. Rolling back the identifier migration discards the stored source IDs and prevents safe retry detection.

---

## API & Standards-Native Data Out (`/api/v1`)

| Endpoint | Format | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/templates` | JSON | Machine-readable catalogue of built-in presenter templates and schemas. |
| `GET /api/v1/discover` | JSON | Meilisearch-powered project discovery (`q`, `template`, `license`). |
| `GET /api/v1/lookups/geonames` | JSON | Cached proxy to GeoNames `searchJSON` (`q`, `country`, `featureClass`, `maxRows`) using `GEONAMES_USERNAME`. |
| `GET /api/v1/lookups/nhle` | JSON | Historic England NHLE lookup by List Entry # or name (uses local `public/data/nhle` shards when present, with ArcGIS FeatureServer fallback). |
| `GET /api/v1/projects/{slug}/newtask` | JSON | Assigns next available task with atomic Redis lease. |
| `GET /api/v1/projects/{slug}/userprogress` | JSON | Returns contributor `done` / `total` task counts. |
| `POST /api/v1/taskruns` | JSON | Submits a task run (rate limited, sanitised, validated against required fields / option allowlists / geo bounds) and dispatches `ReduceTaskConsensus` on the `critical` queue. |
| `GET /api/v1/projects/{slug}/annotations.jsonld` | W3C JSON-LD | Pure W3C Web Annotation `AnnotationCollection` (privacy-safe, `user_ip` stripped). |
| `GET /api/v1/projects/{slug}/consensus-geojson` | GeoJSON | PostGIS spatial consensus clusters and georeferenced points. |
| `GET /api/v1/projects/{slug}/citation.json` | JSON | DataCite-ready citable dataset metadata with contributor attribution. |
| `GET /api/v1/openbadges/issuer.json` | OpenBadges 2.0 | Issuer profile, badge classes, and signed assertion endpoints. |

---

## Jobs, Queues & Scheduling (Laravel Horizon)

Background work is routed across **three isolated Horizon supervisors** (`config/horizon.php`) backed by a dedicated non-evicting AOF Redis connection (`queue`), while scheduler `withoutOverlapping()` locks live on the separate `cache` Redis DB:

- **Guardrails**: Redis `retry_after` is configured at `660s` (`config/queue.php`) — safely above the longest `low` queue job timeout (`600s`). All ingestion, consensus, and snapshot jobs implement `ShouldBeUnique`, and every scheduled command in `routes/console.php` chains `->withoutOverlapping()->onOneServer()`.

### Scheduled Recurring Jobs (`routes/console.php`)

| Command | Schedule | Queue | Purpose |
| :--- | :--- | :--- | :--- |
| `citsci:reclaim-task-leases` | Every minute | `critical` | Releases `ongoing` tasks whose short-lived Redis/DB claim lease expired without submission. |
| `horizon:snapshot` | Every 5 minutes | `critical` | Records Horizon throughput, wait-time, and failed-job metrics snapshots. |
| `citsci:build-outbox-snapshots` | Hourly | `default` | Regenerates W3C `AnnotationCollection` outbox feeds, updates outbound IIIF Change Discovery, and builds citable dataset snapshots + contributor credit manifests for 100%-retired campaigns. |
| `citsci:harvest-iiif-changes` | Hourly | `low` | Polls subscribed IIIF Change Discovery `OrderedCollection` streams, checkpoints cursors, and dispatches `IngestIiifResourceJob`. |
| `citsci:sync-museum-deltas` | Daily `01:30` | `low` | Dispatches rate-limited (`RateLimited('museum-api')`) `SyncMuseumConnectorDeltaJob` runs for configured institutional museum connectors. |
| `citsci:backup-db` | Daily `02:30` | — | Gzipped `pg_dump` database backup to `BACKUP_DISK`. |
| `citsci:prune-orphaned-artifacts` | Daily `03:30` | `low` | Prunes expired pre-enrichment payloads, temporary alpha-mask ZIP bundles, and abandoned drafts past the retention window. |

### Event-Driven Queued Jobs (`app/Jobs/`)

| Queue | Timeout | Job Class | Purpose |
| :--- | :--- | :--- | :--- |
| `critical` | `90s` | `EvaluateTaskConsensusJob` | Checks replication threshold, runs PostGIS `ST_ClusterDBSCAN` / Python sidecar consensus, retires tasks, triggers next chained stage, and dispatches progress & search sync. |
| `critical` | `30s` | `BroadcastCampaignProgressJob` | Pushes lightweight state deltas over Laravel Reverb (`CampaignProgressUpdated`). |
| `critical` | `30s` | `RefreshProjectStatistics` | Coalesces contribution updates per project and notifies connected dashboards. |
| `default` | `300s` | `IngestProjectSourceJob` | Parses CSV/JSON-LD, IIIF Manifests, or legacy MicroPasts exports into normalized `Task` rows with inherited license flags (`CC0`, `CC BY 4.0`, `NC`). |
| `default` | `300s` | `RunPreEnrichmentJob` | Calls `CompositePreEnricher` (HTR/VLM APIs) to attach draft transcriptions/regions to `task.info`. |
| `default` | `120s` | `SyncSearchIndexJob` | Pushes flattened metadata, transcriptions, paradata, and geo coordinates to Meilisearch via Laravel Scout. |
| `default` | `300s` | `BuildCitableSnapshotJob` | Generates W3C `AnnotationCollection` JSON-LD, contributor credit manifests, and outbound IIIF Change Discovery entries. |
| `low` | `600s` | `CompositePhotogrammetryMasksJob` | Sends consensus W3C polygon annotations to the Python sidecar to render binary/alpha-mask PNG ZIP bundles. |
| `low` | `300s` | `IngestIiifResourceJob` | Rate-limited incremental IIIF Change Discovery create/update/delete ingestion. |
| `low` | `600s` | `SyncMuseumConnectorDeltaJob` | Rate-limited institutional museum API delta sync. |

---

## Internationalisation (Interfaces & Projects)

- **Interface Locales**: Configured in `config/citsci.php` (`en`, `es`, `fr`, `de`, `it`, `el`, `ar` with `ltr`/`rtl` direction). `SetLocale` middleware resolves locale from session → authenticated `users.locale` → `Accept-Language` header → fallback `en`, and `HandleInertiaRequests` shares `i18n` (`locale`, `dir`, `supportedLocales`, `translations`) from `lang/*.json`.
- **Switching Locale**: `POST /locale` persists the user's preferred locale to session and `users.locale`. Frontend components use `useTranslation()` (`resources/js/hooks/useTranslation.ts`) and `<LocaleSwitcher />` (`resources/js/Components/LocaleSwitcher.tsx`).
- **Project Content Translations**: Projects store `default_locale` and a `translations` JSON map (`PUT /projects/{slug}/translations` for owners, co-creators, and admins). Use `$project->translated('name')` / `$project->availableLocales()` for graceful fallback to the project's default locale and base columns.

---

## Quick Start (Docker)

MicroPasts CitSci ships as a **clean, empty system** by default. After running migrations, complete first-run configuration either in your browser at **`/setup`** or via the CLI installer (`php artisan citsci:install`).

```bash
# 1. Copy environment file and adjust secrets/OAuth keys as needed
cp .env.example .env

# 2. Boot the full stack (PHP 8.4, Nginx, PostGIS, Redis Cache, Redis Queue, Meilisearch, Horizon, Reverb)
docker compose up -d
docker compose exec app composer install --no-dev --optimize-autoloader
# 3. Run migrations and link storage
# Generate a key only on a fresh install with an empty APP_KEY
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate
docker compose exec app php artisan storage:link
docker compose exec app php artisan scout:sync-index-settings

# 4. Build frontend assets after the node service finishes installing dependencies
docker compose logs node
docker compose exec node npm run build
rm -f public/hot
```

Docker keeps Linux Node dependencies in a dedicated `node_modules` volume, separate
from macOS or Windows dependencies. After changing this configuration on an existing
installation, recreate the Node service with `docker compose up -d --force-recreate node`
and wait for Vite's ready message in `docker compose logs node`. Do not delete the
host's `node_modules` or lockfile to fix native binding errors.

For an existing Docker installation, update `.env` to use `REDIS_HOST=redis-cache`,
`REDIS_QUEUE_HOST=redis-queue`, `REDIS_QUEUE_PORT=6379`, and `REVERB_HOST=reverb`.
Keep `VITE_REVERB_HOST=localhost` for a browser on the Docker host. Clear cached
configuration with `docker compose exec app php artisan config:clear`, then
restart the app, Horizon, and Reverb with `docker compose restart app horizon reverb`.
Do not regenerate an existing `APP_KEY`.

Pages include semantic titles and descriptions, with server-rendered Open Graph
and Twitter card metadata also updated during Inertia navigation. Project
pages use their feature image, or the MicroPasts logo when none is set. Canonical
and social URLs omit query strings and password-reset tokens. Ensure
the public domain, HTTPS proxy settings, and `/storage` image URLs are accessible
to social platforms; localhost addresses cannot be fetched by external crawlers.

Public project creation, edits, publication and removal refresh Home and Discover;
owners receive private workspace refreshes, including drafts. Project progress
continues to update on the analytics dashboard. List broadcasts run on Horizon's
`critical` queue after database commits. Check `docker compose ps` and
`docker compose logs horizon reverb` if updates do not arrive. Search index
updates are asynchronous, so Discover may briefly lag behind the database.
Task imports also refresh project task counts on the workspace, public listings,
management and analytics pages; bulk imports notify once per batch.
New contributions schedule a shared per-project refresh approximately five seconds
later, updating dashboard counts, contribution velocity, and top contributors.
This requires a running queue worker and a shared cache that supports atomic locks;
queue backlogs may increase the delay.

### Initial Instance Setup (Admin & Configuration)

Until an administrator account exists, visiting the application automatically redirects to **`/setup`**. You can initialize the instance using either method:

1. **Web Setup Wizard (`/setup`)** — Open **`http://localhost:8080/setup`** to create the initial administrator account, set the site/platform name, choose the active theme and default language, and optionally seed example demo projects. Once submitted, `/setup` locks automatically.
2. **Interactive CLI Installer (`php artisan citsci:install`)** — Run interactively or pass flags for automated/CI/Docker deployments:

```bash
# Interactive setup
docker compose exec app php artisan citsci:install

# Non-interactive setup (empty system)
docker compose exec app php artisan citsci:install \
  --name="Site Administrator" \
  --email="admin@example.org" \
  --password="change-me-please" \
  --site-name="My Heritage CitSci" \
  --theme="micropasts" \
  --locale="en"

# Optional: include example demo projects and index them in Meilisearch
docker compose exec app php artisan citsci:install --seed-demo --force
docker compose exec app php artisan scout:import "App\Models\Project"
```

> **Security**: Both `/setup` and `citsci:install` refuse to re-run once an administrator account exists (`citsci:install` requires `--force` to update settings or add/promote another admin).

Open **`http://localhost:8080`** in your browser.

### Development & Monitoring URLs
- **Application**: `http://localhost:8080`
- **Documentation & API Guide**: `http://localhost:8080/docs`
- **Discover (Meilisearch)**: `http://localhost:8080/discover`
- **Classrooms**: `http://localhost:8080/classrooms`
- **Laravel Telescope / Horizon (admin only)**: `http://localhost:8080/telescope`, `http://localhost:8080/horizon`
- **Admin RBAC & Export Audit Console**: `http://localhost:8080/admin/users`
- **Admin Reverb WebSocket Status**: `http://localhost:8080/admin/reverb`
- **User Security, MFA & Avatar Settings**: `http://localhost:8080/settings/security`

### Running Tests

#### Backend Unit & Feature Suite (PHPUnit)

The suite requires development Composer dependencies and a **dedicated disposable
PostgreSQL/PostGIS database**. Tests can reset its schema and data: never point
them at an existing application database. The example creates a new database;
if that name already exists, choose another unused name in every command rather
than using or deleting the existing database. Ensure Laravel's configuration is
not cached so the test database environment overrides are used.

```bash
# Install development dependencies if the app was installed with --no-dev.
docker compose exec -T app composer install

docker compose exec -T postgres sh -c 'createdb -U "$POSTGRES_USER" micropasts_cit_sci_test'
docker compose exec -T -e APP_ENV=testing -e DB_CONNECTION=pgsql -e DB_HOST=postgres \
  -e DB_PORT=5432 -e DB_DATABASE=micropasts_cit_sci_test -e DB_URL= \
  -e SCOUT_DRIVER=collection -e CACHE_STORE=array -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array app php artisan migrate --force --no-interaction
docker compose exec -T -e DB_CONNECTION=pgsql -e DB_HOST=postgres -e DB_PORT=5432 \
  -e DB_DATABASE=micropasts_cit_sci_test -e DB_URL= -e SCOUT_DRIVER=collection \
  app php artisan test --compact

# Only after confirming this is the disposable database you created:
docker compose exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" micropasts_cit_sci_test'
```

The collection driver skips tests requiring a live Meilisearch index. Those tests
need a separately configured Meilisearch instance and indexed demo fixtures.
Pass a test path or `--filter=...` to run a focused subset.

Selected test coverage:

| Test File | Scope |
| :--- | :--- |
| `tests/Unit/ExampleTest.php` | Basic PHPUnit sanity check (`assertTrue`). |
| `tests/Unit/TaskClaimServiceTest.php` | Atomic task-claim leases, concurrent-claimer blocking, and lease release. |
| `tests/Unit/QueuesAndI18nTest.php` | Horizon queue guardrails, job uniqueness, and i18n locale fallback. |
| `tests/Feature/ExampleTest.php` | Basic HTTP `/` smoke check returning HTTP 200. |
| `tests/Feature/CrowdsourcingWorkflowTest.php` | Volunteer task assignment (`newtask`), `taskruns` submission, `userprogress`, `n_answers` retirement, and task comments. |
| `tests/Feature/DataOutAndQaReviewTest.php` | Privacy-safe W3C `annotations.jsonld`, `tasks.json`, `task_runs.json`, `consensus-geojson`, `citation.json`, and QA Review RBAC/approval. |
| `tests/Feature/ExternalLookupTest.php` | GeoNames & Historic England NHLE proxy validation, normalization, grade mapping, deduplication, and caching. |
| `tests/Feature/ClassroomAndCommunityTest.php` | Classrooms, 8-character join codes, CSV export, leaderboard/analytics, and OpenBadges 2.0 issuer JSON-LD. |
| `tests/Feature/ProductionHardeningTest.php` | Auth/MFA challenge & admin revocation, co-creator RBAC, audited exports, and task-run validation & XSS stripping. |
| `tests/Feature/MeilisearchDiscoveryTest.php` | Discover completion counts, active public-project template filters, PostgreSQL fallback, and live Meilisearch search and facets. |
| `tests/Feature/LegacyTaskRunImportTest.php` | Separate uploads, ID mappings, anonymous users, safe retries, atomic failures, and completion reconciliation. |
| `tests/Feature/PageMetadataTest.php` | Crawler and Inertia metadata, project images, escaping, reset-token privacy, and special page titles. |
| `tests/Feature/InstanceSetupTest.php` | First-run `/setup` wizard and `citsci:install` lockouts. |
| `tests/Feature/ProjectSurveyTest.php` | Per-project demographic survey triggers and exports. |
| `tests/Feature/TemplateDiscoveryTest.php` | Presenter template auto-discovery and admin governance. |
| `tests/Feature/AdminImpersonationTest.php` | Admin user impersonation start/leave flow and audit logging. |
| `tests/Feature/AzureConfigurationTest.php` | Azure Blob Storage disk, Entra ID OAuth config, and unconfigured redirect handling. |
| `tests/Feature/BadgeAwardEmailTest.php` | Badge award email opt-out default, opt-in/out toggling, and localized email delivery. |
| `tests/Feature/BetaInviteTest.php` | Invite-only registration, invite management, `ClosedBetaHome` guest restriction, invite requests, and curator/admin project creation. |
| `tests/Feature/MailingListGdprTest.php` | GDPR marketing opt-in at registration, opt-out default, and Mailchimp double opt-in/unsubscribe sync. |
| `tests/Feature/ProjectResetTestRunsTest.php` | Completion state for the celebration and owner draft-project testing/reset access. |
| `tests/Feature/ProjectShareCardTest.php` | Public project share card and QR SVG download, plus owner/admin restriction on drafts. |
| `tests/Feature/PulseAccessTest.php` | Admin-only access control for Laravel Pulse. |
| `tests/Feature/ReverbBroadcastTest.php` | List and import notifications, private channel authorization, transaction rollback, coalesced statistics, and campaign progress broadcasts. |
| `tests/Feature/SiteSettingsAndMaintenanceTest.php` | Global announcement, beta banner, maintenance mode, and per-project announcements. |

<details>
<summary>Detailed breakdown of selected PHPUnit tests</summary>

- **`tests/Unit/ExampleTest.php`**
  - `test_that_true_is_true`: Basic PHPUnit sanity check asserting `true` is `true`.
- **`tests/Unit/TaskClaimServiceTest.php`**
  - `test_acquire_sets_lease_blocks_concurrent_claimer_and_release_clears_it`: Verifies `TaskClaimService::acquire()` sets a future `claimed_until` lease, blocks a second claimer while active, and `release()` clears the lease so another volunteer can claim it.
- **`tests/Unit/QueuesAndI18nTest.php`**
  - `test_redis_retry_after_exceeds_longest_horizon_job_timeout`: Ensures `queue.connections.redis.retry_after` exceeds Horizon's longest supervisor timeout (`supervisor-low`) and verifies supervisor queue assignments (`critical`, `default`, `low`).
  - `test_ingestion_and_consensus_jobs_implement_should_be_unique_and_route_to_expected_queues`: Confirms all 8 ingestion, enrichment, search, mask, IIIF, museum, and snapshot jobs implement `ShouldBeUnique` and target their expected queues.
  - `test_project_translated_resolves_locale_with_fallback`: Tests `Project::translated()` and `availableLocales()` for exact locale matches, missing field fallback to `default_locale`, and unknown locale fallback.
- **`tests/Feature/ExampleTest.php`**
  - `test_the_application_returns_a_successful_response`: Verifies `GET /` returns HTTP 200.
- **`tests/Feature/CrowdsourcingWorkflowTest.php`**
  - `test_volunteer_can_claim_task_submit_run_track_progress_and_retire_task`: Walks through `/userprogress` (0/1), `/newtask`, submitting a valid `/api/v1/taskruns` entry, `/userprogress` (1/1), and verifying the task is retired once `n_answers` is reached.
  - `test_authenticated_user_can_post_and_list_task_comments`: Confirms an authenticated user can post a comment via `POST /api/v1/tasks/{id}/comments` and retrieve it from `GET /api/v1/tasks/{id}/comments`.
- **`tests/Feature/DataOutAndQaReviewTest.php`**
  - `test_standards_native_data_out_endpoints_return_valid_privacy_safe_payloads`: Verifies `tasks.json`, `task_runs.json`, W3C `annotations.jsonld` (`AnnotationCollection`), `consensus-geojson` (`FeatureCollection`), and `citation.json` return valid payloads without leaking contributor IP addresses.
  - `test_qa_review_console_and_approval_enforce_rbac_and_complete_task`: Ensures strangers get 403 on `/projects/{slug}/qa` and approval, while the project owner can approve consensus, mark the task `completed`, and persist a QA-approved `Result`.
- **`tests/Feature/ExternalLookupTest.php`**
  - `test_geonames_lookup_handles_short_queries_and_missing_username`: Verifies 1-character GeoNames queries return empty results and unconfigured/`demo` usernames return `missing_username`.
  - `test_geonames_lookup_proxies_normalizes_and_caches_results`: Mocks GeoNames `searchJSON`, checks result normalization (`geonameId`, `uri`), and confirms repeat queries hit cache with only 1 outbound HTTP call.
  - `test_nhle_lookup_queries_arcgis_maps_grades_and_caches`: Mocks Historic England ArcGIS layers `0`, `6`, and `7`, verifying deduplication by `ListEntry`, listing status mapping (`Grade II*`, `Scheduled Monument`), and response caching.
- **`tests/Feature/ClassroomAndCommunityTest.php`**
  - `test_classroom_creation_join_code_view_and_csv_export`: Tests classroom creation with an 8-character join code, outsider 403, student joining via `/classrooms/join`, student view access, and teacher CSV export.
  - `test_openbadges_issuer_and_community_routes_work`: Verifies `/leaderboard`, `/analytics`, and `/api/v1/openbadges/issuer.json` (`type: Issuer`) return HTTP 200.
- **`tests/Feature/ProductionHardeningTest.php`**
  - `test_public_and_auth_routes_render_successfully`: Smoke-checks `/`, `/docs`, `/login`, `/register`, and `/forgot-password` return HTTP 200.
  - `test_task_run_validation_enforces_required_fields_options_and_strips_xss`: Confirms `POST /api/v1/taskruns` rejects missing required fields (422), rejects invalid select options (422), and strips `<script>` tags from valid text inputs.
  - `test_co_creators_can_manage_shared_project_while_strangers_cannot`: Verifies strangers are blocked from `/projects/{slug}/manage` while an added collaborator (`coCreator`) is granted access.
  - `test_admin_user_export_is_audited_and_blocked_for_non_admins`: Confirms non-admins get 403 on `/admin/users/export/json`, while admins can export and an `AuditLog` (`users.export.json`) is recorded.
  - `test_mfa_challenge_intercepts_login_and_admin_can_revoke_device`: Tests login redirection to `/two-factor-challenge`, completing login with a recovery code, and admin MFA revocation via `/admin/users/{id}/revoke-mfa`.
- **`tests/Feature/MeilisearchDiscoveryTest.php`**
  - `test_discover_shows_task_completion_and_only_enabled_templates_used_by_public_projects`: Verifies completed-task counts and that the filter excludes disabled or unused templates.
  - `test_discover_page_and_api_use_live_meilisearch_engine`: Verifies `/discover` and `/api/v1/discover` return results from the live `meilisearch` engine (skipped if `SCOUT_DRIVER != meilisearch`).
  - `test_meilisearch_supports_typo_tolerant_search`: Queries `?q=brnze` and asserts `demo-bronze-age-index` is returned (skipped if `SCOUT_DRIVER != meilisearch`).
  - `test_meilisearch_supports_faceted_template_filtering`: Queries `?template=image_classification` and verifies facet filtering includes `demo-image-classification` and excludes `demo-bronze-age-index` (skipped if `SCOUT_DRIVER != meilisearch`).
  - `test_draft_projects_are_not_searchable`: Asserts `Project::shouldBeSearchable()` is `false` for unpublished drafts and `true` for published public projects.
  - `test_discover_api_falls_back_to_pgsql_when_meilisearch_is_not_configured`: Sets `scout.driver` to `collection` and verifies `/api/v1/discover` falls back to `pgsql-fallback`.
- **`tests/Feature/LegacyTaskRunImportTest.php`**
  - Covers separate task, task-run, and mapping uploads; automatic and explicit task mapping; anonymous user fallback; retry safety; atomic failures; and redundancy-based completion after imports.
- **`tests/Feature/PageMetadataTest.php`**
  - Checks initial HTML and Inertia metadata, project images and escaping, reset-token privacy, and maintenance/closed-beta titles.
- **`tests/Feature/InstanceSetupTest.php`**
  - `test_setup_page_is_accessible_when_no_admin_exists`: Verifies `GET /setup` returns 200 when no admin user exists.
  - `test_web_setup_creates_admin_saves_settings_and_locks_setup`: Submits `/setup`, verifies admin creation and `InstanceSetupService` state, and confirms `/setup` redirects/returns 403 afterward.
  - `test_artisan_install_command_initializes_instance`: Runs `citsci:install` to create an admin (exit code 0) and verifies re-running without `--force` exits with code 1.
- **`tests/Feature/ProjectSurveyTest.php`**
  - `test_survey_triggers_at_milestone_records_response_and_exports_json_and_csv`: Configures a project survey at milestone `1`, checks `/survey/check` before and after 1 task run, submits a response, confirms no re-prompt, blocks non-owner export (403), and verifies owner JSON/CSV exports.
- **`tests/Feature/TemplateDiscoveryTest.php`**
  - `test_templates_are_auto_discovered_from_disk_and_served_by_api`: Confirms `PresenterTemplateRegistry` discovers at least 13 templates from disk and `/api/v1/templates` serves them.
  - `test_admin_can_enable_and_disable_templates_case_by_case`: Blocks non-admins from toggling templates (403) and verifies an admin can disable `audio_transcription` and remove it from `/api/v1/templates`.
- **`tests/Feature/AdminImpersonationTest.php`**
  - `test_admin_can_impersonate_user_and_leave_with_audit_logs`: Blocks non-admin impersonation (403), lets an admin impersonate a volunteer, and restores the admin on `/impersonate/leave` while recording `users.impersonate.start` and `users.impersonate.stop` audit logs.
- **`tests/Feature/AzureConfigurationTest.php`**
  - `test_azure_blob_storage_disk_and_entra_id_service_are_configured`: Checks `filesystems.disks.azure` (`azure-storage-blob`) and `services.azure` keys and callback path.
  - `test_azure_oauth_redirect_handles_unconfigured_credentials_gracefully`: Verifies `/auth/azure/redirect` redirects to `/login` with an error flash when Azure credentials are unset.
- **`tests/Feature/BadgeAwardEmailTest.php`**
  - `test_users_are_opted_out_of_badge_emails_by_default`: Confirms `badge_email_opt_in` and `marketing_opt_in` default to `false` and no badge email is sent on award.
  - `test_user_can_opt_in_and_out_and_receives_localized_badge_award_email`: Opts a French-locale user into badge emails, triggers `first-contribution`, asserts `BadgeAwardedNotification` is sent in `fr`, and verifies opting back out.
- **`tests/Feature/BetaInviteTest.php`**
  - `test_open_registration_works_when_invite_only_is_disabled`: Confirms `/register` creates a user without an invite code when invite-only mode is off.
  - `test_registration_requires_valid_invite_when_invite_only_is_enabled`: Verifies `/register` fails with `invite_code` validation error when invite-only mode is enabled and no code is supplied.
  - `test_registration_succeeds_with_valid_invite_and_consumes_it`: Registers with a case-insensitive valid invite code (`max_uses = 1`) and asserts `uses_count` increments and `isValid()` becomes `false`.
  - `test_email_restricted_invite_rejects_different_email`: Ensures an invite bound to `alice@example.com` rejects registration by `bob@example.com`.
  - `test_revoked_and_expired_invites_are_rejected`: Confirms both revoked and expired invite codes fail registration with `invite_code` errors.
  - `test_admin_can_toggle_invite_only_and_manage_invites`: Blocks non-admins from `/admin/invites` (403) and lets an admin enable invite-only mode, create an invite, and revoke it.
  - `test_admin_can_update_invite_only_settings_from_invites_tab`: Blocks non-admins from `/admin/invites/settings` (403) and lets an admin update `invite_only_enabled` and `invite_only_message`.
  - `test_only_admins_and_curators_can_create_projects`: Verifies volunteers get 403 on `/projects/create` and `POST /projects`, while curators and admins can access `/projects/create`.
  - `test_invite_only_mode_restricts_guests_to_closed_beta_home_and_allows_authenticated_users`: Confirms guests see `ClosedBetaHome` on `/` and are redirected from `/discover` and `/leaderboard`, while `/login`, `/register`, and authenticated users' pages work normally.
  - `test_guest_can_request_an_invite_which_emails_admin_email`: Submits `POST /invite-request` in invite-only mode and asserts redirect with a `success` session message.
- **`tests/Feature/MailingListGdprTest.php`**
  - `test_registration_records_explicit_gdpr_opt_in_and_syncs_mailchimp_double_opt_in`: Registers with `marketing_opt_in = true`, verifies consent timestamp/source/text are saved, and asserts a Mailchimp `PUT` (`status: pending`) is sent.
  - `test_registration_defaults_to_opted_out_when_checkbox_unchecked`: Registers without `marketing_opt_in`, confirming `marketing_opt_in` stays `false` and no Mailchimp HTTP request is sent.
  - `test_user_can_withdraw_consent_in_settings_and_sync_unsubscribed_to_mailchimp`: Posts `marketing_opt_in = false` to `/settings/marketing-preferences`, records `marketing_unsubscribed_at`, and asserts a Mailchimp `PUT` (`status: unsubscribed`) is sent.
- **`tests/Feature/ProjectResetTestRunsTest.php`**
  - `test_contribution_page_only_marks_a_nonempty_fully_completed_project_as_complete`: Checks the completion state used by the celebration.
  - `test_owner_can_test_draft_project_and_clear_test_task_runs_while_stranger_cannot`: Verifies only the owner can access `/contribute` on a draft project and `DELETE /projects/{slug}/task-runs/reset`, clearing `TaskRun` and `Result` rows, resetting `Task` state to `ongoing`, and logging `project.task_runs.reset`.
- **`tests/Feature/ProjectShareCardTest.php`**
  - `test_public_project_share_card_and_qr_svg_download_work`: Confirms `/projects/{slug}/share-card` returns 200 and `/share-card/qr.svg` returns an `image/svg+xml` `<svg>` payload.
  - `test_draft_project_share_card_is_restricted_to_owner_and_admin`: Blocks guests and strangers (403) from a draft project's share card and QR SVG while allowing the owner.
- **`tests/Feature/PulseAccessTest.php`**
  - `test_only_admins_can_access_pulse`: Confirms volunteers get 403 on `/pulse` while admins receive HTTP 200.
- **`tests/Feature/ReverbBroadcastTest.php`**
  - Covers public and owner list notifications, task-import updates, private channel authorization, rollback behavior, and coalesced project statistics.
  - `test_broadcast_campaign_progress_job_dispatches_reverb_event_with_counts`: Runs `BroadcastCampaignProgressJob` and asserts `CampaignProgressUpdated` broadcasts on `campaign.{id}` as `campaign.progress` with accurate task counts and `progress_percent`.
  - `test_admin_reverb_status_page_is_gated_to_admins`: Ensures volunteers get 403 on `/admin/reverb` while admins render the `Admin/Reverb` Inertia page.
- **`tests/Feature/SiteSettingsAndMaintenanceTest.php`**
  - `test_admin_can_configure_global_announcement_beta_banner_and_maintenance_mode`: Blocks non-admins from `/admin/site-settings` (403), lets an admin enable maintenance mode and banners, verifies guests/volunteers get 503 on `/` while `/login` remains reachable, and confirms admins bypass maintenance mode.
  - `test_project_owner_can_set_per_project_announcement`: Confirms a project owner can `PATCH` `announcement_message` and `announcement_level` on their project.

</details>

#### Browser End-to-End Suite (Playwright)

Requires Node.js 20+ and the application running at `http://localhost:8080` (or set `E2E_BASE_URL`):

```bash
npx playwright install chromium
npm run test:e2e
```

Covers public page rendering without JS errors (`/`, `/discover`, `/docs`, `/leaderboard`), user registration → dashboard → security settings → classrooms navigation, and `/api/v1/templates` + OpenBadges API checks (`tests/e2e/smoke.spec.ts`). Both PHPUnit and Playwright E2E run automatically in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

<details>
<summary>Detailed breakdown of all 3 Playwright E2E tests</summary>

- **`tests/e2e/smoke.spec.ts`**
  - `home, discover, docs, and leaderboard render without JS errors`: Visits `/`, `/discover`, `/docs`, and `/leaderboard`, asserting HTTP status `< 400`, non-empty `body`, and zero uncaught `pageerror` exceptions.
  - `registration, dashboard access, and logout flow`: Registers a new user at `/register`, waits for redirect, and verifies `/dashboard`, `/settings/security`, and `/classrooms` load at their expected URLs.
  - `API templates and OpenBadges issuer endpoints return valid JSON`: Requests `/api/v1/templates` and `/api/v1/openbadges/issuer.json`, asserting OK responses and `type === 'Issuer'` on the OpenBadges issuer payload.

</details>

### Optional OAuth & Theme Environment Variables

```env
CITSCI_THEME=micropasts

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Optional Opt-In AI Pre-Enrichment (Gemini Vision HTR & Archival Tagging)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash

# Optional server-wide Flickr key (users can supply their own at import)
FLICKR_API_KEY=

# Storage targets (public locally, s3 in production)
AVATAR_DISK=public
BACKUP_DISK=local

# Laravel Reverb: Laravel publishes to the Docker service; browsers use localhost
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=micropasts
REVERB_APP_KEY=micropasts-key
REVERB_APP_SECRET=micropasts-secret
REVERB_HOST=reverb
REVERB_PORT=8081
REVERB_SCHEME=http

VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST=localhost
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

---

## Production Deployment

1. Copy [`.env.production.example`](.env.production.example) to `.env` and fill in strong DB / Meilisearch / Reverb secrets, S3 or R2 credentials for `AVATAR_DISK` and `BACKUP_DISK`, a transactional mailer (e.g. `RESEND_API_KEY`), and any OAuth / Gemini / Flickr keys. Keep `FILESYSTEM_DISK=local` for queued CSV imports, which require a local file path.
2. Build and boot: `docker compose -f docker-compose.prod.yml up -d --build`
3. Migrate and index: `docker compose -f docker-compose.prod.yml exec app php artisan migrate --force` then `scout:sync-index-settings` and `scout:import "App\Models\Project"`.
4. Terminate TLS in front (Caddy / Nginx / Cloudflare), proxying HTTPS and WSS to port 80. The included Nginx config proxies `/app` and `/apps` to Reverb. Configure `VITE_REVERB_*` for the browser-facing host, port and scheme; these values are read at runtime from Laravel's configuration.
5. The `scheduler` service runs Laravel's cron schedule (`routes/console.php`), covering task-lease reclamation, Horizon snapshots, IIIF/museum delta syncs, citable outbox snapshots, orphaned artifact pruning, and daily `citsci:backup-db` backups.

Production Compose stores `storage/app` and `storage/logs` in named volumes shared
by the application, Horizon, Reverb, and scheduler. Nginx mounts application
storage read-only and serves only `storage/app/public` at `/storage/`; private
files and imports are not publicly served. Framework caches remain local to each
container. Back up these volumes separately from PostgreSQL and any object
storage, and do not use `docker compose down -v` unless you intend to delete
all named volumes. The volumes are local to one Docker host; multi-host
deployments need appropriately shared storage. If changing an existing
`FILESYSTEM_DISK` to `local`, preserve and migrate any pending imports from the
old disk before restarting workers.

**Upgrading an existing installation:** before recreating any container, stop
traffic and workers and back up `storage/app` and `storage/logs` from each
existing app, Horizon, Reverb, and scheduler container. Older images used
separate container filesystems, so inspect and merge their files into staging
directories, resolving conflicts explicitly. Also back up PostgreSQL and object
storage. Build the new images, start only the app service, and verify that the
new storage volumes do not already contain data you would overwrite. Copy the
merged application and log files into the app container's corresponding
`storage/app` and `storage/logs` directories, then set their ownership to
`www-data:www-data` inside the container. Verify files and permissions before
running migrations and restarting the other services and traffic. Retain the
original backups until the deployment has been checked.

CI runs on every push / PR via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### Deploying to Microsoft Azure

MicroPasts CitSci ships with Azure-ready configuration for **Azure Blob Storage** (`config/filesystems.php`), **Microsoft Entra ID (Azure AD)** OAuth (`config/services.php` + `/auth/azure/redirect`), and a full environment template in [`.env.azure.example`](.env.azure.example).

#### Recommended Azure Architecture

| Platform Component | Azure Service | Notes |
| :--- | :--- | :--- |
| **Web (`app` + `nginx`), `horizon`, `scheduler`, `reverb`** | **Azure Container Apps** (or App Service / AKS) | Build once from `Dockerfile.prod`, push to **Azure Container Registry (ACR)**, and run 4 Container Apps with different commands (`php-fpm`+nginx, `php artisan horizon`, `php artisan schedule:work`, `php artisan reverb:start`). |
| **PostgreSQL 17 + PostGIS 3.5** | **Azure Database for PostgreSQL – Flexible Server** | Enable the `postgis` extension in *Server Parameters → `azure.extensions`* and set `DB_SSLMODE=require`. |
| **Redis (Cache & Horizon Queues)** | **Azure Cache for Redis** | Connect over TLS (`REDIS_SCHEME=tls`, port `6380`). Use two instances (or separate DBs) to isolate cache LRU from non-evicting Horizon queues. |
| **Avatars, Logos & DB Backups** | **Azure Blob Storage** | Install `azure-oss/storage-blob-laravel`, set `FILESYSTEM_DISK=azure`, `AVATAR_DISK=azure`, `BACKUP_DISK=azure`, and provide `AZURE_STORAGE_CONNECTION_STRING` + `AZURE_STORAGE_CONTAINER`. |
| **Search** | **Meilisearch** | Run as an internal Container App backed by an Azure Files volume, or connect to Meilisearch Cloud. |
| **Transactional Email** | **Azure Communication Services (SMTP)** | Configure `MAIL_HOST=smtp.azurecomm.net` (`587`, TLS) for password resets and project invitations. |
| **Institutional SSO (Optional)** | **Microsoft Entra ID (Azure AD)** | Install `socialiteproviders/microsoft-azure`, register an App Registration with redirect URI `https://<your-domain>/auth/azure/callback`, and set `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, and `AZURE_TENANT_ID`. |

#### Step-by-Step Azure Setup

1. **Install optional Azure Composer packages** (if using Azure Blob Storage and/or Entra ID SSO):
   ```bash
   composer require azure-oss/storage-blob-laravel
   composer require socialiteproviders/microsoft-azure
   ```
   For Entra ID, register the Socialite listener in `AppServiceProvider::boot()` per the `socialiteproviders/microsoft-azure` docs:
   ```php
   \Illuminate\Support\Facades\Event::listen(function (\SocialiteProviders\Manager\SocialiteWasCalled $event) {
       $event->extendSocialite('azure', \SocialiteProviders\Azure\Provider::class);
   });
   ```
2. **Provision PostgreSQL Flexible Server + PostGIS** and enable PostGIS on your database:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
3. **Configure environment secrets** by copying [`.env.azure.example`](.env.azure.example) into Azure Key Vault / Container App secrets.
4. **Build and push the production image to ACR**:
   ```bash
   az acr build --registry <your-acr> --image micropasts-citsci:latest --file Dockerfile.prod .
   ```
5. **Run first-time migrations, search setup, and admin bootstrap** against the deployed web container:
   ```bash
   php artisan migrate --force
   php artisan scout:sync-index-settings
   php artisan citsci:install
   ```
6. **Configure TLS & WebSockets**:
   - **HTTPS Ingress**: On the `web` Container App, enable **External Ingress** (target port `80`), bind your custom domain, and attach an **Azure-managed TLS certificate** (which terminates HTTPS on port `443`).
   - **Reverb Container App**: On the `reverb` Container App, enable **Internal Ingress** on target port `8081` (running `php artisan reverb:start --host=0.0.0.0 --port=8081`).
   - **WebSocket Routing (`/app/*`)**: Proxy `/app` from your `web` Nginx config (or Azure Application Gateway / Front Door path-based routing) to the internal `reverb` Container App FQDN on port `8081` with WebSocket upgrade headers (`proxy_http_version 1.1`, `Upgrade $http_upgrade`, `Connection "Upgrade"`).
   - **Frontend & Backend Env Vars**: Point `REVERB_HOST`, `REVERB_PORT` and `REVERB_SCHEME` to an address reachable by Laravel. Set `VITE_REVERB_HOST=<your-domain>`, `VITE_REVERB_PORT=443` and `VITE_REVERB_SCHEME=https` so browsers connect through the TLS ingress.

See [`themes/README.md`](themes/README.md) for creating custom institutional themes.

---

## Linux Webserver Setup (Nginx + PHP 8.4-FPM)

If you are deploying directly on a Linux server (Ubuntu/Debian) without Docker:

1. **System packages**: Install `nginx`, `php8.4-fpm` (with `pgsql`, `redis`, `mbstring`, `xml`, `curl`, `zip`, `gd`, `intl`, `bcmath`), `postgresql` + `postgis`, `redis-server`, `nodejs` (20+), `composer`, and `supervisor`.
2. **Nginx virtual host** (`/etc/nginx/sites-available/micropasts`):
   ```nginx
   server {
       listen 80;
       server_name your-domain.example;
       root /var/www/micropasts/public;
       index index.php;

       client_max_body_size 50M;

       location / {
           try_files $uri $uri/ /index.php?$query_string;
       }

       # Reverb WebSockets
       location /app {
           proxy_pass http://127.0.0.1:8081;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "Upgrade";
           proxy_set_header Host $host;
       }

       location ~ \.php$ {
           fastcgi_pass unix:/run/php/php8.4-fpm.sock;
           fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
           include fastcgi_params;
       }

       location ~ /\.(?!well-known).* {
           deny all;
       }
   }
   ```
   Enable the site, test, and add TLS with Certbot:
   ```bash
   sudo ln -s /etc/nginx/sites-available/micropasts /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d your-domain.example
   ```
3. **Background workers & scheduler**:
   - Run `php artisan horizon` and `php artisan reverb:start` under **Supervisor** (or `systemd`) so they restart automatically.
   - Add Laravel's scheduler to `crontab -e` (as the `www-data` user):
     ```cron
     * * * * * cd /var/www/micropasts && php artisan schedule:run >> /dev/null 2>&1
     ```

---

## Updating Code on a Deployed Server

### Docker Compose (`docker-compose.prod.yml`)

Back up and verify PostgreSQL, the application and log volumes, and any object
storage first. If upgrading from the old container-local storage setup, follow
the migration instructions in [Production Deployment](#production-deployment)
before recreating containers. Block traffic during the migration and deployment.

```bash
COMPOSE="docker compose -f docker-compose.prod.yml"

# Pull reviewed changes and build the PHP, frontend, and Nginx images
git fetch origin main
git pull --ff-only origin main
$COMPOSE build app nginx horizon reverb scheduler

# Stop workers, then migrate before allowing traffic onto the new release
$COMPOSE stop -t 660 horizon scheduler
$COMPOSE run --rm --no-deps app php artisan migrate --force --no-interaction
$COMPOSE up -d --no-deps app horizon reverb scheduler nginx
$COMPOSE ps
$COMPOSE exec -T app php artisan migrate:status --no-interaction
$COMPOSE logs --tail=100 app horizon reverb nginx
```

### Bare-Metal Linux (Nginx + PHP-FPM)
```bash
cd /var/www/micropasts
php artisan down
git pull origin main
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force
php artisan optimize
php artisan horizon:terminate
php artisan up
```
