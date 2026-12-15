# MicroPasts CitSci

**MicroPasts CitSci** is an open-source citizen science, crowdsourcing, and open-heritage data publishing platform built with **Laravel 13**, **PHP 8.4**, **PostgreSQL + PostGIS**, **Inertia.js**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

It connects museum APIs, IIIF manifests, Linked Art JSON-LD, 3D photogrammetry models, Gaussian splats, natural history specimens, medical histology slides, and aerial archaeology imagery with volunteers, classrooms, and scholarly researchers.

> **Inspired by PyBossa**
> MicroPasts CitSci is a ground-up modern platform. Its core crowdsourcing workflow envelope (`Project → Task → TaskRun → Result`) and legacy project import adapter are gratefully inspired by [PyBossa](https://pybossa.com) by Scifabric.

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
        Meili["Meilisearch\n(Laravel Scout Faceted & Geo Discovery)"]
    end

    subgraph External["External Heritage & OAuth Integrations"]
        Museums["Museum & IIIF Sources\n(IIIF v2/v3, Change Discovery, V&A, AIC,\nCleveland, Rijksmuseum, Smithsonian, Europeana, Linked Art)"]
        OAuth["OAuth Providers\n(GitHub, Google)"]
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
    Web --> OAuth
```

---

## Platform Capabilities

| Domain | Capability | Implementation Details |
| :--- | :--- | :--- |
| **Crowdsourcing Engine** | Headless Task Assignment & Leasing | Atomic Redis task-claim leases (`TaskClaimService`) backed by PostgreSQL state, replication/retirement (`n_answers`), timeouts, and cursor pagination. |
| **Consensus & Spatial** | Two-Tier Consensus Reducers | PostGIS `ST_ClusterDBSCAN` spatial clustering (`PostgisSpatialReducer`) on Horizon `critical` queue + optional stateless Python sidecar (`HttpPythonReducerClient`) with local fallback. |
| **2D / 3D Heritage Viewers** | Native MicroPasts React Ecosystem | `@micropasts/iiif-viewer` (light DOM, 800px stage, W3C region annotator), Shadow DOM-isolated `@micropasts/glb-model-viewer` (with W3C 3D spatial annotations) & `@micropasts/splat-viewer`. |
| **Adaptive Forms & Maps** | Visual Studio, Multi-Step Forms & Validation | Declarative JSON schema templates with drag-and-drop field reordering, collapsible `select`/`radio`/`multiselect` choice chips, visual `GeoMapPicker` centre/zoom/basemap settings, multi-step wizard tabs, and client + server-side required-field validation & anti-XSS sanitization. |
| **AI & HTR Pre-Enrichment** | Opt-In Per-Project Enrichment | `CompositePreEnricher` runs once per newly imported task in Horizon: opt-in **Gemini Vision HTR** (`ocr_draft`), **Gemini Vision Archival Caption & Tags**, or external HTR/CV webhooks (Transkribus / eScriptorium / Python). |
| **Project Governance** | Visibility, Invitations & Co-Creators | `public`, `unlisted`, `invite_only` (email allowlist), and `draft` modes; shared ownership via `project_collaborators`; Markdown descriptions & goals; per-project Driver.js tour builder. |
| **Security & Auth** | TOTP MFA & Social Login | Encrypted TOTP 2FA (`google2fa` + inline SVG QR + 8 recovery codes), GitHub & Google OAuth (`laravel/socialite`), safe raster-only custom avatars + circular expandable lightbox. |
| **RBAC & Auditing** | Admin Console & Data Export Audits | Roles (`admin`, `curator`, `moderator`, `volunteer`), account suspension, admin MFA device revocation, and audited CSV/JSON user exports logged to `audit_logs`. |
| **Community & Gamification** | Leaderboards, Dashboards & OpenBadges | Opt-in leaderboards with contributor breakdown drawer, global & per-project health dashboards, SVG progress indicators, and OpenBadges 2.0 JSON-LD assertions with Roman coin SVGs. |
| **Whole-System Theming** | Pluggable Institutional Themes | Drop-in themes under `themes/<slug>/` (`micropasts`, `heritage`, `default`) controlling layout, tokens, unrounded institutional logos, partner strip, and SVG social footer. |
| **Observability** | Local Dev & Queue Monitoring | Laravel Telescope (`/telescope`), Laravel Debugbar, Laravel Horizon, and isolated cache vs. queue Redis instances. |

---

## Built-in Presenter Templates

| Template Key | Domain | Highlights |
| :--- | :--- | :--- |
| `iiif_annotator` | 2D IIIF Heritage | `@micropasts/iiif-viewer` deep zoom + W3C Web Annotation bounding boxes. |
| `heritage_3d` | 3D Models & Splats | `@micropasts/glb-model-viewer` with native W3C 3D spatial annotations & `@micropasts/splat-viewer`. |
| `bronze_age_index` | Archaeological Archives | Structured transcription of British Museum Bronze Age Index cards. |
| `middle_east_postcards` | Archival Postcards | Date, postmark, address, message transcription, and translation fields. |
| `horsfield` | Archival Geo-Tagging | Multi-select subject/activity tags, Pleiades gazetteer places, and Leaflet map pin. |
| `nhm_specimen` | Natural History | 3-step Darwin Core herbarium & entomology label transcription + locality georeferencing. |
| `inaturalist_observation` | Biodiversity / Wildlife | Taxonomic group, species ID, confidence, life stage/phenology, habitat tags, and UK map pin. |
| `medical_histology` | Medical Science | Cell Slider-style cancer cell presence, IHC/H&E stain intensity, and morphology scoring. |
| `aerial_cropmarks` | Aerial Archaeology | Crop mark & earthwork identification, suspected period, plough risk, and map pinning. |
| `ocr_transcription` | OCR / HTR Manuscripts | Transkribus-style line-numbered editor, HTR draft proofreading, paleography tags, zoom/rotate/Ink Boost, supports 2D images & IIIF. |
| `audio_transcription` | Oral History & Audio | Inspired by `BritishMuseumDH/audioTranscribe` — HTML5 player, ±5s skip, variable speed (`0.5×–1.5×`), one-click `[MM:SS]` timecode insertion, speaker tags. |
| `image_classification` | General Classification | Configurable choice buttons with keyboard-friendly submission. |
| `custom_html` | Custom HTML/JS | Sandboxed iframe runner exposing `window.CITSCI_TASK`, `window.citsciSave()`, `window.citsciSkip()` (with legacy `PYBOSSA_*` aliases). |

---

## Zero-Script Task Ingestion ("Task Factory")

| Connector | Source Type | Notes |
| :--- | :--- | :--- |
| **Museum APIs** | V&A, Art Institute of Chicago, Cleveland Museum of Art, Rijksmuseum, Smithsonian, Europeana | Rate-limited Horizon jobs with `source_uri` deduplication and license preservation. |
| **IIIF Presentation** | IIIF v2 & v3 Manifests / Collections | Extracts canvas metadata and loads tiles directly from institutional IIIF CDNs. |
| **IIIF Change Discovery** | Activity Streams `OrderedCollection` | Incremental sync of updated institutional manifests. |
| **Linked Art** | Single URL or batch JSON-LD folder upload | Parses CIDOC-CRM / Linked Art object records into tasks. |
| **Structured Files & Lists** | CSV, JSON, Google Sheets, Image URL Lists, Generic JSON API | Instant browser upload or URL ingestion with optional `TaskPreEnricher` hook. |
| **Legacy Import** | `LegacyMicroPastsProjectAdapter` | Imports legacy PyBossa / MicroPasts `project.json` + `tasks.json` bundles. |

---

## API & Standards-Native Data Out (`/api/v1`)

| Endpoint | Format | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/templates` | JSON | Machine-readable catalogue of built-in presenter templates and schemas. |
| `GET /api/v1/projects/{slug}/newtask` | JSON | Assigns next available task with atomic Redis lease. |
| `GET /api/v1/projects/{slug}/userprogress` | JSON | Returns contributor `done` / `total` task counts. |
| `POST /api/v1/taskruns` | JSON | Submits a task run and dispatches `ReduceTaskConsensus` on `critical` queue. |
| `GET /api/v1/projects/{slug}/annotations.jsonld` | W3C JSON-LD | Pure W3C Web Annotation `AnnotationCollection` (privacy-safe, `user_ip` stripped). |
| `GET /api/v1/projects/{slug}/consensus-geojson` | GeoJSON | PostGIS spatial consensus clusters and georeferenced points. |
| `GET /api/v1/projects/{slug}/citation.json` | JSON | DataCite-ready citable dataset metadata with contributor attribution. |
| `GET /api/v1/openbadges/issuer.json` | OpenBadges 2.0 | Issuer profile, badge classes, and signed assertion endpoints. |

---

## Quick Start (Docker)

```bash
# 1. Copy environment file and adjust secrets/OAuth keys as needed
cp .env.example .env

# 2. Boot the full stack (PHP 8.4, Nginx, PostGIS, Redis Cache, Redis Queue, Meilisearch, Horizon, Reverb)
docker compose up -d

# 3. Run migrations and seed demo projects
docker compose exec app php artisan migrate --seed
docker compose exec app php artisan storage:link

# 4. Build frontend assets
docker compose run --rm node npm run build
rm -f public/hot
```

Open **`http://localhost:8080`** in your browser.

### Development & Monitoring URLs
- **Application**: `http://localhost:8080`
- **Documentation & API Guide**: `http://localhost:8080/docs`
- **Laravel Telescope**: `http://localhost:8080/telescope`
- **Admin RBAC & Export Audit Console**: `http://localhost:8080/admin/users`
- **User Security, MFA & Avatar Settings**: `http://localhost:8080/settings/security`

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
```

See [`themes/README.md`](themes/README.md) for creating custom institutional themes.
