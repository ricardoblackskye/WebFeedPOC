# Issue #425 Design Spec: Promoted Products in Curated Antiques Row

**Issue:** `ricardoblackskye/WebFeedPOC#425` — *Home page to section -Promoted products*
**Branch:** `feat/promoted-products-425` (rebased onto `origin/main` @ `2ff6479`)
**Date:** 2026-12-28

## 1. Problem & Goal

The homepage `Curated Antiques · Recent Acquisitions` carousel (`HomeLanding`, `#curated-antiques`) currently renders five hardcoded mock items from `src/data/curatedAntiques.js` with no links to product detail pages.

Issue #425 specifies:
- Wire the `Curated Antiques · Recent Acquisitions` scroll section to live Wix store products that belong to the `'Promotions'` category.
- When no product has the `'Promotions'` category, the section must not appear at all.
- When the user hovers over a product image, show a link to its product details page (`/products/:slug`).

### Live Wix Store Discovery

Live inspection of the Wix Store (`VITE_WIX_CLIENT_ID`) confirmed:
- The `'Promotions'` collection exists (`name: 'Promotions'`, `_id: '2140d52e-4d58-f044-e140-96124a2001fd'`) and currently contains **17** products.
- **14 of the 17** promoted products list `'Promotions'` as a secondary collection (e.g. `['Lighting', 'Promotions', 'Bedroom', 'All Products']`), while `wixService.js` currently maps only `collectionIds[0]` to `product.category`.
- Resolving all `collectionIds` to `product.categories: string[]` in `wixService.js` ensures all 17 promoted products match without extra Wix API calls.

### Confirmed User Decisions

1. **Multi-collection matching:** Derive `promotedProducts` in memory from the already-loaded `useWixProducts` list using a new `product.categories: string[]` array (all resolved collection names), keeping `product.category` unchanged for existing callers.
2. **Product details link & thumbnail hover cue:** Wrap each curated card (thumbnail + title) in `<Link to="/products/:slug" className="curated-card-link">` and reveal a subtle `"View"` overlay over the `64×64` thumbnail on hover/focus so desktop users get an unmistakable link cue on image hover while mobile touch and keyboard users can tap/activate anywhere on the item.
3. **Header jump link visibility:** Hide the `"Curated antiques"` link in `.app-nav-left` (`App.jsx`) whenever there are 0 `'Promotions'` products so visitors never see a dead anchor link.

---

## 2. Architecture & Component Design

### 2.1 Multi-Collection Resolution (`src/services/wixService.js`, `src/hooks/useWixProducts.js`)

- In `fetchWixProducts()` and `fetchWixProduct()`:
  - Map `product.collectionIds` through `collectionMap` into `categories` (deduplicated non-empty names; falling back to `[category]` when `collectionIds` yields no mapped names).
  - Preserve existing `category` and `collections` fields for backward compatibility.
- In `src/hooks/useWixProducts.js` (`getMockProducts()` — offline/unconfigured demo fallback only):
  - Tag 6 demo items with `categories: [primaryCategory, 'Promotions']` so unconfigured CI/offline E2E continues exercising the carousel, while any live Wix store returning 0 `'Promotions'` products yields `[]` and hides the section completely.

### 2.2 Promoted Products Filter (`src/utils/promotedProducts.js`)

- Pure StandardJS module exporting `PROMOTIONS_CATEGORY = 'promotions'` and `filterPromotedProducts(products)`:
  - Returns `[]` if `!Array.isArray(products)`.
  - Includes each product where `Array.isArray(product.categories)` contains an entry matching `'promotions'` (trimmed, case-insensitive), OR `typeof product.category === 'string'` matches `'promotions'` (trimmed, case-insensitive).

### 2.3 Conditional Visibility & Wiring (`src/App.jsx`, `src/components/HomeLanding.jsx`)

- **`src/App.jsx`:**
  - Computes `promotedProducts = useMemo(() => filterPromotedProducts(products), [products])` and `hasPromotedProducts = promotedProducts.length > 0`.
  - Conditionally renders `<SectionLink id="curated-antiques">Curated antiques</SectionLink>` inside `.app-nav-left` only when `hasPromotedProducts` is `true`.
  - Passes `curatedItems={promotedProducts}` to `<HomeLanding />`.
- **`src/components/HomeLanding.jsx`:**
  - Changes default `curatedItems` from `CURATED_ANTIQUES_MOCK` to `[]` so mock items never leak into production.
  - Renders `<section className="curated-section" id="curated-antiques">` **only** when `Array.isArray(curatedItems) && curatedItems.length > 0`.
  - Inside each `<li className="curated-card">`, renders `<Link to={`/products/${slug}`} className="curated-card-link">` (`slug = item.slug || generateSlug(item.name) || item.id`) wrapping:
    - `<span className="curated-thumb-wrap">` containing either `<img className="curated-thumb" src={item.image} alt="" width="64" height="64" aria-hidden="true" />` or `<span className="curated-thumb curated-thumb-placeholder" aria-hidden="true" />`, plus `<span className="curated-thumb-overlay" aria-hidden="true">View</span>`.
    - `<span className="curated-name">{item.name}</span>`.

### 2.4 Styling (`src/components/HomeLanding.css`)

- `.curated-card-link`: `display: flex; align-items: center; gap: 0.85rem; width: 100%; text-decoration: none; color: inherit; border-radius: 8px;` with visible keyboard focus outline (`:focus-visible`).
- `.curated-thumb-wrap`: `position: relative; width: 64px; height: 64px; flex: 0 0 auto; border-radius: 8px; overflow: hidden; background-color: var(--color-quote-band);`.
- `.curated-thumb-overlay`: positioned over the thumbnail (`position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background-color: rgb(18 36 56 / 76%); color: var(--color-linen); font-family: var(--font-secondary); font-size: 0.65rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; opacity: 0; transition: opacity 0.2s ease;`).
- On `.curated-card-link:hover` / `.curated-card-link:focus-visible`: `.curated-thumb-overlay { opacity: 1; }` and `.curated-name { color: var(--color-tile-accent); text-decoration: underline; text-underline-offset: 2px; }` (ordered after base `.curated-thumb-overlay` and `.curated-name` rules to satisfy Stylelint `no-descending-specificity`).

---

## 3. Testing & Verification

1. **Unit tests:** `src/utils/promotedProducts.test.js`, `src/services/wixService.test.js`, `src/components/HomeLanding.test.jsx`, `src/App.test.jsx`, `tests/brand-theme.test.js`.
2. **Playwright E2E:** `e2e/home.spec.ts` (clicking a curated promoted item navigates to `/products/:slug`) and `e2e/responsive-shell.spec.ts`.
3. **CI gates:** Full `npx vitest run`, `npm run lint`, `npm run typecheck`, `npm run build`, plus MegaLinter Stylelint/StandardJS/Lychee compliance.
