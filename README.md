# MicroPasts CitSci

**MicroPasts CitSci** is an open-source citizen science, crowdsourcing, and open-heritage data publishing platform. It connects museum APIs, IIIF manifests, Linked Art JSON-LD, 3D photogrammetry models, Gaussian splats, natural history specimens, medical histology slides, and aerial archaeology imagery with volunteers, classrooms, and scholarly researchers.

Built with **Laravel 13**, **PHP 8.4** (`^8.3`), **PostgreSQL 17 + PostGIS 3.5** (`laravel-magellan`), **Redis**, **Meilisearch** (Laravel Scout), **Inertia.js v2**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite 8**, **Laravel Horizon**, **Reverb**, **Pulse**, **Sanctum**, and **Socialite**. Licensed under the [MIT License](LICENSE.md).

> **Inspired by PyBossa**
> MicroPasts CitSci is a ground-up modern platform. Its core crowdsourcing workflow envelope (`Project → Task → TaskRun → Result`) and legacy project import adapter are gratefully inspired by [PyBossa](https://pybossa.com) by Scifabric.

---

## Table of Contents

- [Quick Start (Docker)](#quick-start-docker)
  - [Initial Instance Setup (Admin & Configuration)](#initial-instance-setup-admin--configuration)
  - [Development & Monitoring URLs](#development--monitoring-urls)
  - [Docker Development Notes](#docker-development-notes)
  - [Testing Password Reset Emails Locally](#testing-password-reset-emails-locally)
  - [Running Tests](#running-tests)
  - [Optional OAuth, AI & Theme Environment Variables](#optional-oauth-ai--theme-environment-variables)
- [System Architecture](#system-architecture)
- [Platform Capabilities](#platform-capabilities)
  - [Quality Control: QA Review, Task Search & Honeypot Calibration](#quality-control-qa-review-task-search--honeypot-calibration)
  - [Open Badges](#open-badges)
- [Built-in Presenter Templates](#built-in-presenter-templates)
  - [Map Georeferencing (`georeference`)](#map-georeferencing-georeference)
  - [Configurable Studio Fields & Reusable Templates](#configurable-studio-fields--reusable-templates)
  - [Creating a New Presenter Template](#creating-a-new-presenter-template)
- [Zero-Script Task Ingestion ("Task Factory")](#zero-script-task-ingestion-task-factory)
  - [Ingestion Limits, Field Mapping & Staging](#ingestion-limits-field-mapping--staging)
  - [Connector Notes](#connector-notes)
  - [Migrating Legacy Task Runs](#migrating-legacy-task-runs)
- [API & Standards-Native Data Out (`/api/v1`)](#api--standards-native-data-out-apiv1)
  - [API Rate Limits & Pulse Monitoring](#api-rate-limits--pulse-monitoring)
  - [Optional API Demo Sandbox](#optional-api-demo-sandbox)
- [Jobs, Queues & Scheduling (Laravel Horizon)](#jobs-queues--scheduling-laravel-horizon)
  - [Scheduled Recurring Jobs (`routes/console.php`)](#scheduled-recurring-jobs-routesconsolephp)
  - [Event-Driven Queued Jobs (`app/Jobs/`)](#event-driven-queued-jobs-appjobs)
- [Trust Boundaries](#trust-boundaries)
- [Internationalisation & Theming](#internationalisation--theming)
- [Production Deployment](#production-deployment)
  - [Migrating an existing production installation to persistent storage](#migrating-an-existing-production-installation-to-persistent-storage)
  - [Deploying to Microsoft Azure](#deploying-to-microsoft-azure)
- [Linux Webserver Setup (Nginx + PHP 8.4-FPM)](#linux-webserver-setup-nginx--php-84-fpm)
- [Updating Code on a Deployed Server](#updating-code-on-a-deployed-server)
- [License & Development](#license--development)

---

## Quick Start (Docker)

MicroPasts CitSci ships as a **clean, empty system** by default. After booting the stack and running migrations, complete first-run setup in your browser at **`/setup`** or via `php artisan citsci:install`.

```bash
# 1. Copy environment file and adjust secrets/OAuth keys as needed
cp .env.example .env

# 2. Boot the full stack (PHP 8.4, Nginx, PostGIS, Redis Cache, Redis Queue, Meilisearch, Horizon, Reverb, Node)
docker compose up -d
docker compose exec app composer install --no-dev --optimize-autoloader

# 3. Initialise app key (fresh install only), database, storage symlink, and search index settings
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate
docker compose exec app php artisan storage:link
docker compose exec app php artisan scout:sync-index-settings

# 4. Build frontend assets once the node service reports ready in its logs
docker compose logs node
docker compose exec node npm run build
rm -f public/hot
```

> **Static installation guide**: Building frontend assets (`npm run build`) or starting Vite (`npm run dev`) regenerates the public static guide at `/install-guide/` directly from this README. Production Docker images bundle the generated pages outside Laravel authentication and maintenance middleware.

### Initial Instance Setup (Admin & Configuration)

Until an administrator account exists, every visit redirects to **`/setup`**. Initialise the instance either way:

1. **Web Setup Wizard (`/setup`)** — Visit **`http://localhost:8080/setup`** to create the first administrator, set the site name, theme, and default language, and optionally seed demo projects. `/setup` locks automatically once submitted.
2. **CLI Installer (`php artisan citsci:install`)** — Run interactively or pass flags for automated deployments:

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

# Optional: seed example demo projects and index them in Meilisearch
docker compose exec app php artisan citsci:install --seed-demo --force
docker compose exec app php artisan scout:import "App\Models\Project"
```

> **Security**: Both `/setup` and `citsci:install` refuse to re-run once an administrator exists. Pass `--force` to `citsci:install` to update settings or add/promote another admin.

Open **`http://localhost:8080`** in your browser.

### Development & Monitoring URLs

| Area | URL |
| :--- | :--- |
| Application | `http://localhost:8080` |
| Documentation & API Guide | `http://localhost:8080/docs` |
| Interactive Swagger API Reference | `http://localhost:8080/api-docs/` |
| Discover (Meilisearch) | `http://localhost:8080/discover` |
| Classrooms | `http://localhost:8080/classrooms` |
| Open Badges Catalogue | `http://localhost:8080/badges` |
| Telescope & Horizon *(admin only)* | `http://localhost:8080/telescope`, `http://localhost:8080/horizon` |
| Pulse API Usage & CSV Export *(admin only)* | `http://localhost:8080/pulse` |
| Admin Console *(users, badges, templates, Reverb)* | `http://localhost:8080/admin/users`, `/admin/badges`, `/admin/templates`, `/admin/reverb` |
| Security, MFA, API Tokens & Avatar Settings | `http://localhost:8080/settings/security` |

### Docker Development Notes

- **Dedicated `node_modules` volume**: Docker keeps Linux Node dependencies separate from your host OS. After changing `package.json` or `package-lock.json`, run `docker compose up -d --force-recreate node` and wait for Vite's ready message in `docker compose logs node` before running `npm run build`. Do not use `docker compose run --rm node npm run build` (it skips the startup `npm ci`), and do not delete the host's `node_modules` or lockfile.
- **Reloading Horizon after PHP edits**: Long-running workers cache PHP code in memory. Run `docker compose exec horizon php artisan horizon:terminate` (in-flight jobs finish before Docker restarts Horizon), then verify with `docker compose exec horizon php artisan horizon:status`.
- **Upgrading an existing Docker `.env`**: Ensure `REDIS_HOST=redis-cache`, `REDIS_QUEUE_HOST=redis-queue`, `REDIS_QUEUE_PORT=6379`, and `REVERB_HOST=reverb` (keep `VITE_REVERB_HOST=localhost` for host browsers). Run `docker compose exec app php artisan config:clear` and `docker compose restart app horizon reverb`. Never regenerate an existing `APP_KEY`.
- **Migrations & feature prerequisites**: Run `docker compose exec app php artisan migrate --no-interaction` after pulling schema updates. Museum preview approvals require a non-cookie session driver and a shared cache store supporting atomic locks. Live dashboard/list broadcasts require running `horizon` and `reverb` services; check `docker compose ps` and `docker compose logs horizon reverb` if updates stall.
- **Public URLs for social crawlers**: Localhost URLs cannot be fetched by external Open Graph / Twitter card crawlers. In production, ensure your public domain, HTTPS proxy headers, and `/storage` image URLs are externally reachable.

### Testing Password Reset Emails Locally

The development `.env.example` uses `MAIL_MAILER=log`, writing messages to `storage/logs/laravel.log` instead of sending email. Request a reset from `/forgot-password` for a test account, then inspect the log:

```bash
docker compose exec app tail -n 100 storage/logs/laravel.log
```

Open the reset link in a browser to set a new password. Responses are identical whether or not an account exists, and links expire after 60 minutes by default. Set `APP_URL` to your browser-accessible URL, and clear cached config (`docker compose exec app php artisan config:clear`) after changing mail settings. Logs contain usable reset links—keep them private and test only with disposable accounts. No SMTP capture service is bundled; configure `MAIL_MAILER=smtp` and a reachable SMTP server to test real delivery.

### Running Tests

#### Backend Unit & Feature Suite (PHPUnit)

PHPUnit requires dev Composer dependencies and a **dedicated disposable PostgreSQL/PostGIS database**. Tests may reset its schema and data—never point them at an application database. If `micropasts_cit_sci_test` already exists, pick a fresh unused name for every command. Ensure Laravel config is not cached so environment overrides take effect.

```bash
# Install dev dependencies if the container was built with --no-dev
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

Only after confirming it is the disposable database you created, remove it:

```bash
docker compose exec -T postgres sh -c 'dropdb -U "$POSTGRES_USER" micropasts_cit_sci_test'
```

The `collection` Scout driver skips tests that require a live Meilisearch index. Pass a file path or `--filter=...` to run a focused subset. Suite layout lives in [`tests/Unit/`](tests/Unit/), [`tests/Feature/`](tests/Feature/), and [`phpunit.xml`](phpunit.xml).

Additional frontend, docs, and static-check commands:

```bash
npm run typecheck             # Project-wide TypeScript check (tsconfig.json; also runs inside npm run build)
npm run test:install-guide    # Validates README → /install-guide/ generation
npm run test:api-docs         # Validates OpenAPI spec, route coverage, and Postman collection
npm run test:georeference     # Unit tests for georeferencing helpers
```

#### Browser End-to-End Suite (Playwright)

Requires Node.js 20+ and a running instance at `http://localhost:8080` (override with `E2E_BASE_URL`):

```bash
npx playwright install chromium
npm run test:e2e
```

Covers public pages, registration, navigation, API smoke checks, and `/install-guide/` serving. See [`tests/e2e/`](tests/e2e/) and [`playwright.config.ts`](playwright.config.ts). Both PHPUnit and Playwright run in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### Optional OAuth, AI & Theme Environment Variables

```env
CITSCI_THEME=micropasts

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Optional opt-in AI pre-enrichment (Gemini Vision HTR & archival tagging)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash

# Optional server-wide Flickr key (users can supply their own at import)
FLICKR_API_KEY=

# Optional GeoNames username (required for the geonames studio field)
GEONAMES_USERNAME=

# Storage targets (public/local in dev, s3 or azure in production)
AVATAR_DISK=public
BACKUP_DISK=local

# Laravel Reverb: backend publishes to the Docker service; browsers connect to localhost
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

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser & React 19 / Inertia.js v2 Frontend"]
        UI["Themeable Shell (MicroPasts / Heritage / Default)"]
        Viewers["Heritage & Science Viewers\n• @micropasts/iiif-viewer (2D IIIF + W3C)\n• @micropasts/glb-model-viewer (3D + W3C)\n• @micropasts/splat-viewer (Gaussian Splats)\n• MapLibre GL + Allmaps Georeferencing\n• Adaptive Multi-Step Forms + Leaflet GeoMapPicker"]
        Tour["Driver.js Per-Project Guided Tours"]
    end

    subgraph App["Laravel 13 Application Layer (PHP 8.4-FPM + Nginx)"]
        Web["Inertia Web & RBAC Console\n(MFA TOTP, Socialite OAuth, Co-Creators, Audited Exports)"]
        API["Headless Task & Data-Out API (/api/v1)\n(W3C JSON-LD, GeoJSON, CSV/JSON, OpenBadges 2.0)"]
        Horizon["Laravel Horizon Workers\n(critical · default · low supervisors)"]
        Reverb["Laravel Reverb WebSockets\n(Live QA, Project Lists & Progress Deltas)"]
        Pulse["Laravel Pulse & Telescope\n(Admin API Usage, Queues & Diagnostics)"]
    end

    subgraph Data["Persistence, Spatial, Search & Queues"]
        PG["PostgreSQL 17 + PostGIS 3.5\n(laravel-magellan, ST_ClusterDBSCAN, Audit Logs)"]
        RedisCache["Redis Cache (LRU)\n(Sessions, Locks, Task Claim Leases)"]
        RedisQueue["Redis Queue (AOF, noeviction)\n(Isolated Horizon Queues)"]
        Meili["Meilisearch\n(Laravel Scout · /discover typo-tolerant facets)"]
        S3["S3 / Cloudflare R2 / Azure Blob\n(Avatars, Imports, pg_dump Backups)"]
    end

    subgraph External["External Heritage & OAuth Integrations"]
        Museums["Museum, NHLE & IIIF Sources\n(IIIF v2/v3, Change Discovery, V&A, AIC, Cleveland,\nMet, Science Museum Group, Rijksmuseum,\nSmithsonian, Europeana, Historic England, Linked Art)"]
        OAuth["OAuth Providers\n(GitHub, Google, Entra ID)"]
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
    Web --> Pulse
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

| Domain | Capability | Implementation Highlights |
| :--- | :--- | :--- |
| **Crowdsourcing Engine** | Atomic Task Assignment & Leasing | Redis task-claim leases (`TaskClaimService`) backed by PostgreSQL state, replication targets (`n_answers`), timeouts, and cursor pagination. Completed nonempty projects show a celebration and up to three sample tasks with QA-approval status. |
| **Consensus & Spatial** | Two-Tier Consensus Reducers | PostGIS `ST_ClusterDBSCAN` clustering (`PostgisSpatialReducer`) on `critical` + optional stateless Python sidecar (`HttpPythonReducerClient`) with local fallback. |
| **2D / 3D / Map Viewers** | Heritage & Science Viewers | `@micropasts/iiif-viewer@1.0.29` (native W3C rectangle/polygon/point annotation + `IiifMinimalViewer`), Shadow DOM-isolated `@micropasts/glb-model-viewer` & `@micropasts/splat-viewer`, and **MapLibre GL + Allmaps** georeferencing. |
| **Adaptive Forms** | Visual Presenter Studio | Declarative JSON schema templates, drag-and-drop reordering, multi-step wizard tabs, collapsible choice chips, Leaflet `GeoMapPicker`, client/server validation, anti-XSS sanitisation, and reusable owner templates. |
| **AI & HTR Enrichment** | Opt-In Pre-Enrichment | `CompositePreEnricher` attaches Gemini Vision HTR drafts (`ocr_draft`), archival captions/tags, or external HTR/CV webhook payloads; see [Trust Boundaries](#trust-boundaries). |
| **Project Governance** | Visibility, Co-Creators & Stages | `public`, `unlisted`, `invite_only` (email allowlist), and `draft` modes; `project_collaborators` co-ownership; chained `ProjectStage` pipelines; Markdown descriptions; Driver.js tour builder; safe logo/feature uploads; paginated task JSON inspector. |
| **QA & Calibration** | Review Console & Honeypots | `/projects/{slug}/qa` side-by-side run comparison, editable consensus JSON, task approval, and opt-in honeypot calibration with EWMA contributor reliability; see [Quality Control](#quality-control-qa-review-task-search--honeypot-calibration). |
| **Education** | Classrooms & Service-Learning | `/classrooms` cohorts with 8-character join codes, student progress tracking against a target task count, and CSV participation export. |
| **Discovery & Search** | Meilisearch via Laravel Scout | `/discover` and `GET /api/v1/discover` deliver typo-tolerant search with `template` / `license` facets over public projects (drafts never indexed) and automatic PostgreSQL fallback. |
| **Surveys & Talk** | Post-Task Surveys & Comments | Configurable per-project surveys (`/api/v1/projects/{slug}/survey/*`, CSV/JSON export) and contextual per-task comment threads (`/api/v1/tasks/{task}/comments`). |
| **Security & Auth** | MFA, Social Login & Tokens | Encrypted TOTP 2FA (`google2fa`, inline SVG QR, 8 recovery codes), GitHub/Google OAuth (`laravel/socialite`) + optional Entra ID, password resets, 90-day Sanctum personal API tokens, and raster-only avatars with lightbox. |
| **RBAC & Auditing** | Admin Console & Governance | `admin`, `curator`, `moderator`, `volunteer` roles; `User::canCreateProjects()` gating; suspension; MFA revocation; admin impersonation; template enable/policy console (`/admin/templates`); audited CSV/JSON user exports (`audit_logs`). |
| **Closed Beta & Invites** | Invite-Only Mode | Toggleable in **Admin → Invites** (`/admin/invites`): gates guests to `ClosedBetaHome` (`CheckInviteOnlyMode`), enforces single/multi-use, expiring, or email-locked codes across signup and OAuth, and accepts invite requests. |
| **Community & Gamification** | Leaderboards, Profiles & Share Cards | Opt-in leaderboards with contributor drawer, global/project dashboards, public profiles (`/u/{id}`), share cards with downloadable QR SVGs (`/projects/{slug}/share-card`), and [Open Badges 2.0](#open-badges). |
| **Support & Sponsorships** | Optional Donation Tiers | Toggleable via **Admin → Site Settings** (`support_enabled`): home banner, `/support` with 4 tiers, `POST /webhooks/support` badge issuance (`SUPPORT_WEBHOOK_SECRET`), and **Grant Badge** in `/admin/users`. |
| **Theming & i18n** | Drop-In Themes & 7 Locales | Themes under `themes/<slug>/` (`micropasts`, `heritage`, `default`), 7 UI locales (`en`, `es`, `fr`, `de`, `it`, `el`, `ar` RTL), and per-project translated content. |
| **Metadata & Live Updates** | SEO Cards & Reverb Broadcasts | Server-rendered and Inertia-updated Open Graph/Twitter/canonical metadata (query strings & reset tokens stripped; logo fallback). Reverb pushes live Home/Discover list updates (public projects), owner workspace refreshes, task-count updates, and ~5s coalesced contribution stats via Horizon's `critical` queue. |
| **Observability** | Telescope, Horizon & Pulse | Admin-gated `/telescope`, `/horizon`, and `/pulse` (per-route API counts + full CSV export), Debugbar (local only), and isolated cache vs. queue Redis instances. |
| **Operations** | Docker, CI & Backups | Multi-stage `Dockerfile.prod`, `docker-compose.prod.yml`, GitHub Actions CI with PostGIS & Playwright, S3/R2/Azure Blob via Flysystem, and daily gzipped `pg_dump` backups (`citsci:backup-db`). |

### Quality Control: QA Review, Task Search & Honeypot Calibration

- **QA Review (`/projects/{slug}/qa`)**: Owners, collaborators, and moderators compare volunteer runs side-by-side, edit consensus JSON, approve submissions, and mark tasks complete. Tasks still reach completion at their redundancy target (`n_answers`) without waiting for QA.
- **Opt-In Task Search**: Enable **Allow contributors to search incomplete tasks** in **Manage → Project Settings** so volunteers can search `title`, `description`, `place`, and `text` directly in PostgreSQL (not Meilisearch). Results exclude completed tasks and tasks already answered by the viewer, honour visibility/invitation/anonymous rules, and recheck eligibility and claims on open. Only enable it when those fields are suitable for contributors to see.
- **Honeypot Calibration Tasks**: Owners, collaborators, and administrators can promote a QA-approved task from `/projects/{slug}/qa` into an internal gold payload with `exact_fields` or `text_similarity` scoring (`w3c_region_iou` and `spatial_distance` contracts are reserved for future implementations) in `ongoing` or `training` mode.
  - Configure `honeypots.enabled`, `honeypots.initial_window`, `honeypots.ongoing_rate`, and `honeypots.max_per_user` in **Manage → Project Settings**.
  - Honeypots are dispatched through the normal claim API with no visual or JSON marker; gold payloads are never exposed on contributor responses, task search, or public feeds.
  - Calibration runs do **not** retire tasks or feed consensus, badges, completion counts, or public exports. They update a per-project, per-template-category EWMA reliability score (`contributor_reliabilities`) as a soft curator signal. Training mode may show reference feedback after submission; ongoing mode stays silent.

### Open Badges

- **Catalogue & Verification**: `/badges` lists earned badges and hosted Open Badges 2.0 verification links for signed-in users (not linked from main navigation). Earned badges also appear on eligible public profiles and the leaderboard. Users can opt in to award emails under **Security & Multi-Factor Authentication**.
- **Admin Management (`Admin → Badges`)**: Add built-in starter badges (**Add missing starter badges** shows while any starter is missing; missing starters are also added on the next contribution without overwriting admin edits), create/edit definitions (local paths or HTTP(S) images), and manually award any badge by email. Slugs are immutable after creation because verification links depend on them; editing badge details updates what existing hosted assertions reference without revoking awards.
- **Project Badges (`Manage → Open Badges`)**: Project owners, administrators, and collaborators can create badges scoped to one project, with the same name, description, and criteria translations used for global badges. A project badge can be awarded manually by email or automatically after a configurable number of non-calibration contributions to that project; use a threshold of one for participation.
- **Translations**: Admins can translate badge names, descriptions, and criteria into any supported language (`en`, `es`, `fr`, `de`, `it`, `el`, `ar`). Empty fields fall back to built-in translations (when original text matches) or the original badge text. Badge pages and emails use the viewer's/recipient's locale; hosted verification assertions retain the original text. Rolling back the badge translation migration deletes saved translations.
- **Editable Site Content**: **Admin → Content & Translations** provides grouped locale tabs for editing public Home page heroes, introductions, project listings, filters, project-card copy, and shared admin interface strings, tabs, links, and action labels. Locale JSON provides defaults; database values are optional administrator overrides merged into the shared `i18n` bundle. Content bundles are cached per locale and invalidated when administrators save changes.
- **Automatic Rules**: Positive-threshold rules evaluate on a user's next contribution against all contributions, a template category, selected templates, or distinct templates/categories (e.g. **Geographer**: 25 Geography & Maps contributions; **Polymath**: 5 distinct templates). Template-based rules count only submissions recorded with a template/category snapshot after the tracking migration; historical/imported runs without snapshots do not count. Manual and supporter badges are never auto-awarded.

---

## Built-in Presenter Templates

| Template Key | Kind | Category | Highlights |
| :--- | :--- | :--- | :--- |
| `iiif_annotator` | `component` | Heritage & Archives | `@micropasts/iiif-viewer@1.0.29` 800px stage with native W3C rectangle, polygon & point tools, live captured-regions list, and `AnnotationPage` submission. |
| `georeference` | `component` | Heritage & Archives | Pair image pixels with WGS84 control points; preview IIIF overlays with Allmaps, save Allmaps map data, and download a IIIF Georeference Annotation. |
| `heritage_3d` | `component` | Heritage & Archives | `@micropasts/glb-model-viewer` with native W3C 3D spatial annotations and `@micropasts/splat-viewer`. |
| `ocr_transcription` | `component` | Heritage & Archives | Transkribus-style line-numbered editor, HTR draft proofreading (`ocr_draft`), paleography tags; minimal-controls viewer for IIIF, zoom/rotate/Ink Boost for 2D images. |
| `audio_transcription` | `component` | Audio & Oral History | Inspired by `BritishMuseumDH/audioTranscribe` — HTML5 player, ±5s skip, `0.5×–1.5×` speed, one-click `[MM:SS]` timecode insertion, and speaker tags. |
| `image_classification` | `component` | General Crowdsourcing | Fast multi-button image triage and classification with customisable choice buttons. |
| `text_transcription` | `schema` | General Crowdsourcing | General-purpose single or multi-field image and document transcription. |
| `custom_html` | `component` | Custom HTML/JS | Sandboxed iframe runner exposing `window.CITSCI_TASK`, `window.citsciSave()`, and `window.citsciSkip()` (with legacy `PYBOSSA_*` aliases). |
| `bronze_age_index` | `schema` | Heritage & Archives | Structured archival index card transcription for museum artefact catalogues. |
| `middle_east_postcards` | `schema` | Heritage & Archives | Rotatable postcard viewer with date, recipient address, message transcription, and translation fields. |
| `horsfield` | `schema` | Heritage & Archives | Archival photograph tagging with multi-select vocabularies, Pleiades gazetteer places, and Leaflet map pin. |
| `aerial_cropmarks` | `schema` | Heritage & Archives | Identify buried archaeological crop marks, ring ditches, and enclosures from aerial imagery and pin coordinates. |
| `historic_photo_cataloguing` | `schema` | Heritage & Archives | Describe subject, date, place, and visible text of historic photographs. |
| `disaster_heritage_damage` | `schema` | Heritage & Resilience | Assess earthquake and disaster damage to historic buildings from photographs. |
| `place_memory_recording` | `schema` | Heritage & Resilience | Capture community memories and meanings linked to places shown in photographs. |
| `reconstruction_progress` | `schema` | Heritage & Resilience | Record recovery stages of disaster-affected places from repeated photographs. |
| `accession_register_transcription` | `schema` | Museum Collections | Transcribe handwritten museum accession register entries. |
| `museum_object_cataloguing` | `schema` | Museum Collections | Record object type, materials, size, markings, and short descriptions. |
| `object_condition_report` | `schema` | Museum Collections | Record visible damage and deterioration in object photographs for conservators. |
| `object_photo_quality_check` | `schema` | Museum Collections | Review digitised object photographs and flag items needing reshoots. |
| `coastal_change_monitoring` | `schema` | Geography & Maps | Record coastal erosion, defences, and change from shoreline photographs. |
| `flood_evidence_recording` | `schema` | Geography & Maps | Record flood type, depth, and affected features from event photographs. |
| `historic_map_feature_recording` | `schema` | Geography & Maps | Record place names and landscape features from historic maps. |
| `landscape_land_cover` | `schema` | Geography & Maps | Classify land cover, human influence, and visible features in landscape photos. |
| `nhm_specimen` | `schema` | Natural History & Science | 3-step Darwin Core herbarium and entomology label transcription with locality georeferencing. |
| `inaturalist_observation` | `schema` | Natural History & Science | Identify species, life stage, phenology, microhabitats, and observation coordinates. |
| `medical_histology` | `schema` | Natural History & Science | Cell Slider-style pathology scoring of stained tissue micrographs (cell presence, IHC/H&E intensity, nuclear morphology). |
| `fossil_identification` | `schema` | Natural World & Geology | Identify fossils and record preservation and find location. |
| `rock_mineral_description` | `schema` | Natural World & Geology | Describe rock and mineral specimens (type, colour, grain size, visible features). |
| `weather_diary_transcription` | `schema` | Natural World & Geology | Transcribe historic weather observations from diaries and logbooks. |

### Map Georeferencing (`georeference`)

- **Supported inputs**: Supply `iiif_service` or `iiif_info_json`, an `image_url`, or a IIIF `manifest_url` with `canvas_id` (or 1-based `canvas_index` for multi-page manifests). IIIF resources must permit browser CORS access.
- **Workflow & outputs**: Volunteers pair at least three non-collinear image pixels with WGS84 coordinates. IIIF tasks preview an Allmaps overlay (full-image mask, first-order polynomial) via MapLibre GL and offer pre-submission IIIF Georeference Annotation downloads; ordinary images collect control points without the overlay or annotation.
- **Stored format**: Saves `image`, `control_points`, and (for IIIF) `georeferenced_map` in Allmaps format locally (nothing is published to Allmaps). Pass `georeferenced_map` to `generateAnnotation()` from `@allmaps/annotation` to regenerate the IIIF annotation. The reference map loads OpenStreetMap tiles and uses the app's place lookup.

### Configurable Studio Fields & Reusable Templates

Schema-based presenters (visually editable in **Manage → Presenter Studio**) support these field types via `AdaptiveFormPresenter`:

| Field Type | Config Key | Purpose |
| :--- | :--- | :--- |
| `text` / `textarea` | `maxLength` | Single-line and multi-line text inputs. |
| `markdown` | `markdownConfig` | Accessible Markdown editor with Write/Preview tabs, toolbar, `rows`, `maxLength`, and `helperText`. |
| `select` / `radio` / `multiselect` | `options` | Controlled-vocabulary dropdowns, radio buttons, and multi-select chip groups. |
| `geopoint` | `mapConfig` | Interactive Leaflet pin picker (`GeoMapPicker`) with centre, zoom, basemap tiles, and place search. |
| `geonames` | `geonamesConfig` | GeoNames lookup (`/api/v1/lookups/geonames`) returning `geonameId`, coordinates, and URI. |
| `nhle` | `nhleConfig` | Historic England NHLE lookup (`/api/v1/lookups/nhle`) by List Entry # or name (optional local GeoJSON shards in `public/data/nhle/` with live ArcGIS fallback). |
| `date` / `daterange` | `dateConfig` | Date or range pickers with `min`/`max`, optional time, and "approximate / circa" flag. |
| `slider` | `sliderConfig` | Accessible range slider synced with a number input (`min`, `max`, `step`, `unit`, endpoint labels). |
| `rating` | `ratingConfig` | Numeric or star (`★`) Likert / confidence scale. |
| `tags` | `tagsConfig` | Freeform tag chips with suggested-vocabulary quick picks and `maxTags` limit. |
| `measurement` | `measurementConfig` | Numeric measurement with unit dropdown (`mm`, `cm`, `m`, `g`, `kg`, etc.) and "estimated" flag. |
| `color` | `colorConfig` | Named colour palette swatches (with text labels) plus optional custom hex picker. |

> **GeoNames setup**: The `geonames` field requires a free account username (the shared `demo` account is rate-limited). Register at https://www.geonames.org/login, enable **Free Web Services**, and set `GEONAMES_USERNAME=<your_username>` in `.env`.

**Reusable owner templates**: In **Manage → Presenter Studio**, choose **Start a new adaptive template**, add fields and configure the question, then enter a name and an existing badge category under **Save as a reusable adaptive template**. Select the saved template and click **Save Presenter** to apply it. Saved templates remain private to the creator (excluded from the public catalogue), and project-specific edits never mutate the saved template or historical badge snapshots.

**Visual Source Panel editor**: In **Manage → Presenter Studio → Source Panel (visual)**, project owners can map fields from each task's `info` JSON (including nested dotted paths such as `meta.title` or `creators.0.name`) to ordered left-column display blocks: **Image**, **IIIF viewer**, **3D viewer** (via `@micropasts/glb-model-viewer`), **Audio player**, **Video player**, **Title**, **Text block**, **Label + value**, and **Link**, plus a per-task **Question override**, with drag-and-drop (or ↑ / ↓) reordering and a full-width live preview below using sample tasks. Configured blocks also render for dedicated React presenters.

### Creating a New Presenter Template

Templates are auto-discovered at build time under `resources/js/Presenters/`—no registry or PHP changes are required:

1. **Add a JSON manifest** at `resources/js/Presenters/templates/<slug>.json`. `templatePresets.ts` globs `./templates/*.json` via `import.meta.glob`; `slug` (or filename) becomes the template key:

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

2. **Choose a `kind`**:
   - `schema`: rendered automatically by `AdaptiveFormPresenter` and registered in `TEMPLATE_PRESETS` as an editable Studio preset. No React code required.
   - `component`: set `"component": "MyTemplatePresenter"` and create `resources/js/Presenters/MyTemplatePresenter.tsx` with a default export (`PresenterRenderer.tsx` auto-discovers every `./*Presenter.tsx`). Component templates are not editable presets in the Studio.
3. **Optional keys**: `expectedTaskFields` documents task input keys the presenter reads; `shortLabel` provides compact labels in `PRESENTER_LABELS`.
4. **Rebuild** with `npm run dev` or `npm run build` and select the template in project settings.
5. **Document it**: add a row to the *Built-in Presenter Templates* table above.

---

## Zero-Script Task Ingestion ("Task Factory")

| Connector | Source Type | Notes |
| :--- | :--- | :--- |
| **Museum APIs** | V&A, Art Institute of Chicago, Cleveland Museum of Art, The Met, Science Museum Group, Rijksmuseum, Smithsonian, Europeana | Rate-limited Horizon jobs with `source_uri` deduplication and licence preservation. |
| **Historic England NHLE** | Listed buildings, scheduled monuments, parks/gardens, battlefields, protected wrecks, World Heritage sites | Search by name, list-entry number, grid reference, coordinates, map rectangle, or place boundary. |
| **IIIF Presentation** | IIIF v2 & v3 Manifests / Collections | Preserves manifest/canvas metadata, rights, attribution, and links; streams tiles from institutional CDNs. |
| **IIIF Change Discovery** | Activity Streams `OrderedCollection` | Incremental polling and sync of updated institutional manifests. |
| **Linked Art** | Single URL or batch JSON-LD folder upload | Parses CIDOC-CRM / Linked Art records into tasks. |
| **Structured Files & Lists** | CSV, JSON, Google Sheets, Image URL Lists, Custom Public JSON API | Browser upload or URL ingestion with optional `TaskPreEnricher` hook. |
| **Flickr / Flickr Commons** | Album / photoset URL or Commons search | Per-user API key at import time or `FLICKR_API_KEY`; queued payloads encrypt supplied keys. |
| **Legacy Import** | `LegacyMicroPastsProjectAdapter` | Imports legacy PyBossa / MicroPasts `project.json` + `tasks.json` bundles. |

### Ingestion Limits, Field Mapping & Staging

- **Record cap**: Every import form accepts a configurable maximum record count defaulting to `IMPORT_MAX_RECORDS` (`500`), with a hard safety ceiling of `100,000` independent of provider pagination.
- **Staging disk (`IMPORTS_DISK`)**: Queued CSV, JSON, and Linked Art uploads stage on `IMPORTS_DISK` (defaults to `FILESYSTEM_DISK`). Use shared S3/R2/Azure Blob storage in multi-node deployments so workers stream files without shared local volumes. Completed imports remove their staged file; abandoned files under `imports/` are pruned daily by `citsci:prune-orphaned-artifacts`.
- **Dot-path field mapping**: CSV, JSON, and Linked Art imports accept a JSON object mapping target `tasks.info` keys to source dot paths—e.g. `{"title":"record.name","description":"notes","accession_number":"id"}`—plus an optional image dot path (e.g. `media.large.url`). Mapping is additive for Linked Art (preserving normalised title, source, classification, and image); for CSV/JSON, a nonempty map selects only the named fields.
- **IIIF metadata**: v2/v3 imports retain descriptions, summaries, rights, attribution, provider/homepage/related links, and normalised `label`/`value` metadata pairs.

### Connector Notes

- **Museum APIs**: Searches display up to 10 results per page. Approve selected records to queue them and advance, or trigger **Import all matches** to scan every page in bounded background jobs while keeping unchecked exclusions (shared hard cap applies; re-imports skip existing `source_uri` values). Provider totals may include non-importable records. Preview approvals require a non-cookie session driver and shared cache with atomic locks.
- **Custom public JSON API**: Supply an endpoint template containing `{query}`, `{page}`, and `{limit}`, dot-path `items_path` (and optional `total_path`), and a field map (e.g. `{"title":"name","image_url":"media.0.url","source_uri":"links.self"}`). Auth headers are encrypted in queued jobs. Operators remain responsible for API terms, rate limits, and semantics; SSRF checks, DNS pinning, and cross-origin credential redirect blocking apply.
- **The Met**: No API key required. Imports CC0 public-domain objects with images, preserving object links and credit lines. Requires a shared cache store for request limiting across instances.
- **Science Museum Group**: No API key required. Imports image-bearing objects under Creative Commons licences (including NC and SA); skips unsupported, no-derivatives, missing-URL, or missing-credit items. Ensure reuse complies with each task's displayed licence.
- **Historic England NHLE**: Searches one layer or all layers via bounded queue jobs with no fixed import cap. Deduplicates on Historic England URL; stores name, category, list-entry number, grade, grid reference, source URL, and Open Government Licence attribution (no images). Map previews query Historic England's ArcGIS service directly from the browser (up to 2,000 features; polygon dots are centroids).
- **Place search (Nominatim)**: Uses public [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) with caching, OpenStreetMap attribution, and a shared rate limit (requires a shared cache across instances). Override with `NOMINATIM_URL`. Exact boundaries require polygon geometry.

### Migrating Legacy Task Runs

Back up the target database and run migrations first. In **Admin → Imports**, upload tasks, task runs, and ID mappings separately (import tasks before task runs; legacy unclassified uploads appear under **Previously uploaded (unclassified)**). Alternatively, use Artisan (drop `docker compose exec app` outside Docker):

```sh
docker compose exec app php artisan citsci:import-tasks my-project tasks.json
docker compose exec app php artisan citsci:import-task-runs my-project task_runs.json --task-map=task-map.json --user-map=user-map.json
```

- Paths may be absolute or relative to `storage/app/imports/` (admin uploads use `tasks/`, `task-runs/`, and `mappings/`).
- Task-run exports must be a JSON array containing `id`, `task_id`, `info`, and optional `user_id`, `created_at`/`created`, and `finish_time`.
- Optional mapping files map positive integer **source IDs** to **local IDs** (e.g. `{"123": 456}`). Tasks imported with `citsci:import-tasks` retain source IDs and match automatically; explicit mappings take precedence and must resolve to tasks in the target project. Any unresolved task aborts atomically.
- Only explicitly mapped existing users are linked; unmapped, anonymous, or deleted users import anonymously. IP addresses are never imported.
- Source IDs are unique **per target project**. Retries skip existing run IDs idempotently while backfilling missing template/category snapshots from the current presenter. Imported/reconciled runs trigger Open Badge evaluation, dispatch `EvaluateTaskConsensusJob` for tasks meeting redundancy, and refresh project statistics. Rolling back the identifier migration discards source IDs and breaks safe retry detection.

---

## API & Standards-Native Data Out (`/api/v1`)

Explore the interactive Swagger UI at `/api-docs/`, download the [OpenAPI specification](/api-docs/openapi.json), or import the [Postman collection](/api-docs/postman.json). These static files are public and served outside Laravel authentication and maintenance middleware. After editing `resources/api/openapi.json`, run `npm run docs:api` (or `npm run build`) and verify with `npm run test:api-docs`.

- **Authentication**: Create a personal API token under **Security & Multi-Factor Authentication** (shown once, 90-day expiry, revocable; suspended users cannot create or use tokens) and send `Authorization: Bearer <token>`. Import endpoints additionally require project owner, collaborator, or admin access. Sanctum stateful browser sessions are also supported (`X-XSRF-TOKEN` required for writes). In Postman, configure `baseUrl` and `bearerToken`—never commit tokens.
- **Swagger safety**: **Try it out** targets the optional public demo sandbox (disabled when unavailable) and never sends live session cookies or CSRF tokens. The downloaded spec, Postman collection, and direct `/api/v1` calls can target **live data**.

| Endpoint | Format | Purpose |
| :--- | :--- | :--- |
| `GET /api/v1/templates` | JSON | Enabled built-in templates and field types (authenticated requests also include the caller's private reusable templates). |
| `GET /api/v1/discover` | JSON | Meilisearch-powered project discovery (`q`, `template`, `license`). |
| `GET /api/v1/lookups/geonames` | JSON | Cached GeoNames `searchJSON` proxy (`q`, `country`, `featureClass`, `maxRows`). |
| `GET /api/v1/lookups/nhle` | JSON | Historic England NHLE lookup (local `public/data/nhle` shards or ArcGIS fallback). |
| `GET /api/v1/lookups/places` | JSON | Cached, rate-limited Nominatim-compatible place search with optional GeoJSON boundaries. |
| `GET /api/v1/projects` / `/{slug}` | JSON | Public project list and project detail. |
| `GET /api/v1/projects/{slug}/newtask` | JSON | Assigns next available task with an atomic Redis lease. |
| `GET /api/v1/projects/{slug}/task-search?q=...&page=1` | JSON | Searches eligible incomplete tasks in an opted-in project (`q`: 2–100 chars, 12/page). |
| `POST /api/v1/projects/{slug}/task-search/{taskId}` | JSON | Claims a selected task (`409` if no longer eligible or available). |
| `GET /api/v1/projects/{slug}/userprogress` | JSON | Returns contributor `done` / `total` counts. |
| `POST /api/v1/taskruns` *(alias: `/taskrun`)* | JSON | Submits a validated, sanitised task run and dispatches `EvaluateTaskConsensusJob` at redundancy. |
| `GET /api/v1/projects/{slug}/survey/check` | JSON | Checks post-task survey eligibility. |
| `POST /api/v1/projects/{slug}/survey/responses` | JSON | Submits a survey response (`30/min` limit). |
| `GET` / `POST /api/v1/tasks/{task}/comments` | JSON | Contextual Talk discussion threads per task/canvas. |
| `GET /api/v1/projects/{slug}/tasks.json` | JSON | Raw task export. |
| `GET /api/v1/projects/{slug}/task_runs.json` | JSON | Raw task-run export. |
| `GET /api/v1/projects/{slug}/annotations.jsonld` | W3C JSON-LD | Privacy-safe W3C Web Annotation `AnnotationCollection` (`user_ip` stripped). |
| `GET /api/v1/projects/{slug}/consensus-geojson` | GeoJSON | PostGIS spatial consensus clusters and georeferenced points. |
| `GET /api/v1/projects/{slug}/citation.json` | JSON | DataCite-ready dataset citation metadata with contributor attribution. |
| `GET /api/v1/openbadges/issuer.json` | OpenBadges 2.0 | Issuer profile (plus `/badges/{slug}.json` and `/assertions/{uuid}.json`). |
| `POST /api/v1/projects/{slug}/import/{csv,json,google}` | JSON | Sanctum-authenticated queued task import triggers. |

### API Rate Limits & Pulse Monitoring

- **Per-minute limits**: Every `/api/v1` route enforces **120 req/min per authenticated user** (across tokens and sessions) or **60 req/min per guest IP**. Admins can override a user's limit (`1–100,000`, blank resets) under **Admin → Users**. Lookup and task-run endpoints also cap at `60/min`; survey submissions cap at `30/min`. Exceeded limits return HTTP `429` with `Retry-After` (seconds). Use a shared cache (e.g. Redis) across instances, and restrict trusted proxies in `bootstrap/app.php` so ingress overwrites forwarding headers and guest IP limits cannot be spoofed.
- **Pulse dashboard (`/pulse`, admin only)**: Aggregates API request counts by `user_id` (blank = guest), `method`, route template, and `status` (including `429`)—never raw URLs, queries, headers, bodies, tokens, or guest IPs. Displays the top 100 groups; **Export CSV** downloads every group for the bucketed window (`PULSE_STORAGE_KEEP`, default 7 days). Disable via `PULSE_ENABLED=false` or `PULSE_API_REQUESTS_ENABLED=false`. When using Redis ingest, run `php artisan pulse:work`.

### Optional API Demo Sandbox

The sandbox runs isolated from live databases, storage, and queues on an internal Docker network (log mail/broadcast drivers, no outbound external access, 5 MiB upload cap, shared public demo account reset daily at **00:00 UTC**). Never submit real credentials or sensitive data, and never mount live volumes or attach sandbox services to externally routed networks. Apply ingress rate limits and storage quotas appropriate for public traffic.

Create a private `.env.sandbox` with keys distinct from the live stack (`set -C` prevents overwriting):

```sh
( umask 077; set -C; printf 'SANDBOX_APP_KEY=base64:%s\nSANDBOX_DB_PASSWORD=%s\n' \
    "$(openssl rand -base64 32)" "$(openssl rand -hex 32)" > .env.sandbox )
```

Start the sandbox alongside the development stack (substitute `docker-compose.prod.yml` for production):

```sh
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.yml -f docker-compose.sandbox.yml --profile sandbox \
  up -d --build nginx sandbox-gateway sandbox-worker sandbox-reset
```

Verify “Demo sandbox ready.” at `/api-docs/`. Inspect logs or run an immediate destructive reset of sandbox data (do not overlap with the midnight UTC reset):

```sh
# Logs
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.yml -f docker-compose.sandbox.yml --profile sandbox \
  logs --tail=100 sandbox-init sandbox-reset sandbox-worker

# Manual reset (rotates public demo token)
docker compose --env-file .env --env-file .env.sandbox \
  -f docker-compose.yml -f docker-compose.sandbox.yml --profile sandbox \
  exec sandbox-reset php artisan sandbox:prepare --reset --no-interaction
```

If the sandbox is disabled or unhealthy, Swagger remains readable with **Try it out** disabled; it never falls back to live data.

---

## Jobs, Queues & Scheduling (Laravel Horizon)

Background work runs across **three isolated Horizon supervisors** (`config/horizon.php`) on a dedicated non-evicting AOF Redis connection (`queue`), keeping scheduler locks on the separate `cache` Redis DB. Access to `/horizon` is gated by `viewHorizon`.

- **Guardrails**: Queue `retry_after` is `660s` (`config/queue.php`), safely above the longest `low` timeout (`600s`). Core ingestion, consensus, calibration, and snapshot jobs implement `ShouldBeUnique`; scheduled commands chain `->withoutOverlapping()->onOneServer()`.

### Scheduled Recurring Jobs (`routes/console.php`)

| Command | Schedule | Queue | Purpose |
| :--- | :--- | :--- | :--- |
| `citsci:reclaim-task-leases` | Every minute | `critical` | Releases `ongoing` tasks whose claim lease expired without submission. |
| `horizon:snapshot` | Every 5 minutes | `critical` | Captures Horizon throughput, wait-time, and failed-job metrics. |
| `citsci:build-outbox-snapshots` | Hourly | `default` | Regenerates W3C `AnnotationCollection` outbox feeds, outbound IIIF Change Discovery, and citable snapshots for retired campaigns. |
| `citsci:harvest-iiif-changes` | Hourly | `low` | Polls IIIF Change Discovery streams, checkpoints cursors, and dispatches `IngestIiifResourceJob`. |
| `citsci:sync-museum-deltas` | Daily `01:30` | `low` | Dispatches rate-limited (`museum-api`) museum delta sync jobs. |
| `citsci:backup-db` | Daily `02:30` | — | Gzipped `pg_dump` backup to `BACKUP_DISK`. |
| `citsci:prune-orphaned-artifacts` | Daily `03:30` | `low` | Prunes expired enrichment payloads, temporary ZIP masks, abandoned `imports/`, and drafts past retention. |

### Event-Driven Queued Jobs (`app/Jobs/`)

| Queue | Job Timeout | Job Class | Purpose |
| :--- | :--- | :--- | :--- |
| `critical` | `90s` | `EvaluateTaskConsensusJob` | Checks replication target, runs consensus, retires tasks, triggers next stage, and dispatches progress/search sync. |
| `critical` | `120s` | `ReduceTaskConsensus` | Runs Tier-1 PostGIS `ST_ClusterDBSCAN` and Tier-2 Python sidecar/local text reduction; writes consensus `Result` and `Annotation`. *(Horizon `supervisor-critical` timeout is `120s`.)* |
| `critical` | `30s` | `BroadcastCampaignProgressJob` | Broadcasts lightweight state deltas over Reverb (`CampaignProgressUpdated`). |
| `critical` | `30s` | `RefreshProjectStatistics` | Coalesces per-project dashboard refreshes (~5s window) and notifies clients. |
| `default` | `300s` | `IngestProjectSourceJob` | Parses CSV/JSON-LD, IIIF Manifests, or legacy exports into `Task` rows with licence flags. |
| `default` | `300s` | `RunPreEnrichmentJob` | Calls `CompositePreEnricher` to attach draft HTR/VLM fields to `task.info`. |
| `default` | `120s` | `SyncSearchIndexJob` | Syncs flattened project metadata, paradata, and geo coordinates to Meilisearch. |
| `default` | `300s` | `BuildCitableSnapshotJob` | Builds W3C `AnnotationCollection` JSON-LD, credit manifests, and outbound IIIF Change Discovery entries. |
| `default` | `300s` *(supervisor)* | `ScoreCalibrationRun` | Scores honeypot runs and updates per-project/category EWMA `ContributorReliability`. |
| `default` | `120s` | `ImportNhlePage` | Fetches one bounded page of Historic England NHLE search results. |
| `default` / `low` | `120s` | `RunTaskImporter` | Runs queued importers (`ImportTasksFromCsv`, `ImportTasksFromJson`, `ImportTasksFromGoogle`, URL list, API, Flickr, IIIF, Linked Art). |
| `low` | `600s` | `CompositePhotogrammetryMasksJob` | Sends consensus W3C polygons to the Python sidecar for binary/alpha-mask PNG ZIP bundles. |
| `low` | `300s` | `IngestIiifResourceJob` | Rate-limited incremental IIIF Change Discovery create/update/delete ingestion. |
| `low` | `120s` | `ImportMuseumSearchPage` | Fetches one bounded page of museum API search results for bulk imports. |
| `low` | `600s` | `SyncMuseumConnectorDeltaJob` | Rate-limited institutional museum API delta sync. |

---

## Trust Boundaries

- **Custom HTML (`custom_html`)**: Executes project-supplied scripts inside a sandboxed iframe with `allow-scripts` and **without** `allow-same-origin`. Scripts can read supplied task data and make browser-permitted network requests. The parent accepts save/skip messages only from its active iframe. Responses enforce same-origin framing, block plugins, and restrict base URLs. Because this CSP intentionally does **not** restrict scripts or browser network access, limit presenter authoring to trusted users and review their code.
- **External requests (SSRF & DNS pinning)**: Enrichment image downloads/webhooks and generic API, Linked Art, and IIIF imports (including Change Discovery polling) accept only public HTTP(S) addresses. DNS answers are validated and pinned per request (requiring PHP cURL); proxies are bypassed and GET redirects are rechecked. HTTPS downgrades, cross-origin redirects with credentials, and webhook redirects are refused. Private/internal endpoints are unsupported. Enrichment sends task data to the configured provider—use HTTPS and trusted endpoints. Other integrations and browser requests are outside this policy; enforce egress controls at the network layer.
- **Credentials & secrets**: New task-import, museum bulk/delta, and Google import queue payloads are encrypted with `APP_KEY` (including failed-job payloads). Retain old keys in `APP_PREVIOUS_KEYS` during rotation until existing jobs drain. Existing queued/failed records, backups, and historical logs are not retroactively encrypted—review retention and rotate any exposed credentials. Import/enrichment errors avoid logging credentials or upstream response bodies, and validation avoids flashing keys/headers/tokens. Telescope omits outgoing HTTP and affected job entries; Pulse groups outgoing requests by host. These are not universal redaction guarantees: restrict access to queues, sessions, logs, monitoring, and backups, and store server-wide secrets in protected environment configuration or a secret manager.

---

## Internationalisation & Theming

- **UI Locales**: Configured in `config/citsci.php` — `en`, `es`, `fr`, `de`, `it`, `el`, and `ar` (RTL). `SetLocale` resolves locale from session → `users.locale` → `Accept-Language` → `en`. `HandleInertiaRequests` shares `i18n` from `lang/*.json`. Users switch via `POST /locale` (`<LocaleSwitcher />`) and components consume strings with `useTranslation()`.
- **Project Content Translations**: Projects store `default_locale` and a `translations` JSON map (`PUT /projects/{slug}/translations` for owners, co-creators, and admins). `$project->translated('name')` and `$project->availableLocales()` fall back cleanly to the default locale and base columns.
- **Pluggable Themes**: Drop-in institutional themes live under `themes/<slug>/` (`micropasts`, `heritage`, `default`) and control tokens, CSS, layout shell, partner strip, unrounded institutional logos, and SVG social footer. Select via `CITSCI_THEME` in `.env` (see [`themes/README.md`](themes/README.md)).

---

## Production Deployment

1. Copy [`.env.production.example`](.env.production.example) to `.env`. Set strong PostgreSQL, Meilisearch, and Reverb secrets, S3/R2/Azure credentials for `IMPORTS_DISK`, `AVATAR_DISK`, and `BACKUP_DISK`, a transactional mailer (e.g. `RESEND_API_KEY`), and any OAuth/Gemini/Flickr keys. Use shared object storage for `IMPORTS_DISK` in multi-node deployments so every worker reads the same staged uploads.
2. Build and start: `docker compose -f docker-compose.prod.yml up -d --build`
3. Migrate and index: `docker compose -f docker-compose.prod.yml exec app php artisan migrate --force` then `scout:sync-index-settings` and `scout:import "App\Models\Project"`.
4. Terminate TLS in front (Caddy, Nginx, or Cloudflare), proxying HTTPS and WSS to port `80`. The bundled Nginx config proxies `/app` and `/apps` to Reverb. Set `VITE_REVERB_*` to the browser-facing host, port, and scheme (read at runtime from Laravel config).
5. The `scheduler` service runs `routes/console.php` (lease reclamation, Horizon snapshots, IIIF/museum delta syncs, outbox snapshots, artifact pruning, and daily `citsci:backup-db` backups).

**Persistent storage**: Production Compose shares named volumes for `storage/app` and `storage/logs` across `app`, `horizon`, `reverb`, and `scheduler`. Nginx mounts `storage/app` read-only and serves only `storage/app/public` at `/storage/` (private files and imports stay unexposed). Framework caches remain container-local. Back up these volumes separately from PostgreSQL and object storage, and avoid `docker compose down -v` unless deleting all data. For multi-host clusters, set `IMPORTS_DISK=s3` (or another shared disk) and migrate pending uploads before restarting workers after changing the disk.

CI runs on every push and PR via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### Migrating an existing production installation to persistent storage

One-time runbook for the single-host Linux production Compose setup above (requires Bash, GNU `cp`/`diff`, Docker Compose, and sufficient disk space). Run from the application directory in a single shell and stop on any error. Confirm `POSTGRES_DB` matches the database in use (including any `DB_URL` override); if using an external database, back up and verify it with its own tooling. **Do not recreate containers before backing up their files.**

1. **Prepare and stop writes.** Enable maintenance mode at your external proxy/load balancer and block direct writers. Confirm the four app containers and PostgreSQL exist; keep `.env` and `APP_KEY` unchanged. Workers get up to 660 seconds to finish running jobs.

   ```bash
   set -euo pipefail
   COMPOSE=(docker compose -f docker-compose.prod.yml)
   "${COMPOSE[@]}" ps -a
   "${COMPOSE[@]}" stop nginx
   "${COMPOSE[@]}" stop -t 660 horizon scheduler reverb
   "${COMPOSE[@]}" stop -t 660 app
   ```

2. **Back up the old containers and database.** Creates a private directory outside the checkout; copy each service separately because older containers can hold divergent files under identical paths.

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

   `pg_restore --list` only checks readability. Verify by restoring into a **new disposable database** (stop rather than dropping anything if `createdb` or `pg_restore` fails):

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

   Back up any object-storage bucket separately (current objects only; use provider versioning/backups for history and keep credentials out of commands):

   ```bash
   S3_BUCKET='replace-with-your-bucket-name'
   aws s3 sync "s3://$S3_BUCKET/" "$BACKUP_DIR/object-storage/"
   # For R2/MinIO instead, use this command with the actual endpoint:
   # aws --endpoint-url 'https://your-endpoint' s3 sync "s3://$S3_BUCKET/" "$BACKUP_DIR/object-storage/"
   ```

3. **Stage and review the merge.** First copy wins; later copies never overwrite. Review **every** difference (including types and symlinks) and resolve conflicts explicitly in `$STAGE`; originals stay untouched in `$BACKUP_DIR`.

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

   `Only in` merged is expected when another service supplied a file; `Only in` a source, differing contents, or type/symlink mismatches require review. Select a chosen settings file explicitly:

   ```bash
   SERVICE=app
   RELATIVE_PATH=private/citsci_instance.json
   test -f "$BACKUP_DIR/$SERVICE/app/$RELATIVE_PATH"
   cp -a "$BACKUP_DIR/$SERVICE/app/$RELATIVE_PATH" "$STAGE/app/$RELATIVE_PATH"
   ```

   Or preserve a conflicting log under a separate name:

   ```bash
   test ! -e "$STAGE/logs/horizon-laravel.log"
   cp -a "$BACKUP_DIR/horizon/logs/laravel.log" "$STAGE/logs/horizon-laravel.log"
   ```

   Repeat per conflict and record your decisions. If switching `FILESYSTEM_DISK` or `IMPORTS_DISK` from S3 to `local`, also merge pending `imports/` from the bucket backup into `$STAGE/app/private/imports/` and review differences before changing `.env` (keep `APP_KEY`, `AVATAR_DISK`, and `BACKUP_DISK` unchanged):

   ```bash
   cp -a -n "$BACKUP_DIR/object-storage/imports/." "$STAGE/app/private/imports/"
   status=0
   diff -qr --no-dereference "$BACKUP_DIR/object-storage/imports" "$STAGE/app/private/imports" || status=$?
   if [ "$status" -gt 1 ]; then
     echo 'Comparison failed; stop and investigate.' >&2
     exit "$status"
   fi
   ```

4. **Build and populate the new volumes.** Keep traffic and workers stopped; start only `app` and inspect the volumes. On fresh volumes, only empty `storage/app/private`, `storage/app/public`, and `storage/app/imports` should exist—**stop if anything else is present**.

   ```bash
   "${COMPOSE[@]}" build app nginx horizon reverb scheduler
   "${COMPOSE[@]}" up -d --no-deps app
   "${COMPOSE[@]}" exec -T app sh -c 'find storage/app storage/logs -mindepth 1 -print'
   ```

   Stop `app`, copy staged files in, copy them back to verify contents and symlinks, and fix ownership and writability (both diffs must pass):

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

5. **Migrate and verify before reopening traffic.**

   ```bash
   "${COMPOSE[@]}" start app
   "${COMPOSE[@]}" exec -T app php artisan migrate --force --no-interaction
   "${COMPOSE[@]}" up -d --no-deps horizon reverb scheduler nginx
   "${COMPOSE[@]}" ps
   "${COMPOSE[@]}" exec -T app php artisan migrate:status --no-interaction
   "${COMPOSE[@]}" logs --tail=100 app horizon reverb nginx
   ```

   Verify existing settings, imports, public images, a test contribution, live updates, and worker logs before reopening the proxy. Retain backups until recovery has been tested. If any step fails, keep traffic blocked and backups intact.

### Deploying to Microsoft Azure

Includes Azure-ready configuration for **Azure Blob Storage** (`config/filesystems.php`), **Microsoft Entra ID (Azure AD)** (`config/services.php` + `/auth/azure/redirect`), and [`.env.azure.example`](.env.azure.example).

#### Recommended Azure Architecture

| Platform Component | Azure Service | Notes |
| :--- | :--- | :--- |
| **Web (`app` + `nginx`), `horizon`, `scheduler`, `reverb`** | **Azure Container Apps** *(or App Service / AKS)* | Build once from `Dockerfile.prod`, push to ACR, run 4 Container Apps (`php-fpm`+nginx, `php artisan horizon`, `php artisan schedule:work`, `php artisan reverb:start`). |
| **PostgreSQL 17 + PostGIS 3.5** | **Azure Database for PostgreSQL – Flexible Server** | Enable `postgis` in *Server Parameters → `azure.extensions`* and set `DB_SSLMODE=require`. |
| **Redis (Cache & Horizon Queues)** | **Azure Cache for Redis** | Connect via TLS (`REDIS_SCHEME=tls`, port `6380`); use separate instances/DBs for cache LRU vs. non-evicting queues. |
| **Avatars, Logos, Imports & Backups** | **Azure Blob Storage** | Install `azure-oss/storage-blob-laravel`, set `FILESYSTEM_DISK`, `IMPORTS_DISK`, `AVATAR_DISK`, `BACKUP_DISK` to `azure`, and set `AZURE_STORAGE_CONNECTION_STRING` + `AZURE_STORAGE_CONTAINER`. |
| **Search** | **Meilisearch** | Internal Container App with Azure Files volume, or Meilisearch Cloud. |
| **Transactional Email** | **Azure Communication Services (SMTP)** | `MAIL_HOST=smtp.azurecomm.net`, port `587`, TLS. |
| **Institutional SSO *(optional)*** | **Microsoft Entra ID (Azure AD)** | Install `socialiteproviders/microsoft-azure`, redirect URI `https://<your-domain>/auth/azure/callback`, set `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, `AZURE_TENANT_ID`. |

#### Step-by-Step Azure Setup

1. **Install optional Azure packages** (if using Blob Storage and/or Entra ID SSO):
   ```bash
   composer require azure-oss/storage-blob-laravel
   composer require socialiteproviders/microsoft-azure
   ```
   For Entra ID, register the Socialite listener in `AppServiceProvider::boot()`:
   ```php
   \Illuminate\Support\Facades\Event::listen(function (\SocialiteProviders\Manager\SocialiteWasCalled $event) {
       $event->extendSocialite('azure', \SocialiteProviders\Azure\Provider::class);
   });
   ```
2. **Enable PostGIS** on PostgreSQL Flexible Server:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
3. **Populate secrets** from [`.env.azure.example`](.env.azure.example) into Azure Key Vault / Container App secrets.
4. **Build and push the image to ACR**:
   ```bash
   az acr build --registry <your-acr> --image micropasts-citsci:latest --file Dockerfile.prod .
   ```
5. **Run migrations, search setup, and admin bootstrap**:
   ```bash
   php artisan migrate --force
   php artisan scout:sync-index-settings
   php artisan citsci:install
   ```
6. **Configure TLS & WebSockets**:
   - Enable **External Ingress** (target port `80`) on `web` with a custom domain and Azure-managed TLS certificate (`443`).
   - Enable **Internal Ingress** (target port `8081`) on `reverb` (`php artisan reverb:start --host=0.0.0.0 --port=8081`).
   - Proxy `/app` from Nginx (or Application Gateway / Front Door) to the internal `reverb` FQDN:8081 with WebSocket upgrade headers (`proxy_http_version 1.1`, `Upgrade $http_upgrade`, `Connection "Upgrade"`).
   - Point `REVERB_HOST`/`REVERB_PORT`/`REVERB_SCHEME` to the internal Reverb endpoint; set `VITE_REVERB_HOST=<your-domain>`, `VITE_REVERB_PORT=443`, and `VITE_REVERB_SCHEME=https` for browsers.

See [`themes/README.md`](themes/README.md) for creating custom institutional themes.

---

## Linux Webserver Setup (Nginx + PHP 8.4-FPM)

For bare-metal Ubuntu/Debian deployments without Docker:

1. **Install packages**: `nginx`, `php8.4-fpm` (`pgsql`, `redis`, `mbstring`, `xml`, `curl`, `zip`, `gd`, `intl`, `bcmath`), `postgresql` + `postgis`, `redis-server`, `nodejs` (20+), `composer`, and `supervisor`.
2. **Configure Nginx** (`/etc/nginx/sites-available/micropasts`):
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
   Enable the site and add TLS with Certbot:
   ```bash
   sudo ln -s /etc/nginx/sites-available/micropasts /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d your-domain.example
   ```
3. **Run workers & scheduler**:
   - Supervise `php artisan horizon` and `php artisan reverb:start` with **Supervisor** (or `systemd`).
   - Add Laravel's scheduler to `crontab -e` as `www-data`:
     ```cron
     * * * * * cd /var/www/micropasts && php artisan schedule:run >> /dev/null 2>&1
     ```

---

## Updating Code on a Deployed Server

Back up and verify PostgreSQL, application/log volumes, and any object storage before upgrading. If upgrading from container-local storage, complete the migration runbook in [Production Deployment](#production-deployment) before recreating containers.

### Docker Compose (`docker-compose.prod.yml`)

```bash
COMPOSE="docker compose -f docker-compose.prod.yml"

# Pull reviewed changes and rebuild images
git fetch origin main
git pull --ff-only origin main
$COMPOSE build app nginx horizon reverb scheduler

# Stop workers, migrate, and restart services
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

---

## Enterprise Hardening & Verification

### Observability, Health & CI Gates

- **Deep Readiness Probe (`GET /health/ready`)**: Implemented in `App\Http\Controllers\HealthController@ready`, verifying live database (`SELECT 1`) and cache connectivity. Returns `200` (`status: ok`) when healthy or `503` (`status: degraded`) on failure, bypassing maintenance/invite-only/setup middleware for orchestrator and load-balancer probes.
- **Request Correlation IDs**: `App\Http\Middleware\RequestId` reads or generates an `X-Request-Id` UUID for every request, attaches it to `Log::withContext(['request_id' => ...])`, and echoes `X-Request-Id` on every response.
- **Structured JSON Logging**: A `json` log channel in `config/logging.php` (Monolog `JsonFormatter` on `php://stderr`) enables containerized log shipping (`LOG_CHANNEL=json`) with automatic `request_id` correlation.
- **CI Quality & Security Gates**: `.github/workflows/ci.yml` enforces `./vendor/bin/pint --test`, `composer audit --no-dev`, `npm audit --omit=dev --audit-level=high`, TypeScript typechecking, API-doc/install-guide tests, PHPUnit, and Playwright E2E smoke tests.
- **Static Analysis**: `phpstan.neon` is configured at level 5 for `app/` and `routes/`.

### Running All Enterprise Tests & Checks

```bash
# 1. Code style & static analysis
./vendor/bin/pint --test
./vendor/bin/phpstan analyse   # requires: composer require --dev larastan/larastan

# 2. Dependency security audits
composer audit --no-dev
npm audit --omit=dev --audit-level=high

# 3. Frontend typecheck, build & JS unit tests
npm run typecheck
npm run test:install-guide
npm run test:api-docs
npm run test:georeference

# 4. Backend PHPUnit suite (with in-memory cache/session/queue if Redis is not running locally)
CACHE_STORE=array SESSION_DRIVER=array QUEUE_CONNECTION=sync TELESCOPE_ENABLED=false php artisan test

# 5. End-to-end Playwright smoke suite (requires running app server)
npm run test:e2e
```

---

## License & Development

MicroPasts CitSci is open-source software licensed under the [MIT License](LICENSE.md).

This project was developed through a collaborative workflow combining human software engineering with AI coding assistants—specifically Google Antigravity and GitHub Copilot (with Antigravity and Claude prompts included where used). All architectural decisions, data integrations, testing, and final code reviews were performed by the human maintainer(s).


## Enterprise & API Governance

- **Static Analysis (Larastan):** PHPStan/Larastan (level 5) is enforced in CI via `./vendor/bin/phpstan analyse --memory-limit=1G` using [phpstan.neon](phpstan.neon) and [phpstan-baseline.neon](phpstan-baseline.neon).
- **Health & Readiness Probes:**
  - `GET /up` — lightweight application liveness probe.
  - `GET /health/ready` — readiness probe verifying database and cache/Redis connectivity.
- **Request Correlation:** `App\Http\Middleware\RequestId` attaches `X-Request-Id` to every request/response and injects `request_id` into `Log::withContext(...)`.
- **Idempotency Keys:** `App\Http\Middleware\IdempotencyKey` caches non-5xx responses for `POST`/`PUT`/`PATCH`/`DELETE` API requests carrying an `Idempotency-Key` header (24h TTL) and replays them with `X-Idempotency-Replayed: true`.
- **Webhook Deliveries, Signing & Dead-Letter Replay:**
  - `App\Services\WebhookDispatcher` and `App\Jobs\DeliverWebhookJob` sign payloads with HMAC-SHA256 (`X-Webhook-Signature-256`), log every attempt in `webhook_deliveries`, retry with exponential backoff (up to 5 attempts), and transition exhausted deliveries to `dead_letter`.
  - Authenticated project owners/admins can inspect deliveries (`GET /api/v1/projects/{project}/webhook-deliveries?status=dead_letter`) and replay failed/dead-lettered deliveries (`POST /api/v1/projects/{project}/webhook-deliveries/{delivery}/replay`).

### Install & Upgrade Impact

- **Fresh installs:** No new environment variables or manual steps are required. `php artisan migrate --force` creates the `webhook_deliveries` table automatically, and `larastan/larastan` is a `require-dev` dependency (excluded in production `--no-dev` installs).
- **Upgrading existing instances:**
  1. Run `php artisan migrate --force` (additive `webhook_deliveries` table only; existing `webhooks` rows are untouched).
  2. Run `php artisan optimize:clear` (or re-run `config:cache` and `route:cache`) to pick up the `IdempotencyKey` middleware and new webhook-delivery routes.
  3. Ensure your queue worker / Horizon is running to process `DeliverWebhookJob` deliveries and retries.
  4. **Zero breaking changes:** `Idempotency-Key` is opt-in per request.
