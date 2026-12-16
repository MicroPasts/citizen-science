# Accessibility Audit Report — `pybossa-laravel`

**Scope**: This audit covers the `pybossa-laravel` React/Inertia frontend (`resources/js/**`, `resources/css/app.css`), including its 3D viewer integration (`Heritage3dPresenter.tsx`, `ShadowPortal.tsx`), task presenters, modals, editors, and layouts. The upstream `@micropasts/glb-model-viewer` (`^1.0.36`) npm package is an external dependency and is noted only where `pybossa-laravel` wraps it.

---

## Executive Summary

| Severity | Count | Primary Areas |
| :--- | :---: | :--- |
| **Critical** | 3 | Modal focus trapping & restoration, keyboard-inaccessible `title`-only tooltips, focus indicator removal |
| **High** | 6 | Missing ARIA states (`aria-pressed`, `aria-live`, `role="alert"`), unassociated form `<label>`s, icon-only buttons without accessible names |
| **Medium** | 5 | Hit-target sizes (< 24×24 CSS px), color-only active states, missing skip-to-content links & `aria-current`, Shadow DOM focus/theme boundary |
| **Low** | 2 | Redundant `title` attributes, decorative glyphs/SVGs needing `aria-hidden="true"` |

---

## Structured Audit Findings

### 1. Tooltips & Descriptions (WAI-ARIA Tooltip Pattern & WCAG 1.4.13 / 2.1.1)

| ID | Severity | File / Component | WCAG / ARIA | Current Issue | Proposed Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A11Y-01** | **Critical** | `resources/js/Components/MarkdownEditor.tsx` (L121–169) | WCAG 1.4.13, 2.1.1, 4.1.2; WAI-ARIA Tooltip | Toolbar buttons (`B`, `I`, `H2`, `• List`, `Link`, `</>`) rely solely on raw HTML `title` attributes (`title="Bold"`, `title="Inline Code"`, etc.). Native `title` tooltips do not appear on keyboard focus, cannot be dismissed with `Escape`, and leave symbol buttons like `</>` with poor accessible names. | Add explicit `aria-label` on each button and replace raw `title` with a reusable accessible `Tooltip` component (`role="tooltip"`, linked via `aria-describedby`, triggered on hover + `focus`/`blur`, dismissible via `Escape` without moving focus, and hoverable). |
| **A11Y-02** | **High** | `resources/js/Presenters/OcrTranscriptionPresenter.tsx` (L155–166) | WCAG 1.4.13, 2.1.1; WAI-ARIA Tooltip | The `Ink Boost` toggle button uses `title="Boost contrast for faded ink"` as its only description; keyboard and touch users never see it. | Replace `title` with an `aria-describedby` tooltip (`role="tooltip"`) that opens on hover/focus and dismisses on `Escape`. |
| **A11Y-03** | **Medium** | `resources/js/Components/ProjectMediaModal.tsx` (L80–84), `resources/js/Components/UserAvatar.tsx` (L61–72), `resources/js/Pages/Projects/Manage.tsx` (L752) | WCAG 1.4.13, 4.1.2 | Icon-only triggers (`UserAvatar`, `Manage.tsx` remove field/question buttons, compact `ProjectMediaModal`) use raw `title` attributes instead of accessible tooltips; `UserAvatar` and `Manage.tsx` also omit `aria-label`. | Add explicit `aria-label` on icon-only buttons and use a keyboard-accessible `role="tooltip"` + `aria-describedby` pattern where hover hints are desired. |

---

### 2. ARIA Roles, Names, States & Live Regions (WAI-ARIA & WCAG 4.1.2)

| ID | Severity | File / Component | WCAG / ARIA | Current Issue | Proposed Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A11Y-04** | **High** | `resources/js/Presenters/Heritage3dPresenter.tsx` (L59–60, L123–126) | WCAG 4.1.3 (Status Messages), 4.1.2 | Loading (`Loading 3D heritage asset…`, `Loading 3D GLB viewer…`), error states (`if (error) return ...`), and annotation list changes (pin added/removed) are rendered in plain `<div>`s with no `aria-live="polite"` or `role="alert"`. | Add `role="status" aria-live="polite"` to loading/status containers, `role="alert"` to error banners, and a polite live region announcing annotation creation/deletion. |
| **A11Y-05** | **High** | `resources/js/Presenters/Heritage3dPresenter.tsx` (L210–220) | WCAG 4.1.2, 2.5.8 | The remove-annotation button renders only `×` with no `aria-label`. Screen readers announce `"times button"` without identifying which annotation will be deleted. | Add `aria-label={`Remove annotation ${a.body?.title || `#${idx + 1}`}`}` and mark `×` with `aria-hidden="true"`. |
| **A11Y-06** | **High** | `resources/js/Presenters/Heritage3dPresenter.tsx` (L229–283), `resources/js/Components/ProjectSurveyModal.tsx` (L136–150), `resources/js/Components/MarkdownEditor.tsx` (L90) | WCAG 1.3.1, 4.1.2 | Form `<label>` elements (`Surface Quality`, `Completeness`, `Paradata / Provenance Notes`, survey questions, markdown editor label) are not programmatically associated with their `<select>` / `<textarea>` controls via `htmlFor` + `id`. | Use `React.useId()` to bind every `<label htmlFor={id}>` to its corresponding control `id` (and `aria-required="true"` where required). |
| **A11Y-07** | **High** | `resources/js/Presenters/OcrTranscriptionPresenter.tsx` (L155–166), `resources/js/Components/MarkdownEditor.tsx` (L95–116) | WCAG 4.1.2 | Toggle controls (`Ink Boost` in OCR presenter; `Write` / `Preview` mode buttons in `MarkdownEditor`) do not expose state via `aria-pressed`. | Add `aria-pressed={highContrast}` to `Ink Boost`, and `aria-pressed={mode === 'write'}` / `aria-pressed={mode === 'preview'}` to `Write`/`Preview`. |
| **A11Y-08** | **High** | `resources/js/Layouts/AppLayout.tsx` (L249–255) | WCAG 4.1.3 | Flash success/error banners are plain `<div>` elements without `role="status"` / `aria-live="polite"` (for success) or `role="alert"` (for errors). | Add `role="status" aria-live="polite"` to success flash banners and `role="alert"` to error flash banners. |
| **A11Y-09** | **Low** | `resources/js/Components/ProjectMediaModal.tsx` (L76), `resources/js/Components/ProjectSurveyModal.tsx` (L138) | WCAG 1.1.1, 4.1.2 | Decorative Unicode symbols (`♪`, `▶`, `×`) and required asterisks (`*`) are exposed to screen readers. | Wrap decorative glyphs in `<span aria-hidden="true">` and use `aria-required="true"` on required fields. |

