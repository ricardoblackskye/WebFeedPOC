# Issue #423 Design Spec: Homepage Responsive Design Fixes & Curated Antiques Carousel

**Issue:** `ricardoblackskye/WebFeedPOC#423` — *New layout responsive design issues*
**Branch:** `fix/homepage-responsive-423` (branched from `origin/main` @ `84ba9bf`)
**Date:** 2026-12-27

## 1. Problem & Goal

Following the new homepage editorial layout (`#420` / PR `#422`), testing on desktop resize and mobile viewports uncovered four responsive and interaction issues:

1. **Mobile product tiles overflow on the right after returning from product details:**
   - `.pagination` uses `display: flex` without `flex-wrap: wrap`, giving `Previous 1 2 3 4 5 … 9 Next` an unbreakable intrinsic width of ~532px.
   - `.app-main` uses `grid-template-columns: 1fr` on `<= 968px` (and `1fr 350px` on desktop), where `1fr` resolves to `minmax(auto, 1fr)`, and `.products-section` lacks `min-width: 0`. As a result, `.products-section`, `.product-list`, and every `.product-card` stretch to ~532px (`document.scrollingElement.scrollWidth === 548px`) on 320px–414px phones.
   - On initial load of `/`, mobile browsers zoom out to fit the 548px page. Navigating to `/products/:slug` (which has no pagination and fits the device viewport at `1.0` scale) resets the mobile zoom to `1.0`. Navigating back to `/` preserves the `1.0` scale while product cards render at 532px wide, clipping ~150px off the right edge until the user manually pinch-zooms out.
2. **2a — Header gold wordmark overlaps adjacent navigation links when resizing down:**
   - `.app-header-bar` uses `grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)`. The three left links (`Shop collection`, `Curated antiques`, `Textiles`) exceed their `1fr` track and collide with `.app-header-brand` across intermediate viewport ranges (`1025px–1165px`, `769px–905px`, and `641px–705px`).
3. **2b — Stacked hero copy stays left-aligned above the centered hero image:**
   - At `width <= 900px`, `.home-hero-inner` collapses from two columns to one column (`.home-hero-copy` stacked above `.home-hero-figure`), but `.home-hero-copy` remains left-aligned and `.home-hero-tagline` (`max-width: 26rem`) lacks horizontal auto margins.
4. **2c — Curated Antiques ("Recent Acquisitions") row shows a horizontal scrollbar and lacks arrow buttons:**
   - `.curated-track` uses `overflow-x: auto; scrollbar-width: thin;` with no arrow controls. The row currently renders mock items via `HomeLanding`'s `curatedItems` prop and will later receive live Wix items.

### Confirmed User Decisions

1. **Mobile product grid:** Eliminate horizontal overflow at the CSS Grid/Flex source so product tiles automatically fit the viewport (`scrollWidth === clientWidth`) at every phone width (`>= 320px`), including after round-trip navigation (`/` → `/products/:slug` → back to `/`).
2. **Header medium-width layout (2a):** Keep the single-row 3-column bar on wide desktops (`width >= 1181px`), switch to a centered **two-tier bar** on medium screens (`641px <= width <= 1180px` — centered gold wordmark on top row, centered inline link row underneath), and preserve the existing compact hamburger bar on phones (`width <= 640px`).
3. **Stacked hero alignment (2b):** Center `.home-hero-copy` (title, kicker, tagline, and *"Explore the new collection →"* CTA) and `.archive-quote` when stacked into a single column at `width <= 900px`.
4. **Curated Antiques arrow carousel (2c):** Hide the horizontal scrollbar completely while keeping native smooth horizontal scrolling and touch swiping; always flank the row with left and right arrow buttons that smoothly scroll the track and disable (dim) when at their respective boundary or when all items fit without scrolling.

---

## 2. Component & Styling Design

### 2.1 Mobile Product Grid & Pagination Snap-to-Fit

**Files:** `src/App.css`, `src/components/ProductList.css`, `src/components/ProductCard.css`, `src/components/Pagination.css`

- **`src/App.css`:**
  - Change `.app-main` desktop template from `grid-template-columns: 1fr 350px;` to `grid-template-columns: minmax(0, 1fr) 350px;`.
  - Change `@media (width <= 968px)` `.app-main` template from `grid-template-columns: 1fr;` to `grid-template-columns: minmax(0, 1fr);`.
  - Add `.products-section { min-width: 0; }` so no wide child inside the outlet can expand the primary column beyond the viewport.
