# Design Spec: L'Écrin Maison Brand Theme & Visual Identity (Issue #415)

**Date:** 2026-12-23
**Branch:** `feat/lecrin-maison-theme-415`
**Source Issue:** [GitHub Issue #415](https://github.com/ricardoblackskye/WebFeedPOC/issues/415)

---

## 1. Goal & Scope

Apply the **L'Écrin Maison** brand colour concept, typography system, custom vector logos/graphics, and domain identity (`www.lecrinmaison.co.uk`) from the Issue #415 style guide across the entire storefront, CMS pages, metadata, and prerendered SEO output.

### Brand Identity Cutover
- **Brand Name (`SITE_NAME`):** `L'Écrin Maison` (replaces `Antiques Marketplace`)
- **Tagline / Subtitle:** `Curated Antiques · Homeware · Objects of Curiosity` (replaces `Discover unique treasures from the past`)
- **Canonical Domain (`SITE_URL`):** `https://www.lecrinmaison.co.uk` (replaces `https://www.antiquesmarketplace.co.uk`)

---

## 2. Official Colour Palette & Semantic Tokens (`src/index.css`)

Mapped directly from Section 2 of the supplied L'Écrin Maison Brand Colour Concept:

| Swatch Name | Hex | Role |
| :--- | :--- | :--- |
| **Forest Slate** | `#2a332e` | Primary Brand Anchor — header banner, footer anchor, filter bar, primary headings & heavy linework |
| **Antique Brass Gold** | `#b2945b` | Accent & Finish — metallic foil trim, circular seal, borders, leaf flourishes, primary action accents |
| **Raw Natural Linen** | `#efe9dc` | Core Canvas — default page background |
| **Deep Charcoal** | `#1c1e1f` | Secondary Dark — body copy, price tags & specifications |
| **Warm Stone / Putty** | `#d8d1c4` | Supporting Neutral — card borders, dividers, secondary buttons & subtle panels |

### Supporting Derived Tokens
- `--color-gold-hover: #977942` (darker antique brass for hover/active states)
- `--color-gold-light: #cbb17e` (lighter antique brass for focus outlines and links on Forest Slate `#2a332e`)
- `--color-surface: #f7f3ea` (elevated linen card surface on `#efe9dc` canvas)
- `--color-text: #1c1e1f` (Deep Charcoal primary text)
- `--color-text-muted: #4a4f4c` (muted charcoal/slate text — > 7:1 contrast on `#efe9dc`)
- `--color-border: #d8d1c4` (Warm Stone borders)

### Default Theme & Dark-Mode Support
- **Default (`:root`):** **Raw Natural Linen (`#efe9dc`)** canvas with **Deep Charcoal (`#1c1e1f`)** text and **Forest Slate (`#2a332e`)** architectural anchors (header banner, footer, category/filter bar).
- **Dark Preference (`@media (prefers-color-scheme: dark)`):** Remaps semantic surface tokens (`--color-bg: #1c1e1f`, `--color-surface: #252b27`, `--color-text: #efe9dc`, `--color-text-muted: #d8d1c4`, `--color-border: rgb(178 148 91 / 28%)`) so users with dark OS themes still see an intentional L'Écrin Maison palette with WCAG AA contrast.

---

## 3. Typography System (`src/index.css`)

Aligned with Section 3 of the concept sheet:
- **Display Serif (Primary Headlines & Brand Wordmark):** `'Cormorant Garamond', 'EB Garamond', 'Garamond', serif` (`--font-display`)
- **Editorial Roman (Body Copy & Headings):** `'EB Garamond', 'Cormorant Garamond', 'Garamond', 'Baskerville', serif` (`--font-primary`)
- **Sub-Header & Specification Labelling (Tracked Uppercase Sans):** `'Montserrat', 'Lato', 'Gill Sans', sans-serif` (`--font-secondary`)
- Load `Cormorant Garamond`, `EB Garamond`, and `Montserrat` (+ `Lato`) from Google Fonts via `src/index.css`.

---

## 4. Custom Vector Assets (`public/`)

Created as crisp, lightweight inline-clean SVG files (no raster dependencies, instant load, crisp at retina DPR):

1. **`public/images/logo-seal.svg`** — Primary circular double-ring seal for light Linen backgrounds:
   - Double concentric Antique Brass Gold (`#B2945B`) rings, arched `L'ÉCRIN MAISON` along the top arc, arched `CURATED ANTIQUES & HOMEWARE` along the bottom arc, four-point Antique Brass Gold stars, and centered serif `L'É` monogram in Forest Slate (`#2A332E`).
2. **`public/images/logo-seal-dark.svg`** — Matching dark-banner variant for the Forest Slate (`#2A332E`) header banner:
   - Forest Slate (`#2A332E`) circular fill with double Antique Brass Gold (`#B2945B`) rings, gold arched lettering, gold four-point stars, and gold `L'É` monogram.
3. **`public/images/leaf-flourish.svg`** — Delicate Antique Brass Gold (`#B2945B`) botanical sprig ornament used symmetrically alongside the brand header wordmark (hidden on narrow phone screens `<= 479px` to preserve space).
4. **`public/favicon.svg`** — Crisp simplified `L'É` circular seal (Forest Slate `#2A332E` disc with Antique Brass Gold `#B2945B` ring and `L'É` monogram), wired in `index.html` replacing `/vite.svg`.

---

## 5. Layout & Component Harmonization

### 5.1 Header & Footer (`src/App.jsx`, `src/App.css`)
- **Header (`.app-header`):** Full-bleed framed **Forest Slate (`#2A332E`)** banner with double Antique Brass Gold (`#B2945B`) top/bottom hairline rules (inspired by Section 4's Brand Banner):
  - Displays `logo-seal-dark.svg` (`width="72" height="72"`, `alt=""` decorative alongside `<h1>`), `L'ÉCRIN MAISON` (`<h1>` in Antique Brass Gold `#B2945B` / Linen `#EFE9DC` with Display Serif tracking), optional flanking `leaf-flourish.svg` accents on tablet/desktop, and tracked uppercase subtitle `Curated Antiques · Homeware · Objects of Curiosity`.
  - Primary nav (`Shop`, `About`, `Architecture`) renders inside the Forest Slate header in Raw Natural Linen (`#EFE9DC`) with Antique Brass Gold hover/focus underline & visible `:focus-visible` outline.
  - Preserves exact mobile responsive shell (`<= 640px` hamburger `.nav-toggle`, `<= 768px` `.cart-btn` + slide-over drawer).
- **Footer (`.app-footer`):** Matching **Forest Slate (`#2A332E`)** band with Antique Brass Gold top accent border, Linen/Light-Brass footer navigation links (`Terms and Conditions | Privacy | Returns Policy | Contact Us`), and copyright text `© <year> L'Écrin Maison. All rights reserved.`

### 5.2 Storefront Controls (`CategoryFilter.css`, `SortControls.css`)
- `.category-filter` and `.sort-controls` sit inside a cohesive **Forest Slate (`#2A332E`)** panel with subtle Antique Brass Gold (`#B2945B`) trim:
  - Preserves **Story #242** (`var(--color-gold)` + `font-weight: 700` on category headings, buttons, search input, placeholder, and sort controls) while giving `var(--color-gold)` (`#B2945B` / `#CBB17E`) **>= 5:1 WCAG AA contrast** against Forest Slate `#2A332E`.
  - `.category-btn.active` keeps `background: var(--color-gold)` with Deep Charcoal `#1c1e1f` high-contrast text (updating `CategoryFilter.test.jsx` to accept `#1c1e1f` alongside `#1a1a1a`).
  - Preserves all `#111` responsive contracts (`font-size: 16px`, `min-height: 44px`, phone stack `<= 479px`).

### 5.3 Product Cards, Cart, Modals, & Pages
- **`ProductCard.css`, `ProductPage.css`, `ProductModal.css`, `Cart.css`, `Pagination.css`, `StockIndicator.css`:**
  - Cards and cart panels use `--color-surface` (`#f7f3ea` light / `#252b27` dark) with `1px solid var(--color-border)` (Warm Stone `#d8d1c4`).
  - Product titles & headings use Forest Slate (`#2a332e`) in light mode / Raw Natural Linen (`#efe9dc`) in dark mode; prices & specifications use Deep Charcoal (`#1c1e1f`) / Antique Brass accents matching the concept sheet.
  - Replace all hardcoded `#d4af37`, `#faf8f3`, `#2c2416`, and `#1a1a1a` legacy values across `OrderConfirmation.css`, `OrderHistory.css`, `AboutPage.css`, `FooterContentPage.css`, `ContactPage.css`, `ArchitecturePage.css`, and `ReleasenotesPage.css` with the new semantic tokens.

---

## 6. SEO, Metadata, & Pre-render Updates

- `src/utils/structuredData.ts`:
  - `SITE_NAME = "L'Écrin Maison"`
  - `SITE_URL = 'https://www.lecrinmaison.co.uk'`
- `index.html`:
  - Replace `/vite.svg` favicon with `/favicon.svg`.
  - Update `<title>`, `og:site_name`, `og:title`, `og:description`, `twitter:title`, and `twitter:description` to **L'Écrin Maison**.
- `scripts/prerender.mjs`:
  - Update `SITE_URL = 'https://www.lecrinmaison.co.uk'`.
- Page meta descriptions in `src/pages/AboutPage.jsx`, `src/pages/FooterContentPage.jsx`, `src/pages/ArchitecturePage.jsx`, `src/pages/ReleasenotesPage.jsx`, and `src/App.jsx`:
  - Reference `SITE_NAME` (`L'Écrin Maison`) instead of hardcoded `Antiques Marketplace`.
- `.lycheeignore`:
  - Keep existing entries and add `https://www.lecrinmaison.co.uk/` if needed for synthetic unit-test paths, plus `/favicon.svg` root-relative ignore (matching `/vite.svg`).

---

## 7. Global Constraints & Testing Strategy

- **No New Dependencies:** Pure CSS, SVG assets, and existing React/Vite stack.
- **SSR Safety:** Zero unguarded `window`/`document` usage; `npm run build:prerender` passes cleanly.
- **Single `<h1>` Invariant:** Only the header brand heading is `<h1>`.
- **Stylelint Compliance:** Range media queries (`@media (width <= 768px)`), space-separated `rgb(... / ...)` alpha, lowercase hex, strict ascending selector specificity (`no-descending-specificity`).
- **Tests to Update & Add:**
  - Unit tests: `src/App.test.jsx`, `src/utils/structuredData.test.ts`, `src/pages/ArchitecturePage.test.jsx`, `src/components/CategoryFilter.test.jsx`, `src/pages/footerRoutesSsr.test.jsx`, plus a new theme token & SVG asset test (`tests/brand-theme.test.js`) verifying palette hex codes in `src/index.css`, SVG assets in `public/`, and `favicon.svg` in `index.html`.
  - E2E tests: update brand assertions in `e2e/home.spec.ts` and `e2e/about.spec.ts` (`L'Écrin Maison`), and verify zero horizontal overflow (`e2e/no-scrollbar.spec.js`) and accessibility (`e2e/accessibility.spec.ts`).
  - Full CI gates: `npm run lint`, `npm run typecheck`, `npx vitest run`, `npm run build`, `npm run build:prerender`.
