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
| **Crowdsourcing Engine** | Headless Task Assignment & Leasing | Atomic Redis task-claim leases (`TaskClaimService`) backed by PostgreSQL state, replication/retirement (`n_answers`), timeouts, and cursor pagination. |
| **Consensus & Spatial** | Two-Tier Consensus Reducers | PostGIS `ST_ClusterDBSCAN` spatial clustering (`PostgisSpatialReducer`) on Horizon `critical` queue + optional stateless Python sidecar (`HttpPythonReducerClient`) with local fallback. |
| **2D / 3D Heritage Viewers** | Native MicroPasts React Ecosystem | `@micropasts/iiif-viewer@1.0.27` with native W3C `rectangle` / `polygon` / `point` annotation (`annotate`, `getAnnotations()`, `getAnnotationPage()`) and a `minimalControls` zoom/rotate mode (`IiifMinimalViewer`); Shadow DOM-isolated `@micropasts/glb-model-viewer` (W3C 3D annotations) & `@micropasts/splat-viewer`. |
| **Adaptive Forms & Maps** | Visual Studio, Multi-Step Forms & Validation | Declarative JSON schema templates with drag-and-drop field reordering, collapsible `select`/`radio`/`multiselect` choice chips, visual `GeoMapPicker` centre/zoom/basemap settings, multi-step wizard tabs, and client + server-side required-field validation & anti-XSS sanitization. |
| **AI & HTR Pre-Enrichment** | Opt-In Per-Project Enrichment | `CompositePreEnricher` runs once per newly imported task in Horizon: opt-in **Gemini Vision HTR** (`ocr_draft`), **Gemini Vision Archival Caption & Tags**, or external HTR/CV webhooks (Transkribus / eScriptorium / Python). |
| **Project Governance** | Visibility, Invitations & Co-Creators | `public`, `unlisted`, `invite_only` (email allowlist), and `draft` modes; shared ownership via `project_collaborators`; Markdown descriptions & goals; per-project Driver.js tour builder; safe uploaded project logos; paginated **Tasks & Data** JSON inspector. |
| **QA & Consensus Review** | Curator Review Console | `/projects/{slug}/qa` compares volunteer runs side-by-side, lets owners/co-creators/moderators edit consensus JSON, approve, and mark tasks complete. |
| **Education** | Classrooms & Service-Learning | `/classrooms` cohorts with 8-character join codes, per-student progress against a target task count, and participation CSV export. |
| **Discovery & Search** | Meilisearch via Laravel Scout | `/discover` and `GET /api/v1/discover` provide typo-tolerant search with `template` / `license` facets over public projects only (drafts are never indexed), with automatic PostgreSQL fallback. |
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
docker compose exec app php artisan migrate
docker compose exec app php artisan storage:link
docker compose exec app php artisan scout:sync-index-settings

