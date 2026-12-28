# Issue #431 Design Spec: About Us Top Company Details (`AboutLEcrinMaison`)

**Issue:** `ricardoblackskye/WebFeedPOC#431` — *About Us Top Details*
**Branch:** `feat/about-us-top-details-431` (branched from `origin/main` @ `c295c53`)
**Date:** 2026-12-28

## 1. Problem & Goal

The `/about` page (`src/pages/AboutPage.jsx`) currently displays the `'About Us'` heading (`h2.about-heading`) followed immediately by individual personal profiles from the `AboutUs` Wix CMS collection.

Issue #431 adds a rich company-level details section directly under `'About Us'` and above the individual personal sections, wired to a new Wix CMS collection (`AboutLEcrinMaison` — verified live on `VITE_WIX_CONTENT_CLIENT_ID`), alongside copy updates across `index.html`, `src/App.jsx`, `src/pages/AboutPage.jsx`, and `src/utils/structuredData.ts`.

### Live Wix CMS Schema Discovery

Live inspection of the Wix Content site (`VITE_WIX_CONTENT_CLIENT_ID`) confirmed:
- Internal Collection ID: **`AboutLEcrinMaison`** (PascalCase, matching `AboutUs`, `FooterPages`, and `HeaderJewelBox`; lowercase `aboutLEcrinMaison` returns `WDE0025`).
- First published row fields:
  - `_id`: item identifier
  - `_publishStatus`: `'PUBLISHED'`
  - `title`: simple text (e.g. `"About L'Écrin Maison"`)
  - `description`: simple text (e.g. `"Who are we?"`)
  - `image`: Wix media URI (`wix:image://v1/...`)
  - `imageAltText`: optional simple text (falls back to `title` or `"About L'Écrin Maison"` when omitted/blank)
  - `aboutDetails`: rich text HTML string (or `{ html, plainText }` object) supporting headings, paragraphs, lists, and inline images

---

## 2. Component & Styling Design

### 2.1 Wix Content Service (`src/services/wixContentService.js`)

- Add `export async function fetchAboutLEcrinMaison()` delegating to `fetchCollection('AboutLEcrinMaison')`.

### 2.2 About Page Composition (`src/pages/AboutPage.jsx`, `src/pages/AboutPage.css`)

- Call `useWixContent(fetchAboutLEcrinMaisonStable)` independently alongside `useWixContent(fetchAboutUsStable)`.
- Select the first published row from `AboutLEcrinMaison` (`!_publishStatus || _publishStatus.trim().toUpperCase() === 'PUBLISHED'`).
- Render `<section className="about-company" aria-labelledby="about-company-title">` between `<h2 className="about-heading">About Us</h2>` and `.about-items`:
  - **Card styling:** Warm Stone editorial card (`background: var(--color-surface); border: 1px solid var(--color-tile-border); border-top: 2px solid var(--color-gold); border-radius: 8px; padding: 2rem; margin-bottom: 3rem;`) using invariant dark tile ink (`--color-tile-heading`, `--color-tile-text`, `--color-tile-muted`, `--color-tile-accent`) per Issue `#417` in both light and dark OS modes.
  - **Fields rendered when present:**
    - Full-width feature image (`.about-company-image`, `max-height: 440px`, `object-fit: cover`, `border-radius: 6px`) via `resolveWixImageUrl(companyItem.image)` with `alt` from `imageAltText` → `title` → `"About L'Écrin Maison"`.
    - `<h3 id="about-company-title" className="about-company-title">` for `title`.
    - `<p className="about-company-description">` for `description`.
    - `.about-company-body` rendering `aboutDetails` (HTML string or `{ html, plainText }` object) with responsive image styling (`.about-company-body img { max-width: 100%; height: auto; border-radius: 6px; margin: 1rem 0; }`).
  - **Graceful degradation:** If `AboutLEcrinMaison` is empty or fails, `.about-company` is omitted while `.about-items` still renders normally. Page-level error/empty states appear only when neither collection has content.

---

## 3. Testing & Verification

1. `src/services/wixContentService.test.js`: verifies `fetchAboutLEcrinMaison()` queries `'AboutLEcrinMaison'`.
2. `src/pages/AboutPage.test.jsx`: verifies `.about-company` renders above `.about-items` with resolved Wix image, `imageAltText` (and `title` fallback), `title`, `description`, and rich HTML `aboutDetails`, skips `DRAFT` rows, and degrades gracefully when `AboutLEcrinMaison` is empty or fails.
3. `tests/brand-theme.test.js`: verifies `.about-company` uses Warm Stone (`var(--color-surface)`) and dark tile ink (never `var(--color-linen)` on Warm Stone).
4. `e2e/about.spec.ts`: verifies `.about-company` renders above `.about-items` when CMS data loads, plus full Vitest, ESLint, TypeScript, and Vite build checks.