---

### 3. Keyboard Navigation & Focus Management (WCAG 2.1.1, 2.4.3, 2.4.7, 2.4.11)

| ID | Severity | File / Component | WCAG / ARIA | Current Issue | Proposed Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A11Y-10** | **Critical** | `resources/js/Components/ProjectMediaModal.tsx` (L126–187), `resources/js/Components/ProjectSurveyModal.tsx` (L105–127), `resources/js/Components/UserAvatar.tsx` (L74–103) | WCAG 2.1.2, 2.4.3; WAI-ARIA Dialog | All three modals render `role="dialog" aria-modal="true"`, but none move focus into the dialog on open, trap `Tab`/`Shift+Tab` inside the dialog, or restore focus to the triggering button on close. `ProjectSurveyModal` also lacks an `Escape` key handler. | Implement a shared `useDialogFocus` hook: move focus into the dialog on open, trap `Tab`/`Shift+Tab` within focusable children, handle `Escape`, and restore focus to the previously focused element on close. |
| **A11Y-11** | **Critical** | `resources/js/Components/UserAvatar.tsx` (L69), `resources/js/Components/LocaleSwitcher.tsx` (L35), `resources/js/Components/MarkdownEditor.tsx` (L180), `resources/js/Presenters/OcrTranscriptionPresenter.tsx` (L259) | WCAG 2.4.7 (Focus Visible) | Multiple interactive controls apply `focus:outline-none` without providing a replacement `:focus-visible` ring or border change. | Replace bare `focus:outline-none` with `:focus-visible` rings globally in `app.css` and on all interactive controls. |
| **A11Y-12** | **Medium** | `resources/js/Themes/micropasts/Layout.tsx` (L125–165), `resources/js/Layouts/AppLayout.tsx` (L165–246) | WCAG 2.1.1, 2.4.1, 2.4.3 | Neither layout provides a `"Skip to main content"` link; user dropdown menu lacks `aria-haspopup="menu"` and `Escape` dismissal with focus restoration; mobile nav drawer does not close on `Escape` or restore focus. | Add a visually hidden (`sr-only focus:not-sr-only`) skip link to `#main-content`, add `Escape` + focus restoration to dropdowns/mobile nav, and add `aria-current="page"` on active nav links. |
| **A11Y-13** | **Medium** | `resources/js/Presenters/ShadowPortal.tsx` (L22–34) | WCAG 2.4.3, 2.4.7, 2.4.11 | `ShadowPortal` attaches an open Shadow DOM with `overflow: hidden` and clears `shadow.innerHTML = ''` on CSS updates, which can clip focus outlines and destroy focus. | Update the `<style>` element in place without clearing `shadow.innerHTML` and inject accessible `:focus-visible` rules inside the shadow root. |

---

### 4. Visual & Target-Size Checks (WCAG 1.4.1, 1.4.3, 1.4.11, 2.5.8)

| ID | Severity | File / Component | WCAG / ARIA | Current Issue | Proposed Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A11Y-14** | **Medium** | `resources/js/Presenters/Heritage3dPresenter.tsx` (L210–220), `resources/js/Components/MarkdownEditor.tsx` (L121–168) | WCAG 2.5.8 (Target Size Minimum) | The `×` remove button in `Heritage3dPresenter` (~12×16 px) and toolbar buttons in `MarkdownEditor` (~20×20 px) fall below the 24×24 CSS px minimum hit-target size. | Enforce `min-w-6 min-h-6` (at least 24×24 CSS px) with `inline-flex items-center justify-center` on all icon/toolbar buttons. |
| **A11Y-15** | **Medium** | `resources/css/app.css` (L21–65, L120–124) | WCAG 1.4.3, 1.4.11 | `--theme-muted` in `[data-theme="museum"]` (`#78716c` on `#f7f3eb`) is ~4.3:1 (below 4.5:1). `select:focus` uses `color-mix(... 20%, transparent)` for its focus ring, failing 3:1 non-text contrast. | Darken `--theme-muted` in `museum` theme to `#57534e` (>6:1) and use a solid high-contrast `outline: 2px solid var(--theme-accent)` with `outline-offset: 2px` on `:focus-visible`. |
| **A11Y-16** | **Low** | `resources/js/Presenters/OcrTranscriptionPresenter.tsx` (L158–162), `resources/js/Components/MarkdownEditor.tsx` (L98–102) | WCAG 1.4.1 (Use of Color) | Active/pressed states on `Ink Boost` and `Write`/`Preview` rely primarily on background color fill changes without a non-color cue alongside `aria-pressed`. | Pair color fill with a distinct bottom border / underline or checkmark indicator alongside `aria-pressed`. |