# 4. Build frontend assets
docker compose run --rm node npm run build
rm -f public/hot
```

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

Run the full PHPUnit suite (44 tests covering unit services and feature workflows) against PostgreSQL inside Docker:

```bash
docker compose exec -T -e DB_CONNECTION=pgsql -e DB_DATABASE=pybossa app php artisan test --compact
```

| Test File | Scope |
| :--- | :--- |
| `tests/Unit/TaskClaimServiceTest.php` | Atomic task-claim leases, concurrent-claimer blocking, and lease release. |
| `tests/Unit/QueuesAndI18nTest.php` | Horizon queue guardrails, job uniqueness, and i18n locale fallback. |
| `tests/Feature/CrowdsourcingWorkflowTest.php` | Volunteer task assignment (`newtask`), `taskruns` submission, `userprogress`, `n_answers` retirement, and task comments. |
| `tests/Feature/DataOutAndQaReviewTest.php` | Privacy-safe W3C `annotations.jsonld`, `tasks.json`, `task_runs.json`, `consensus-geojson`, `citation.json`, and QA Review RBAC/approval. |
| `tests/Feature/ExternalLookupTest.php` | GeoNames & Historic England NHLE proxy validation, normalization, grade mapping, deduplication, and caching. |
| `tests/Feature/ClassroomAndCommunityTest.php` | Classrooms, 8-character join codes, CSV export, leaderboard/analytics, and OpenBadges 2.0 issuer JSON-LD. |
| `tests/Feature/ProductionHardeningTest.php` | Auth/MFA challenge & admin revocation, co-creator RBAC, audited exports, and task-run validation & XSS stripping. |
| `tests/Feature/MeilisearchDiscoveryTest.php` | Live Meilisearch typo-tolerant discovery and facets. |
| `tests/Feature/InstanceSetupTest.php` | First-run `/setup` wizard and `citsci:install` lockouts. |
| `tests/Feature/ProjectSurveyTest.php` | Per-project demographic survey triggers and exports. |
| `tests/Feature/TemplateDiscoveryTest.php` | Presenter template auto-discovery and admin governance. |
| `tests/Feature/AdminImpersonationTest.php` | Admin user impersonation start/leave flow and audit logging. |
| `tests/Feature/AzureConfigurationTest.php` | Azure Blob Storage disk, Entra ID OAuth config, and unconfigured redirect handling. |
| `tests/Feature/BadgeAwardEmailTest.php` | Badge award email opt-out default, opt-in/out toggling, and localized email delivery. |
| `tests/Feature/BetaInviteTest.php` | Invite-only registration, invite management, `ClosedBetaHome` guest restriction, invite requests, and curator/admin project creation. |
| `tests/Feature/MailingListGdprTest.php` | GDPR marketing opt-in at registration, opt-out default, and Mailchimp double opt-in/unsubscribe sync. |
| `tests/Feature/ProjectResetTestRunsTest.php` | Owner draft-project testing and clearing test task runs (with stranger access blocked). |
| `tests/Feature/ProjectShareCardTest.php` | Public project share card and QR SVG download, plus owner/admin restriction on drafts. |
| `tests/Feature/PulseAccessTest.php` | Admin-only access control for Laravel Pulse. |
| `tests/Feature/ReverbBroadcastTest.php` | `BroadcastCampaignProgressJob` and `CampaignProgressUpdated` Reverb channel/payload assertions. |
| `tests/Feature/SiteSettingsAndMaintenanceTest.php` | Global announcement, beta banner, maintenance mode, and per-project announcements. |

#### Browser End-to-End Suite (Playwright)

Requires Node.js 20+ and the application running at `http://localhost:8080` (or set `E2E_BASE_URL`):

```bash
npx playwright install chromium
npm run test:e2e
```

Covers public page rendering without JS errors (`/`, `/discover`, `/docs`, `/leaderboard`), user registration → dashboard → security settings → classrooms navigation, and `/api/v1/templates` + OpenBadges API checks (`tests/e2e/smoke.spec.ts`). Both PHPUnit and Playwright E2E run automatically in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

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

# Laravel Reverb WebSockets (use REVERB_HOST=reverb inside Docker, localhost for local php artisan reverb:start --port=8081)
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=micropasts
REVERB_APP_KEY=micropasts-key
REVERB_APP_SECRET=micropasts-secret
REVERB_HOST=localhost
REVERB_PORT=8081
REVERB_SCHEME=http

VITE_REVERB_APP_KEY="${REVERB_APP_KEY}"
VITE_REVERB_HOST=localhost
VITE_REVERB_PORT="${REVERB_PORT}"
VITE_REVERB_SCHEME="${REVERB_SCHEME}"
```

---

## Production Deployment

1. Copy [`.env.production.example`](.env.production.example) to `.env` and fill in strong DB / Meilisearch / Reverb secrets, S3 or R2 credentials (`FILESYSTEM_DISK`, `AVATAR_DISK`, `BACKUP_DISK=s3`), a transactional mailer (e.g. `RESEND_API_KEY`), and any OAuth / Gemini / Flickr keys.
2. Build and boot: `docker compose -f docker-compose.prod.yml up -d --build`
3. Migrate and index: `docker compose -f docker-compose.prod.yml exec app php artisan migrate --force` then `scout:sync-index-settings` and `scout:import "App\Models\Project"`.
4. Terminate TLS in front (Caddy / Nginx / Cloudflare), proxying HTTPS → port 80 and WSS → 8081 for Reverb.
5. The `scheduler` service runs Laravel's cron schedule (`routes/console.php`), covering task-lease reclamation, Horizon snapshots, IIIF/museum delta syncs, citable outbox snapshots, orphaned artifact pruning, and daily `citsci:backup-db` backups.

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
   - **Frontend & Backend Env Vars**: Set `REVERBruntime vars) so browsers connect over `wss://<your-domain>/app/...` through the TLS ingress.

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

       client_max_body_size 50M;_HOST=<your-domain>`, `REVERB_PORT=443`, `REVERB_SCHEME=https` (and the matching `VITE_REVERB_*` build/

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
```bash
git pull origin main
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec app php artisan migrate --force
docker compose -f docker-compose.prod.yml exec app php artisan optimize
docker compose -f docker-compose.prod.yml exec app php artisan horizon:terminate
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