- **`src/components/ProductList.css`:**
  - Update `.product-list` base template to `grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));`.
  - Update `@media (width <= 479px)` `.product-list` to `grid-template-columns: minmax(0, 1fr);`.
  - Update `@media (width >= 480px) and (width <= 768px)` `.product-list` to `grid-template-columns: repeat(2, minmax(0, 1fr));`.
- **`src/components/ProductCard.css`:**
  - Add `min-width: 0;` to `.product-card` so long unbroken product titles or metadata never push card widths past their track.
- **`src/components/Pagination.css`:**
  - Add `flex-wrap: wrap;` to `.pagination` and `flex-wrap: wrap; justify-content: center;` to `.pagination-pages`.
  - Add `@media (width <= 479px)` rules tightening `.pagination` gap (`0.35rem`), `.pagination-btn` padding (`0.45rem 0.7rem`) and font-size (`0.78rem`), and `.pagination-page` / `.pagination-ellipsis` dimensions (`32px`) so multi-page controls wrap cleanly inside 320px–414px viewports.

### 2.2 Responsive Two-Tier Header Bar (`641px`–`1180px`)

**File:** `src/App.css` (no duplicate DOM nodes in `src/App.jsx`, preserving `#primary-nav`, `.app-nav-left`, `.app-nav-right`, and `.cart-btn` selectors)

- **Wide desktop (`width >= 1181px`):**
  - Unchanged 3-column grid (`grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-areas: 'left brand right';`) where left and right link groups have ample clearance beside the centered gold wordmark.
- **Medium screens (`@media (width >= 641px) and (width <= 1180px)`):**
  - Switch `.app-header-bar` to `display: flex; flex-wrap: wrap; justify-content: center; align-items: center; row-gap: 0.55rem; column-gap: 1.25rem; padding: 0.65rem 1.25rem;`.
  - Promote `.app-header-brand` to the full-width top row via `order: -1; flex: 0 0 100%;` so the gold wordmark sits centered on Row 1 (`width: clamp(160px, 24vw, 240px)`).
  - `.app-nav-left` and `.app-header-right` flow naturally side-by-side on Row 2, centered together as one visual navigation row (`Shop collection · Curated antiques · Textiles · Our Story · The Journal · Basket (N)`), with `flex-wrap: wrap; justify-content: center;` on `.app-nav` and `.app-header-right` so even narrow tablets (`641px`) or zoomed text wrap cleanly with zero overlap and zero horizontal overflow.
  - At `641px <= width <= 768px`, tighten `column-gap` and `.app-nav` / `.app-header-right` `gap` to `0.85rem` with readable `0.66rem` uppercase tracking (`letter-spacing: 0.1em`).
- **Phones (`@media (width <= 640px)`):**
  - Existing compact grid (`'toggle brand basket'` + collapsible `'navleft'` / `'navright'` rows) remains intact, keeping `.nav-toggle` hidden at `>= 641px` and visible at `<= 640px`.

### 2.3 Centered Stacked Hero & Quote Copy (`<= 900px`)

**File:** `src/components/HomeLanding.css`

- Inside `@media (width <= 900px)` (the exact breakpoint where `.home-hero-inner` and `.archive-band-inner` switch from 2 columns to 1 column):
  - `.home-hero-copy { text-align: center; }`
  - `.home-hero-tagline { margin-inline: auto; }`
  - `.archive-quote { text-align: center; }`
- Desktop (`width > 900px`) retains the editorial left-aligned copy column beside the right-hand hero figure and archive tiles.

### 2.4 Curated Antiques Scrollbar-Free Arrow Carousel

**Files:** `src/components/HomeLanding.jsx`, `src/components/HomeLanding.css`

- **DOM Structure (`HomeLanding.jsx`):**
  - Wrap `<ul className="curated-track" ref={trackRef} onScroll={updateScrollState}>` inside `<div className="curated-carousel">`, flanked by two buttons:
    - Left button: `<button type="button" className="curated-arrow curated-arrow-prev" aria-label="Scroll curated antiques left" onClick={() => scrollTrack(-1)} disabled={!canScrollLeft}>&#8592;</button>`
    - Right button: `<button type="button" className="curated-arrow curated-arrow-next" aria-label="Scroll curated antiques right" onClick={() => scrollTrack(1)} disabled={!canScrollRight}>&#8594;</button>`
