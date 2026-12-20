# MicroPasts CitSci

**MicroPasts CitSci** is an open-source citizen science, crowdsourcing, and open-heritage data publishing platform built with **Laravel 13**, **PHP 8.4**, **PostgreSQL + PostGIS**, **Inertia.js**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

It connects museum APIs, IIIF manifests, Linked Art JSON-LD, 3D photogrammetry models, Gaussian splats, natural history specimens, medical histology slides, and aerial archaeology imagery with volunteers, classrooms, and scholarly researchers.

> **Inspired by PyBossa**
> MicroPasts CitSci is a ground-up modern platform. Its core crowdsourcing workflow envelope (`Project → Task → TaskRun → Result`) and legacy project import adapter are gratefully inspired by [PyBossa](https://pybossa.com) by Scifabric.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Platform Capabilities](#platform-capabilities)
  - [Open Badges](#open-badges)
- [Trust Boundaries](#trust-boundaries)
- [Built-in Presenter Templates](#built-in-presenter-templates)
  - [Configurable Presenter Studio Fields (`AdaptiveFormPresenter`)](#configurable-presenter-studio-fields-adaptiveformpresenter)
  - [Creating a New Presenter Template (Preset)](#creating-a-new-presenter-template-preset)
- [Zero-Script Task Ingestion ("Task Factory")](#zero-script-task-ingestion-task-factory)
- [API & Standards-Native Data Out (`/api/v1`)](#api--standards-native-data-out-apiv1)
  - [Optional API demo sandbox](#optional-api-demo-sandbox)
  - [API rate limits and monitoring](#api-rate-limits-and-monitoring)
- [Jobs, Queues & Scheduling (Laravel Horizon)](#jobs-queues--scheduling-laravel-horizon)
- [Internationalisation (Interfaces & Projects)](#internationalisation-interfaces--projects)
- [Quick Start (Docker)](#quick-start-docker)
  - [Initial Instance Setup (Admin & Configuration)](#initial-instance-setup-admin--configuration)
  - [Testing password reset emails locally](#testing-password-reset-emails-locally)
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
        Museums["Museum & IIIF Sources\n(IIIF v2/v3, Change Discovery, V&A, AIC,\nCleveland, Met, Science Museum Group, Rijksmuseum,\nSmithsonian, Europeana, Linked Art)"]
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
| **Crowdsourcing Engine** | Headless Task Assignment & Leasing | Atomic Redis task-claim leases (`TaskClaimService`) backed by PostgreSQL state, replication/retirement (`n_answers`), timeouts, and cursor pagination. Tasks reach completion at their redundancy target without waiting for QA; a fully completed nonempty project displays a celebration and up to three tasks with submissions on its contribution page. Samples indicate whether a consensus has been QA-approved; individual submissions can still differ. Project access restrictions apply. |
| **Consensus & Spatial** | Two-Tier Consensus Reducers | PostGIS `ST_ClusterDBSCAN` spatial clustering (`PostgisSpatialReducer`) on Horizon `critical` queue + optional stateless Python sidecar (`HttpPythonReducerClient`) with local fallback. |
| **2D / 3D Heritage Viewers** | Native MicroPasts React Ecosystem | `@micropasts/iiif-viewer@1.0.27` with native W3C `rectangle` / `polygon` / `point` annotation (`annotate`, `getAnnotations()`, `getAnnotationPage()`) and a `minimalControls` zoom/rotate mode (`IiifMinimalViewer`); Shadow DOM-isolated `@micropasts/glb-model-viewer` (W3C 3D annotations) & `@micropasts/splat-viewer`. |
| **Adaptive Forms & Maps** | Visual Studio, Multi-Step Forms & Validation | Declarative JSON schema templates with drag-and-drop field reordering, collapsible `select`/`radio`/`multiselect` choice chips, visual `GeoMapPicker` centre/zoom/basemap settings, multi-step wizard tabs, and client + server-side required-field validation & anti-XSS sanitization. |
| **AI & HTR Pre-Enrichment** | Opt-In Per-Project Enrichment | `CompositePreEnricher` supports **Gemini Vision HTR** (`ocr_draft`), archival captions and tags, and external HTR/CV webhooks; see [Trust Boundaries](#trust-boundaries). |
| **Project Governance** | Visibility, Invitations & Co-Creators | `public`, `unlisted`, `invite_only` (email allowlist), and `draft` modes; shared ownership via `project_collaborators`; Markdown descriptions & goals; per-project Driver.js tour builder; safe uploaded project logos; paginated **Tasks & Data** JSON inspector. |
| **QA & Consensus Review** | Curator Review Console | `/projects/{slug}/qa` compares volunteer runs side-by-side, lets owners/co-creators/moderators edit consensus JSON, approve, and mark tasks complete. |
| **Education** | Classrooms & Service-Learning | `/classrooms` cohorts with 8-character join codes, per-student progress against a target task count, and participation CSV export. |
| **Discovery & Search** | Meilisearch via Laravel Scout | `/discover` and `GET /api/v1/discover` provide typo-tolerant search with `template` / `license` facets over public projects only (drafts are never indexed), with automatic PostgreSQL fallback. Discover cards show task completion; the template filter includes administrator-enabled templates used by public projects. |
| **Task Search** | Optional per-project task selection | Owners can enable task search in Project Settings. Contributors can search the `title`, `description`, `place`, and `text` task metadata fields, then select an incomplete task they have not already answered. Search uses the database directly; opening a result rechecks availability and its claim. Only enable it when these fields are suitable for contributors to see. |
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

### Open Badges

The public catalogue at `/badges` shows, for signed-in users,
their earned badges and verification links. Administrators can use **Admin →
Badges** to add the built-in starter badges, create or edit badge definitions,
and award any badge to an existing user by email. Images can be local paths or
HTTP(S) URLs. Slugs cannot be changed after creation because verification links
depend on them. Editing badge details changes what existing hosted assertions
reference; it does not revoke existing awards. The catalogue is not linked from
the main navigation. Earned badges also appear on eligible public profiles and
the leaderboard. Users can opt in to badge award emails in **Security &
Multi-Factor Authentication**.

Administrators can add translations for badge names, descriptions and criteria
in any supported language. Built-in badge text has translations in English,
Spanish, French, German, Italian, Greek and Arabic. Empty translation fields fall
back to the built-in translation when the original text matches, or to the
badge's original text. Badge pages and award emails use the viewer's or
recipient's language; hosted Open Badges verification retains the original
badge text. Rolling back the badge translation migration deletes saved translations.

Automatic badges use a positive threshold and are checked when a user next
contributes. Administrators can count all contributions, contributions in a
template category or selected templates, or distinct templates or categories.
The starter Geographer badge requires 25 Geography & Maps contributions;
Polymath requires contributions using five different templates. Template-based
rules count only submissions made after the tracking migration and application
update, using the template and category recorded at submission time. Earlier
and imported historical submissions have no template snapshot and do not count.
Manual and supporter badges are not awarded automatically.
Missing starter badges are also added on the next contribution without replacing
administrator changes; the admin action makes them visible immediately without
awarding them retroactively. **Add missing starter badges** appears only while
one or more starters are missing.

Deploy the new migration before using template-based badges. Rolling it back
removes the stored rule configuration and contribution snapshots.

In **Manage → Presenter Studio**, project managers can choose **Start a new
adaptive template**, add fields by type and configure the question, then enter a
name and an existing badge category under **Save as a reusable adaptive
template**. After saving, select the new template and choose **Save Presenter**
to apply it. The creator can reuse it in other projects they manage; it is not
included in the public template catalogue. Project-specific edits do not change
the saved template or past badge snapshots. Deploy the owner-template migration
before using this feature; rolling it back deletes saved templates.

---

## Trust Boundaries

- **Custom HTML:** `custom_html` executes project-supplied scripts in an iframe
  sandbox with `allow-scripts`, but without `allow-same-origin`. Scripts can
  access the task data provided to them and make network requests permitted by
  the browser. The parent accepts save and skip messages only from its current
  iframe. Application responses enforce same-origin framing, block plugins and
  restrict base URLs. This CSP intentionally does **not** restrict scripts or
  browser network access; restrict presenter authors and review their code.
- **External requests:** enrichment image downloads and webhooks, generic API,
  Linked Art and IIIF imports (including discovery polling) accept only public
  HTTP(S) addresses. DNS answers are checked and pinned for each request;
  proxies are bypassed and GET redirects are rechecked. HTTPS downgrades,
  cross-origin redirects with credentials, and webhook redirects are refused.
  Private or internal endpoints are not supported by these integrations.
  PHP cURL is required. Enrichment sends task data to the chosen provider;
  use HTTPS and trusted services. Other integrations and browser requests are
  not covered by this policy: enforce network egress controls at deployment.
- **Credentials:** new task-import, museum bulk/delta and Google import queue
  payloads are encrypted with `APP_KEY`, including in failed-job payloads.
  Keep old keys in `APP_PREVIOUS_KEYS` during key rotation until old jobs are
  processed.
  Existing queued jobs, failed records, backups and historical logs are not
  retroactively protected: review retention and rotate any exposed credentials.
  Import and enrichment errors avoid logging relevant credentials or upstream
  response bodies; validation does not flash API keys, auth headers or access
  tokens. Telescope omits outgoing HTTP entries and the affected job entries;
  Pulse groups outgoing requests by host rather than full URL. These measures
  are not universal secret redaction: restrict access to queues, sessions,
  logs, monitoring and backups, and keep server-wide secrets in protected
  environment configuration or a secret manager.

---

## Built-in Presenter Templates

| Template Key | Kind | Category | Highlights |
| :--- | :--- | :--- | :--- |
| `iiif_annotator` | `component` | Heritage & Archives | `@micropasts/iiif-viewer@1.0.27` 800px stage with native W3C rectangle, polygon & point tools, live captured-regions list, and full `AnnotationPage` submission. |
| `georeference` | `component` | Heritage & Archives | Match image pixels with geographic control points; preview IIIF image overlays with Allmaps, save Allmaps map data, and download a IIIF Georeference Annotation. Ordinary images support control points without an overlay. |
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

For **Map Georeferencing**, supply `iiif_service` or `iiif_info_json`, an `image_url`, or a IIIF `manifest_url` with `canvas_id` (or 1-based `canvas_index` for multi-page manifests). IIIF resources must permit browser cross-origin access. Volunteers pair at least three non-collinear image pixels with WGS84 longitude/latitude coordinates. IIIF tasks preview an Allmaps overlay with a full-image mask and first-order polynomial transformation; the IIIF Georeference Annotation can be downloaded before submission. Ordinary images support point collection but not the Allmaps overlay or IIIF annotation.

Submissions store `image`, `control_points`, and, for IIIF images, `georeferenced_map` in the Allmaps format. Use `generateAnnotation(georeferenced_map)` from `@allmaps/annotation` to recreate the IIIF annotation. Results are saved in this application, not published to Allmaps. The reference map requests OpenStreetMap tiles, and place searches use the application's place lookup.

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
| **Museum APIs** | V&A, Art Institute of Chicago, Cleveland Museum of Art, The Metropolitan Museum of Art, Science Museum Group, Rijksmuseum, Smithsonian, Europeana | Rate-limited Horizon jobs with `source_uri` deduplication and license preservation. |
| **Historic England NHLE** | Listed buildings, scheduled monuments, parks and gardens, battlefields, protected wrecks and World Heritage sites | Search by name, list-entry number or grid reference, or select an area by coordinates, map rectangle or place name. Place areas can use a bounding rectangle or an available exact boundary. |
| **IIIF Presentation** | IIIF v2 & v3 Manifests / Collections | Extracts canvas metadata and loads tiles directly from institutional IIIF CDNs. |
| **IIIF Change Discovery** | Activity Streams `OrderedCollection` | Incremental sync of updated institutional manifests. |
| **Linked Art** | Single URL or batch JSON-LD folder upload | Parses CIDOC-CRM / Linked Art object records into tasks. |
| **Structured Files & Lists** | CSV, JSON, Google Sheets, Image URL Lists, Generic JSON API | Instant browser upload or URL ingestion with optional `TaskPreEnricher` hook. |

Every import form has a configurable maximum record count. The default is
`IMPORT_MAX_RECORDS` (500) and the hard safety ceiling is 100,000. This cap
applies independently of provider pagination, so import-all flows cannot run
without a stopping condition.

Queued CSV, JSON, and Linked Art file imports are staged on `IMPORTS_DISK`.
This defaults to `FILESYSTEM_DISK` for backwards-compatible local deployments.
Configure a shared S3/R2/Blob-compatible disk in multi-node environments;
workers stream staged CSV data and do not require a shared local volume or a
filesystem path. Completed imports delete their staged file. Abandoned files
under `imports/` are pruned by `citsci:prune-orphaned-artifacts` using its
configured retention window.

CSV, JSON, and Linked Art imports can optionally map source values into
`tasks.info` with a JSON object such as
`{"title":"record.name","description":"notes","accession_number":"id"}`.
Provide a separate image dot path, for example `media.large.url`, when the
upstream image is not exposed as `image_url`. Mapped values are additive for
Linked Art, preserving normalized title, source, classification, and image
fields. For CSV and JSON, a nonempty map selects only the named target fields.
IIIF v2/v3 imports preserve manifest and canvas metadata, including
descriptions, summaries, rights, attribution, provider/homepage/related links,
and normalized `label`/`value` metadata pairs.
| **Flickr / Flickr Commons** | Album / photoset URL or Commons search | Per-user API key supplied at import time, or `FLICKR_API_KEY`; queued job payloads can retain supplied keys. |
| **Legacy Import** | `LegacyMicroPastsProjectAdapter` | Imports legacy PyBossa / MicroPasts `project.json` + `tasks.json` bundles. |

Museum searches show results in pages of up to 10. Select or deselect records and approve the selection to queue only those records and advance to the next page. Alternatively, **Import all matches** searches every page in bounded background jobs, while preserving unchecked exclusions. Both options share the configured hard limit of up to 500 records for the current search; navigation alone does not import anything. The provider's search-match total, when available, includes records that may not be importable; it is not an importable-record count. Re-imports skip existing `source_uri` values, and search results may change between pages. Preview approval requires a non-cookie session driver and a shared cache store that supports atomic locks. Bulk-import failures appear in Horizon and can be retried.

Select **Custom public JSON API** to provide an endpoint URL template containing
`{query}`, `{page}`, and `{limit}` placeholders. Configure `items_path` and
optional `total_path` in dot notation. The task-info field map is a JSON object
such as `{"title":"name","image_url":"media.0.url","source_uri":"links.self"}`:
the keys become fields in `tasks.info`, and the values read dot paths from each
upstream record. Authentication headers are supported and queued with job
encryption. Custom endpoints are use-at-your-own-risk integrations: the
operator is responsible for API terms, rate limits and field semantics. Only
public HTTP(S) destinations are accepted; SSRF checks, DNS pinning and
cross-origin credential redirects remain enforced.

The Met connector needs no API key. It imports public-domain objects with images under CC0, preserving the Met object link and available credit line. Its shared request limiter requires a cache store shared across application instances.

The Science Museum Group connector needs no API key. It imports image-bearing objects with identified Creative Commons licences, including non-commercial and share-alike terms; ensure the project and any reuse comply with the licence displayed on each task. Images without a supported licence, a usable image URL or required credit are skipped, as are no-derivatives images.

The NHLE importer can search one layer or all layers, paging through all matching listings in bounded queue jobs without a fixed import limit. Large searches may take time; failed page jobs appear in Horizon and can be retried. Re-imports skip entries already in the project using their Historic England URL. Each task contains the name, category, list-entry number, grade and grid reference where available, plus the source URL and Open Government Licence attribution; the source does not provide images. Adaptive forms display this information and link to the original listing. Area searches include listings whose mapped geometry intersects the selected area. As with other offset-paginated sources, listings changing during an import can affect its results; re-run the import to pick up changes.

For a drawn or manually entered bounding box, the map queries Historic England's ArcGIS service directly from the browser and shows matching locations for the selected layer. Polygon dots represent centroids, which may fall outside the box. The preview shows up to 2,000 features and warns if truncated; this does not limit the import.

Place search uses public [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) with caching, a shared request limit and OpenStreetMap attribution. Configure `NOMINATIM_URL` to switch to a compatible service without changing code. The cache store must be shared between application instances for the limit to apply across them. Select a search result explicitly; exact boundaries are available only for places with polygon geometry.

### Finding tasks to contribute to

In **Manage → Project Settings**, enable **Allow contributors to search
incomplete tasks** and save the settings. On the contribution page, **Find a
task** searches the task's `title`, `description`, `place`, and `text` metadata
using the database, not Meilisearch. Only enable it when those fields are
appropriate to show contributors. Results are paginated and exclude completed
tasks and tasks already answered by that contributor. Project visibility,
invitations, and anonymous-contributor rules still apply. Opening a result
rechecks its eligibility and claim; another contributor may have claimed it
since the search. Switching tasks discards unsaved answers after confirmation.

### Honeypot calibration tasks

Owners, collaborators, and administrators can promote a QA-approved task from
`/projects/{slug}/qa`. Its approved consensus becomes an internal gold payload,
and the curator selects an exact-fields or text-similarity scorer plus
`ongoing` or `training` mode. Spatial scorer contracts are reserved for later
W3C region-IoU and geodesic-distance implementations.

In **Manage → Project Settings**, configure `honeypots.enabled`,
`honeypots.initial_window`, `honeypots.ongoing_rate`, and
`honeypots.max_per_user`. Honeypots are assigned through the normal claim API
without a visual or JSON distinction. Calibration runs do not retire tasks,
contribute to consensus, badges, completion, or public exports. They update a
per-project, per-template-category EWMA reliability score for curator review;
that score is a soft signal only. Training-mode submissions may show the
reference after submission, while ongoing mode remains silent.

Deploy the calibration migrations before enabling this feature:

```sh
php artisan migrate --force
```

The migrations add the isolated `task_calibrations`,
`contributor_reliabilities`, and task-run scoring columns. Gold metadata is
never serialized on contributor task responses, task search, or public feeds.
Because `npm run build` regenerates `/install-guide/`, rebuild production
assets after changing this documentation.

### Migrating legacy task runs

Back up the target database first and run the database migrations. In **Admin → Imports**, use the separate task, task run, and mapping uploads; import the tasks before the task runs. Each upload checks the file's basic JSON shape. Files uploaded before this separation remain available under **Previously uploaded (unclassified)**; select them carefully. Alternatively, run these commands inside the app container (or omit `docker compose exec app` outside Docker):

```sh
docker compose exec app php artisan citsci:import-tasks my-project tasks.json
docker compose exec app php artisan citsci:import-task-runs my-project task_runs.json --task-map=task-map.json --user-map=user-map.json
```

Files can be absolute paths or paths relative to `storage/app/imports/` (admin uploads are stored in the `tasks/`, `task-runs/`, and `mappings/` subdirectories). The task run export must be a JSON array with `id`, `task_id`, `info`, and optionally `user_id`, `created_at` (or `created`), and `finish_time`. The optional mapping files are JSON objects mapping positive integer **source IDs** to **local IDs**, for example `{"123": 456}`. Upload them through the admin page before selecting them there.

Tasks imported with `citsci:import-tasks` retain their source IDs and can be matched automatically. For tasks imported previously or by another method, supply a task mapping; explicit mappings take precedence, must point to tasks in the target project, and every run must resolve to a task. The import fails atomically if a task cannot be resolved: import the corresponding source task first or add its source-to-local ID mapping, then retry. Only explicitly mapped users that still exist are associated with runs; unmapped, anonymous, or deleted users are imported anonymously. IP addresses are never imported.

Task and task run source IDs are unique **per target project**. Import only
one source project's ID namespace into each target project. Retrying a
task-run import skips previously imported run IDs rather than duplicating them,
while backfilling any missing presenter-template and badge-category snapshot
from the target project's current presenter configuration. Imported and
retry-reconciled runs participate in the same Open Badge evaluation as live
submissions. After import, referenced tasks that meet their redundancy target
dispatch `EvaluateTaskConsensusJob`, which runs consensus, retires the task,
creates the next configured QA stage when present, broadcasts progress, and syncs
the search index. Project statistics are refreshed after imports and backfills.
Rolling back the identifier migration discards the stored source IDs and
prevents safe retry detection.

---

## API & Standards-Native Data Out (`/api/v1`)

Explore the interactive Swagger UI at `/api-docs/`, download its
[OpenAPI specification](/api-docs/openapi.json), or import the generated
[Postman collection](/api-docs/postman.json). These static files are public and
are served directly by the web server, outside Laravel's authentication and
maintenance middleware. Swagger's **Try it out** uses a separate, optional
demo sandbox and is disabled when it is unavailable. The sandbox uses a public
shared demo account; all its data is public, disposable and reset daily. Never
submit real credentials or sensitive data. The downloaded OpenAPI specification,
Postman collection and direct `/api/v1` calls can target **live data**.

The source is `resources/api/openapi.json`; run `npm run docs:api` after editing
it, or use `npm run build` (also run during production Docker builds). Run
`npm run test:api-docs` to check route coverage and the generated collection.
Create a personal API token under **Security & Multi-Factor Authentication**.
It is shown once, inherits your API permissions, expires after 90 days, and can
be revoked there. Create a replacement if it is lost or expires; revoking a
token immediately stops applications using it. Suspended users cannot create or
use tokens. Pass it as `Authorization: Bearer <token>`; imports additionally
require project owner, collaborator, or administrator access. In Postman set the
collection's `baseUrl` and `bearerToken` variables; optional-auth requests
default to no authentication, so select Bearer Token when needed. Never commit
tokens to shared collections.
Run `php artisan migrate --force` as part of deployment before using tokens;
this creates the `personal_access_tokens` table.

Sanctum stateful browser sessions are also supported for live API clients. Their
cookie name depends on `APP_NAME` or `SESSION_COOKIE`, and writes require an
`X-XSRF-TOKEN` header. Swagger does not forward the live session or CSRF token:
it automatically uses the sandbox's public demo token.

### Optional API demo sandbox

The sandbox is separate from the live database, storage and queues. Its app and
worker are restricted to an internal Docker network; mail and broadcasting use
the log driver, and outbound integrations cannot reach external services.
Google imports and other external lookups therefore will not work. Uploaded
files are limited to 5 MiB. All visitors share the demo account and its API rate
limit, and can read or change demo data. Apply ingress rate limits and storage
quotas appropriate to a public service; a daily reset does not prevent abuse or
guarantee resource limits. Do not mount live volumes or add the sandbox app,
worker or database to live or externally routed networks.

From the application root, create a **new**, private sandbox environment file.
The no-clobber setting prevents replacing an existing file:

```sh
( umask 077; set -C; printf 'SANDBOX_APP_KEY=base64:%s\nSANDBOX_DB_PASSWORD=%s\n' \
    "$(openssl rand -base64 32)" "$(openssl rand -hex 32)" > .env.sandbox )
```

Keep `.env.sandbox` private and preserve it across restarts. It is ignored by
Git. Use distinct values from the live application's keys and database
credentials. Changing the database password requires updating the isolated
PostgreSQL database credentials too; changing the file alone is insufficient.

For the development Docker stack, after creating the application's `.env`:

```sh
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.yml -f docker-compose.sandbox.yml --profile sandbox \
  up -d --build nginx sandbox-gateway sandbox-worker sandbox-reset
```

For the production Docker stack:

```sh
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.prod.yml -f docker-compose.sandbox.yml --profile sandbox \
  up -d --build nginx sandbox-gateway sandbox-worker sandbox-reset
```

These commands rebuild and may recreate the main Nginx service. Deploy behind
your usual HTTPS reverse proxy. Reload `/api-docs/` and check for “Demo sandbox
ready.” The initializer migrates and seeds two offline demo projects and users;
it does not import live data. The sandbox database, local files and demo token
are reset at **00:00 UTC** each day while `sandbox-reset` is running. Requests
may fail briefly during reset. If the service was stopped at midnight, it resets
the sandbox when restarted. Monitor its logs and disk usage:

```sh
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.yml -f docker-compose.sandbox.yml --profile sandbox \
  logs --tail=100 sandbox-init sandbox-reset sandbox-worker
```

For production, substitute `docker-compose.prod.yml` for `docker-compose.yml`.
To reset the sandbox immediately, use the same Compose files and run:

```sh
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.yml -f docker-compose.sandbox.yml --profile sandbox \
  exec sandbox-reset php artisan sandbox:prepare --reset --no-interaction
```

The reset is destructive **to sandbox data** and rotates its public token.
Do not run a manual reset concurrently with the scheduled midnight reset.
If the sandbox is not enabled or fails, Swagger remains readable but interactive
requests are disabled; it never falls back to the live API.

### API rate limits and monitoring

All `/api/v1` routes share a per-minute limit: 120 requests per authenticated
user by default (across tokens and sessions), or 60 per guest IP. Administrators
can set a per-user limit from **Admin → Users** using a whole number from 1 to
100,000 requests per minute; save a blank value to restore the default. Lookup
and task-run endpoints also have a 60/minute limit, and survey submissions have
a 30/minute limit. These limits can be stricter than the account limit. A
rejected request returns HTTP 429 with a `Retry-After` header in seconds;
clients should wait before retrying. Use a shared cache such as Redis
across application instances. The default application trusts forwarded headers
from all proxies; restrict trusted proxies to your actual ingress and configure
it to overwrite client-supplied forwarding headers, or guest IP limits can be
spoofed. Configure this for your deployment in `bootstrap/app.php` and ingress.
Run `php artisan migrate --force` during deployment to add the user limit column.

The admin-only Pulse dashboard at `/pulse` shows API counts by user ID (or
guest), method, route template, and status, including 429 responses. It shows
the top 100 groups for the selected period; unmatched routes are grouped
together. Administrators can select **Export CSV** on the card to download all
groups for the selected period, not just the top 100. The columns are
`user_id`, `method`, `route`, `status`, and `count`; a blank `user_id` denotes
a guest. The export uses the current bucket data and may differ slightly from
the dashboard's cached display. The API
card stores aggregate buckets rather than individual request records; it does
not include actual URLs, query strings, headers, bodies, tokens, or guest IPs.
Its window is bucket-aligned and follows Pulse's selected period and retention
(`PULSE_STORAGE_KEEP`, seven days by default). `PULSE_ENABLED=false` disables recording;
`PULSE_API_REQUESTS_ENABLED=false` disables only this recorder. If using Redis
ingest, run `php artisan pulse:work` to write the queued measurements to storage.
Other independently enabled logs and monitoring tools have their own data and
retention policies.

| Endpoint | Format | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/templates` | JSON | Machine-readable catalogue of enabled built-in presenter templates and supported field types. An authenticated request additionally includes reusable adaptive templates created by that user; those private templates are excluded for guests and other users. |
| `GET /api/v1/discover` | JSON | Meilisearch-powered project discovery (`q`, `template`, `license`). |
| `GET /api/v1/lookups/geonames` | JSON | Cached proxy to GeoNames `searchJSON` (`q`, `country`, `featureClass`, `maxRows`) using `GEONAMES_USERNAME`. |
| `GET /api/v1/lookups/nhle` | JSON | Historic England NHLE lookup by List Entry # or name (uses local `public/data/nhle` shards when present, with ArcGIS FeatureServer fallback). |
| `GET /api/v1/lookups/places` | JSON | Cached, rate-limited Nominatim-compatible place search, with optional GeoJSON boundaries. |
| `GET /api/v1/projects/{slug}/newtask` | JSON | Assigns next available task with atomic Redis lease. |
| `GET /api/v1/projects/{slug}/task-search?q=...&page=1` | JSON | Searches eligible incomplete tasks in an opted-in project; `q` is 2–100 characters, with 12 results per page. |
| `POST /api/v1/projects/{slug}/task-search/{taskId}` | JSON | Claims and opens a selected task; returns HTTP 409 if no longer eligible or available. |
| `GET /api/v1/projects/{slug}/userprogress` | JSON | Returns contributor `done` / `total` task counts. |
| `POST /api/v1/taskruns` | JSON | Submits a task run (rate limited, sanitised, validated against required fields / option allowlists / geo bounds) and dispatches `EvaluateTaskConsensusJob` when redundancy is reached. The job runs consensus and configured QA-stage side effects. |
| `GET /api/v1/projects/{slug}/annotations.jsonld` | W3C JSON-LD | Pure W3C Web Annotation `AnnotationCollection` (privacy-safe, `user_ip` stripped). |
| `GET /api/v1/projects/{slug}/consensus-geojson` | GeoJSON | PostGIS spatial consensus clusters and georeferenced points. |
| `GET /api/v1/projects/{slug}/citation.json` | JSON | DataCite-ready citable dataset metadata with contributor attribution. |
| `GET /api/v1/openbadges/issuer.json` | OpenBadges 2.0 | Issuer profile, badge classes, and signed assertion endpoints. |

---

## Jobs, Queues & Scheduling (Laravel Horizon)

Background work is routed across **three isolated Horizon supervisors** (`config/horizon.php`) backed by a dedicated non-evicting AOF Redis connection (`queue`), while scheduler `withoutOverlapping()` locks live on the separate `cache` Redis DB:

The admin navigation links to Horizon when the `viewHorizon` gate allows access.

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

The static [installation guide](/install-guide/) is generated from this README
when frontend assets are built or the Vite development server starts. Run
`npm run build` after editing this README to refresh it; production Docker builds
include the generated pages. The guide is publicly served as static files,
outside Laravel authentication and maintenance middleware.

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
from macOS or Windows dependencies. After changing `package.json` or
`package-lock.json`, recreate the Node service with
`docker compose up -d --force-recreate node` and wait for Vite's ready message in
`docker compose logs node` before building. The service runs `npm ci` on startup;
`docker compose run --rm node npm run build` does not run that startup command and
can fail if the volume is stale. Do not delete the host's `node_modules` or lockfile.

For an existing Docker installation, update `.env` to use `REDIS_HOST=redis-cache`,
`REDIS_QUEUE_HOST=redis-queue`, `REDIS_QUEUE_PORT=6379`, and `REVERB_HOST=reverb`.
Keep `VITE_REVERB_HOST=localhost` for a browser on the Docker host. Clear cached
configuration with `docker compose exec app php artisan config:clear`, then
restart the app, Horizon, and Reverb with `docker compose restart app horizon reverb`.
Do not regenerate an existing `APP_KEY`.

After changing PHP application code in the bind-mounted Docker development
stack, reload Horizon so its long-running workers use the new code:
`docker compose exec horizon php artisan horizon:terminate`. In-flight jobs
finish before Horizon exits, and Docker restarts the service. Check
`docker compose exec horizon php artisan horizon:status` afterward.

When updating an existing installation for reusable adaptive templates, back up
the database and run `docker compose exec app php artisan migrate --no-interaction`
before using the new code. Do not regenerate the application key. Task search is
disabled until a project manager enables it and uses PostgreSQL directly; it
does not require a separate Meilisearch task index. Museum preview approvals
require a non-cookie session driver and shared cache with atomic locks.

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

### Testing password reset emails locally

The development `.env.example` uses `MAIL_MAILER=log`; it writes messages to the
application log instead of delivering email. With the default logging settings,
request a reset from `/forgot-password` for a test account, then inspect the
local log:

```bash
docker compose exec app tail -n 100 storage/logs/laravel.log
```

Open the reset link in a browser to choose a new password. The response is the
same whether or not an account exists, and reset links expire after 60 minutes
by default. Set `APP_URL` to the browser-accessible application URL. If mail or
logging settings change, clear cached configuration with
`docker compose exec app php artisan config:clear`. Logs can contain usable
reset links and other sensitive information; keep them private and use test
accounts. No SMTP capture service is included in the Docker stack; configure a
reachable SMTP service and `MAIL_MAILER=smtp` if actual mail delivery is needed.

### Development & Monitoring URLs
- **Application**: `http://localhost:8080`
- **Documentation & API Guide**: `http://localhost:8080/docs`
- **Interactive API reference**: `http://localhost:8080/api-docs/`
- **Open Badges catalogue**: `http://localhost:8080/badges`
- **Discover (Meilisearch)**: `http://localhost:8080/discover`
- **Classrooms**: `http://localhost:8080/classrooms`
- **Laravel Telescope / Horizon (admin only)**: `http://localhost:8080/telescope`, `http://localhost:8080/horizon`
- **API usage and CSV export (admin only)**: `http://localhost:8080/pulse`
- **Admin RBAC & Export Audit Console**: `http://localhost:8080/admin/users`
- **Admin badge management**: `http://localhost:8080/admin/badges`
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

docker compose exec -T postgres sh -c 'createdb -U "$POSTGRES_USER" micropasts_cit_sci_test' &&
docker compose exec -T -e APP_ENV=testing -e DB_CONNECTION=pgsql -e DB_HOST=postgres \
  -e DB_PORT=5432 -e DB_DATABASE=micropasts_cit_sci_test -e DB_URL= \
  -e SCOUT_DRIVER=collection -e CACHE_STORE=array -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array app php artisan migrate --force --no-interaction &&
docker compose exec -T -e DB_CONNECTION=pgsql -e DB_HOST=postgres -e DB_PORT=5432 \
  -e DB_DATABASE=micropasts_cit_sci_test -e DB_URL= -e SCOUT_DRIVER=collection \
  app php artisan test --compact
```

Only after confirming this is the disposable database you created, remove it:

```bash
docker compose exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" micropasts_cit_sci_test'
```

The collection driver skips tests requiring a live Meilisearch index. Those tests
need a separately configured Meilisearch instance and indexed demo fixtures.
Pass a test path or `--filter=...` to run a focused subset.

The test inventory lives in [`tests/Unit/`](tests/Unit/) and
[`tests/Feature/`](tests/Feature/); suite configuration is in [`phpunit.xml`](phpunit.xml).
Run `npm run test:install-guide` for the static guide generator tests.
Run `npm run test:api-docs` to validate the OpenAPI specification, route
coverage, and generated Postman collection.

Run the project-wide TypeScript check with:

```bash
npm run typecheck
```

`npm run build` runs this typecheck before generating documentation and
building Vite assets. The project configuration is in `tsconfig.json`, and its
`include` covers the full `resources/js` TypeScript/React source tree.

#### Browser End-to-End Suite (Playwright)

Requires Node.js 20+ and the application running at `http://localhost:8080` (or set `E2E_BASE_URL`):

```bash
npx playwright install chromium
npm run test:e2e
```

Covers public pages, registration and navigation, and API smoke checks. See
[`tests/e2e/`](tests/e2e/) and [`playwright.config.ts`](playwright.config.ts).
Both PHPUnit and Playwright E2E run in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).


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

1. Copy [`.env.production.example`](.env.production.example) to `.env` and fill in strong DB / Meilisearch / Reverb secrets, S3 or R2 credentials for `IMPORTS_DISK`, `AVATAR_DISK` and `BACKUP_DISK`, a transactional mailer (e.g. `RESEND_API_KEY`), and any OAuth / Gemini / Flickr keys. Set `IMPORTS_DISK` to shared object storage for stateless multi-node deployments; queued CSV, JSON and Linked Art uploads are read directly from that disk by any worker.
2. Build and boot: `docker compose -f docker-compose.prod.yml up -d --build`
3. Migrate and index: `docker compose -f docker-compose.prod.yml exec app php artisan migrate --force` then `scout:sync-index-settings` and `scout:import "App\Models\Project"`.
4. Terminate TLS in front (Caddy / Nginx / Cloudflare), proxying HTTPS and WSS to port 80. The included Nginx config proxies `/app` and `/apps` to Reverb. Configure `VITE_REVERB_*` for the browser-facing host, port and scheme; these values are read at runtime from Laravel's configuration.
5. The `scheduler` service runs Laravel's cron schedule (`routes/console.php`), covering task-lease reclamation, Horizon snapshots, IIIF/museum delta syncs, citable outbox snapshots, orphaned artifact pruning, and daily `citsci:backup-db` backups.

Production Compose stores `storage/app` and `storage/logs` in named volumes
shared by the application, Horizon, Reverb, and scheduler. Nginx mounts
application storage read-only and serves only `storage/app/public` at
`/storage/`; private files and imports are not publicly served. Framework caches
remain local to each container. Back up these volumes separately from
PostgreSQL and any object storage, and do not use `docker compose down -v`
unless you intend to delete all named volumes. The volumes are local to one
Docker host. For multi-host deployments, set `IMPORTS_DISK=s3` (or another
shared disk) so every worker reads the same staged uploads; keep local
`storage/app` only for node-local framework/stateful artifacts. If changing
an existing `IMPORTS_DISK`, migrate pending uploads from the old disk before
restarting workers.

### Migrating an existing production installation to persistent storage

These are **one-time** steps for the production Compose setup above on a
single Linux host. They require Bash, GNU `cp` and `diff`, Docker Compose, and
enough free disk space for all backups and the staged copy. Run them from the
application directory in the same shell; stop immediately if a command fails.
They assume the database is the Compose `postgres` service. Confirm its
`POSTGRES_DB` matches the database the app actually uses, including any `DB_URL`
override. If the database is external, use and verify that database's own backup
before proceeding. The updated code and Compose file must be present on the
server, but **do not recreate containers until their old files have been backed
up**.

1. **Prepare and stop writes.** Put the site into maintenance at your external
   proxy/load balancer and block any other direct writers. Confirm the four
   application containers and PostgreSQL exist; if a service is absent, locate
   and back up its actual container before proceeding. Keep `.env` and `APP_KEY`
   unchanged. The worker stop allows up to 660 seconds for running jobs.

   ```bash
   set -euo pipefail
   COMPOSE=(docker compose -f docker-compose.prod.yml)
   "${COMPOSE[@]}" ps -a
   "${COMPOSE[@]}" stop nginx
   "${COMPOSE[@]}" stop -t 660 horizon scheduler reverb
   "${COMPOSE[@]}" stop -t 660 app
   ```

2. **Back up the old containers and database.** This creates a private directory
   outside the checkout; record its printed path. Copy every service separately:
   older containers can have different files under the same name.

   ```bash
   umask 077
   BACKUP_DIR="$(mktemp -d "${HOME}/citsci-prevolume-XXXXXXXX")"
   printf 'Backup directory: %s\n' "$BACKUP_DIR"
   for service in app horizon reverb scheduler; do
     mkdir -p "$BACKUP_DIR/$service/app" "$BACKUP_DIR/$service/logs"
     "${COMPOSE[@]}" cp "$service:/var/www/html/storage/app/." "$BACKUP_DIR/$service/app/"
     "${COMPOSE[@]}" cp "$service:/var/www/html/storage/logs/." "$BACKUP_DIR/$service/logs/"
   done
   "${COMPOSE[@]}" exec -T postgres sh -c \
     'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP_DIR/postgres.dump"
   "${COMPOSE[@]}" exec -T postgres pg_restore --list < "$BACKUP_DIR/postgres.dump" > /dev/null
   ```

   The listing checks the archive is readable, not that it can be restored.
   Verify it by restoring to a **new disposable database** with enough free
   space. `createdb` must succeed; if it reports an existing database or the
   restore fails, stop and investigate rather than dropping anything.

   ```bash
   CHECK_DB="citsci_restore_check_$(date +%Y%m%d%H%M%S)_${RANDOM}"
   printf 'Disposable restore database: %s\n' "$CHECK_DB"
   "${COMPOSE[@]}" exec -T -e CHECK_DB="$CHECK_DB" postgres sh -c \
     'createdb -U "$POSTGRES_USER" "$CHECK_DB"'
   "${COMPOSE[@]}" exec -T -e CHECK_DB="$CHECK_DB" postgres sh -c \
     'pg_restore --exit-on-error --no-owner --no-acl -U "$POSTGRES_USER" -d "$CHECK_DB"' \
     < "$BACKUP_DIR/postgres.dump"
   "${COMPOSE[@]}" exec -T -e CHECK_DB="$CHECK_DB" postgres sh -c \
     'dropdb -U "$POSTGRES_USER" "$CHECK_DB"'
   ```

   Back up and verify any object-storage bucket separately. For S3, or an
   S3-compatible service with the AWS CLI configured on the server, for example:

   ```bash
   S3_BUCKET='replace-with-your-bucket-name'
   aws s3 sync "s3://$S3_BUCKET/" "$BACKUP_DIR/object-storage/"
   # For R2/MinIO instead, use this command with the actual endpoint:
   # aws --endpoint-url 'https://your-endpoint' s3 sync "s3://$S3_BUCKET/" "$BACKUP_DIR/object-storage/"
   ```

   This copies current objects, not object-version history. Verify the backup
   and use your provider's backup procedure for versions or other storage
   providers. Do not put credentials in the commands.

3. **Stage and review the merge.** The first copy of a path wins; later copies
   never overwrite it. Review *all* differences, including type and symlink
   differences, and resolve conflicts explicitly in the staged directories.
   For different versions of a settings file, select the correct version; for
   logs, preserve both under different names. The original copies remain in
   `$BACKUP_DIR`. Do not continue until every source file is accounted for.

   ```bash
   STAGE="$BACKUP_DIR/merged"
   mkdir -p "$STAGE/app/private" "$STAGE/app/public" "$STAGE/app/imports" "$STAGE/logs"
   for service in app horizon reverb scheduler; do
     cp -a -n "$BACKUP_DIR/$service/app/." "$STAGE/app/"
     cp -a -n "$BACKUP_DIR/$service/logs/." "$STAGE/logs/"
   done
   for service in app horizon reverb scheduler; do
     for area in app logs; do
       printf '\nDifferences: %s/%s versus merged/%s\n' "$service" "$area" "$area"
       status=0
       diff -qr --no-dereference "$BACKUP_DIR/$service/$area" "$STAGE/$area" || status=$?
       if [ "$status" -gt 1 ]; then
         echo 'Comparison failed; stop and investigate.' >&2
         exit "$status"
       fi
     done
   done
   ```

   `Only in` the merged directory can be expected when another service supplied
   a file. `Only in` a source directory, different file contents, or different
   file types or symlinks require investigation. To select a version deliberately,
   for example, replace the service and relative path below with the chosen
   settings file. This deliberately replaces the staged version, not the backup:

   ```bash
   SERVICE=app
   RELATIVE_PATH=private/citsci_instance.json
   test -f "$BACKUP_DIR/$SERVICE/app/$RELATIVE_PATH"
   cp -a "$BACKUP_DIR/$SERVICE/app/$RELATIVE_PATH" "$STAGE/app/$RELATIVE_PATH"
   ```

   To keep a conflicting log alongside the selected staged version, for example:

   ```bash
   test ! -e "$STAGE/logs/horizon-laravel.log"
   cp -a "$BACKUP_DIR/horizon/logs/laravel.log" "$STAGE/logs/horizon-laravel.log"
   ```

   Repeat for each conflict, preserving alternatives in the backup. A comparison
   against a source whose version was deliberately not selected will still show
   that difference; record the decision before continuing.

   If switching `FILESYSTEM_DISK` or `IMPORTS_DISK` from S3 to `local`, also merge any pending
   `imports/` from the bucket backup into `$STAGE/app/private/imports/` and
   review differences. For example, when that directory exists in the S3 backup:

   ```bash
   cp -a -n "$BACKUP_DIR/object-storage/imports/." "$STAGE/app/private/imports/"
   status=0
   diff -qr --no-dereference "$BACKUP_DIR/object-storage/imports" "$STAGE/app/private/imports" || status=$?
   if [ "$status" -gt 1 ]; then
     echo 'Comparison failed; stop and investigate.' >&2
     exit "$status"
   fi
   ```

   Resolve any differences as above. Change `FILESYSTEM_DISK` in the existing
   `.env` only after preserving all data that uses the old default disk; do not
   change `APP_KEY` or the separate `AVATAR_DISK` and `BACKUP_DISK` settings.

4. **Build and populate the new volumes.** Keep traffic and all workers stopped.
   Start only the new app container, then inspect the volumes:

   ```bash
   "${COMPOSE[@]}" build app nginx horizon reverb scheduler
   "${COMPOSE[@]}" up -d --no-deps app
   "${COMPOSE[@]}" exec -T app sh -c 'find storage/app storage/logs -mindepth 1 -print'
   ```

   On a fresh volume, only the empty `storage/app/private`, `storage/app/public`,
   and `storage/app/imports` directories should be present. **Stop if there are
   other entries:** the volumes may already contain data. Back it up and resolve
   the situation before copying; do not overwrite or delete it.

   Stop the app, copy the staged files, and copy them back to a separate
   directory to compare their contents and symlinks before changing ownership:

   ```bash
   "${COMPOSE[@]}" stop -t 660 app
   "${COMPOSE[@]}" cp "$STAGE/app/." app:/var/www/html/storage/app/
   "${COMPOSE[@]}" cp "$STAGE/logs/." app:/var/www/html/storage/logs/
   mkdir -p "$BACKUP_DIR/verify/app" "$BACKUP_DIR/verify/logs"
   "${COMPOSE[@]}" cp app:/var/www/html/storage/app/. "$BACKUP_DIR/verify/app/"
   "${COMPOSE[@]}" cp app:/var/www/html/storage/logs/. "$BACKUP_DIR/verify/logs/"
   diff -qr --no-dereference "$STAGE/app" "$BACKUP_DIR/verify/app"
   diff -qr --no-dereference "$STAGE/logs" "$BACKUP_DIR/verify/logs"
   "${COMPOSE[@]}" run --rm --no-deps --entrypoint sh app -c \
     'chown -R www-data:www-data storage/app storage/logs'
   "${COMPOSE[@]}" run --rm --no-deps --user www-data --entrypoint sh app -c \
     'test -w storage/app/private && test -w storage/app/public && test -w storage/app/imports && test -w storage/logs'
   ```

   Both comparisons must pass before continuing.

5. **Migrate and verify before reopening traffic.**

   ```bash
   "${COMPOSE[@]}" start app
   "${COMPOSE[@]}" exec -T app php artisan migrate --force --no-interaction
   "${COMPOSE[@]}" up -d --no-deps horizon reverb scheduler nginx
   "${COMPOSE[@]}" ps
   "${COMPOSE[@]}" exec -T app php artisan migrate:status --no-interaction
   "${COMPOSE[@]}" logs --tail=100 app horizon reverb nginx
   ```

   Check existing settings, imports and public images, submit a test contribution,
   and verify live updates and worker logs before reopening the proxy. Retain
   the backups until recovery has been tested. If any step fails, keep traffic
   blocked and the backups intact; investigate before retrying.

CI runs on every push / PR via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### Deploying to Microsoft Azure

MicroPasts CitSci ships with Azure-ready configuration for **Azure Blob Storage** (`config/filesystems.php`), **Microsoft Entra ID (Azure AD)** OAuth (`config/services.php` + `/auth/azure/redirect`), and a full environment template in [`.env.azure.example`](.env.azure.example).

#### Recommended Azure Architecture

| Platform Component | Azure Service | Notes |
| :--- | :--- | :--- |
| **Web (`app` + `nginx`), `horizon`, `scheduler`, `reverb`** | **Azure Container Apps** (or App Service / AKS) | Build once from `Dockerfile.prod`, push to **Azure Container Registry (ACR)**, and run 4 Container Apps with different commands (`php-fpm`+nginx, `php artisan horizon`, `php artisan schedule:work`, `php artisan reverb:start`). |
| **PostgreSQL 17 + PostGIS 3.5** | **Azure Database for PostgreSQL – Flexible Server** | Enable the `postgis` extension in *Server Parameters → `azure.extensions`* and set `DB_SSLMODE=require`. |
| **Redis (Cache & Horizon Queues)** | **Azure Cache for Redis** | Connect over TLS (`REDIS_SCHEME=tls`, port `6380`). Use two instances (or separate DBs) to isolate cache LRU from non-evicting Horizon queues. |
| **Avatars, Logos, Imports & DB Backups** | **Azure Blob Storage** | Install `azure-oss/storage-blob-laravel`, set `FILESYSTEM_DISK=azure`, `IMPORTS_DISK=azure`, `AVATAR_DISK=azure`, `BACKUP_DISK=azure`, and provide `AZURE_STORAGE_CONNECTION_STRING` + `AZURE_STORAGE_CONTAINER`. |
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
The owner-template migration is required for reusable adaptive templates; its
rollback deletes saved templates. Task search does not need a Meilisearch task
index.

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

## AI Assistance & Development

This project was developed using a collaborative workflow combining human software engineering with AI coding assistants — specifically Google Antigravity and GitHub Copilot. Antigravity and Claude prompts are included for when those models were employed.

While these tools assisted with code generation, refactoring, and boilerplate scaffolding, all architectural decisions, data integration, testing, and final code reviews were performed by the human maintainer(s).