- **Scroll State & Wix Data Readiness (`HomeLanding.jsx`):**
  - `updateScrollState()` inspects `trackRef.current`:
    - `const { scrollLeft, scrollWidth, clientWidth } = el`
    - `canScrollLeft = scrollLeft > 1`
    - `canScrollRight = scrollLeft + clientWidth < scrollWidth - 1`
  - Synced inside `useEffect` on mount, whenever `curatedItems` changes (so async Wix items arriving after initial render immediately recalculate `canScrollLeft` / `canScrollRight`), on window `resize`, and via `ResizeObserver` (when available in `globalThis`, guarded safely for JSDOM/SSR).
  - `scrollTrack(direction)` computes step size from the first `.curated-card` width plus computed column/flex `gap` (falling back to `Math.max(clientWidth * 0.75, 240)` when layout metrics are zero in JSDOM), and calls `el.scrollBy({ left: direction * step, behavior: 'smooth' })`.
- **Styling (`HomeLanding.css`):**
  - `.curated-carousel`: `display: flex; align-items: center; gap: 0.75rem; max-width: 1400px; margin: 0 auto; padding: 0 1.5rem;` (`padding: 0 0.75rem; gap: 0.5rem;` at `<= 640px`).
  - `.curated-track`: `flex: 1 1 auto; min-width: 0; display: flex; gap: 1.75rem; list-style: none; margin: 0; padding: 0.25rem 0; overflow-x: auto; scroll-behavior: smooth; scrollbar-width: none;` plus `.curated-track::-webkit-scrollbar { display: none; }` so no scrollbar is ever painted underneath the items while touch/trackpad swiping continues to work.
  - `.curated-arrow`: circular/square editorial button (`flex: 0 0 auto; width: 40px; height: 40px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; border: 1px solid var(--color-forest-slate); background-color: var(--color-quote-band); color: var(--color-charcoal); font-size: 1.1rem; line-height: 1;`) with high-contrast hover (`background-color: var(--color-header-bar); border-color: var(--color-header-bar); color: var(--color-linen);`) and `:disabled` state (`opacity: 0.35; cursor: not-allowed;` without hover fill). On phones (`<= 479px`), size compactly to `36px × 36px` so arrows flank the track cleanly at `320px`.

---

## 3. Testing & Verification Strategy

1. **Unit Tests (`src/components/HomeLanding.test.jsx`):**
   - Renders both `"Scroll curated antiques left"` and `"Scroll curated antiques right"` arrow buttons flanking `.curated-track`.
   - Disables both arrows when `scrollWidth <= clientWidth` (e.g., when all items fit on screen or in default zero-width JSDOM), enables right arrow when `scrollWidth > clientWidth` at `scrollLeft = 0`, enables both mid-scroll, and disables right arrow at the end.
   - Clicking right/left arrow invokes `scrollBy` with positive/negative horizontal `left` offset and `behavior: 'smooth'`.
   - Recalculates arrow disabled state when `curatedItems` prop updates (simulating async Wix data arrival).
2. **Theme & CSS Contract Tests (`tests/brand-theme.test.js`):**
   - Asserts `.curated-track` sets `scrollbar-width: none` (not `thin`) and hides `::-webkit-scrollbar`.
   - Asserts `.home-hero-copy` centers text inside `@media (width <= 900px)`.
   - Asserts `.app-main` and `.product-list` use `minmax(0, 1fr)` tracks and `.products-section` sets `min-width: 0`.
3. **Playwright E2E (`e2e/responsive-shell.spec.ts`):**
   - Preserves all existing 320px, 480px, 640px/641px, 768px, and 1280px shell checks.
   - Adds a mobile round-trip regression test (`375px`): navigate `/` → click `.product-card-link` → wait for `.product-page` → `page.goBack()` → assert `expectNoHorizontalScroll(page)` and `.product-card` bounding box fits evenly inside the viewport (`left >= 0`, `right <= 375`, symmetric left/right margins).
   - Adds a header resize sweep (`1280px`, `1150px`, `1024px`, `900px`, `768px`, `641px`) asserting zero bounding-box intersection between `.app-header-brand` and any visible `.app-nav a` or `.cart-btn`.
4. **CI / Linter Guardrails:**
   - `npm run lint`, `npm run typecheck`, `npx vitest run`, `npx playwright test e2e/responsive-shell.spec.ts`, and `npm run build` (including prerender).
   - Conform to MegaLinter Stylelint rules (blank line before comments, range media queries, no redundant longhands, no descending specificity) and StandardJS rules on `.js` test files.
