# Issue #417 Design Spec: Warm Stone Tiles & Inverted Contrast Typography

**Issue:** `ricardoblackskye/WebFeedPOC#417` — *Change Background colours*
**Branch:** `feat/warm-stone-tiles-417` (branched from `origin/main` @ `ab619b9`)
**Date:** 2026-12-23

## 1. Problem & Goal

Issue #417 specifies:
> All tiles throughout the site must use the same background colour as the Main Header : Warm Stone (`#D8D1C4`).
> By changing this make sure that any white text is now changed to the same font colour as the 'All Items' text.

Following Issue #415 (L'Écrin Maison rebrand), `.app-header-banner` was updated to Warm Stone (`#D8D1C4`) with dark Forest Slate (`#2A332E`) / Deep Charcoal (`#1C1E1F`) text, while:
1. Five dark Forest Slate (`#2A332E`) bars/tiles remained across the site (`.app-footer`, `.category-filter`, `.products-section h2:has(> .product-count)`, `.sort-controls`, `.order-header`, `.order-card-header`) using light Linen (`#EFE9DC`), Stone (`#D8D1C4`), or Antique Brass Gold (`#B2945B`) text.
2. Card/tile surfaces using `--color-surface` rendered in cream (`#F7F3EA`) in light mode and dark slate (`#252B27`) with white/linen (`#EFE9DC`) text in OS dark mode (`@media (prefers-color-scheme: dark)`).

### Confirmed Requirements (User Decisions)
1. **Tile background:** Warm Stone (`#D8D1C4`, `var(--color-stone)`) on all tiles site-wide in **both** light and dark OS modes — matching `.app-header-banner`.
2. **Tile text colour:** Deep Charcoal (`#1C1E1F`) / Forest Slate (`#2A332E`) — matching the `'All Items'` active pill text (`#1C1E1F`) and Main Header (~8.5:1–11.0:1 WCAG AAA contrast on `#D8D1C4`), with Deep Antique Brass (`#5C4300`, ~6.1:1 WCAG AA) for accents/links/prices inside tiles and `#4A4F4C` (~5.5:1 WCAG AA) for muted copy inside tiles.
3. **Outer page canvas (`--color-bg`) & OS theme:** Keeps adapting (`#EFE9DC` Raw Natural Linen in light mode, `#1C1E1F` Deep Charcoal in dark mode). Loose copy rendered directly on the page canvas continues using adaptive `--color-text*` / `--color-accent-link` tokens, while every tile uses invariant Warm Stone surface and dark ink tokens.

---

## 2. Token Architecture (`src/index.css`)

Split semantic tokens cleanly into **adaptive page-canvas tokens** and **invariant tile tokens**:

### 2.1 Invariant Tile Tokens (`:root`, NOT flipped in `@media (prefers-color-scheme: dark)`)
| Token | Value | Contrast on `#D8D1C4` | Purpose |
| --- | --- | --- | --- |
| `--color-surface` | `var(--color-stone)` (`#d8d1c4`) | — | Primary tile/card/bar background |
| `--color-surface-subtle` | `rgb(42 51 46 / 8%)` | — | Recessed wells inside Warm Stone tiles (`.order-item`, `.address-box`, image wells, `.mermaid-code-fallback`) |
| `--color-tile-text` | `var(--color-charcoal)` (`#1c1e1f`) | **10.98:1** (WCAG AAA) | Primary body/control/label text on Warm Stone tiles |
| `--color-tile-heading` | `var(--color-forest-slate)` (`#2a332e`) | **8.54:1** (WCAG AAA) | Headings and nav links on Warm Stone tiles |
| `--color-tile-muted` | `#4a4f4c` | **5.51:1** (WCAG AA) | Secondary/helper copy, timestamps, placeholders on Warm Stone tiles |
| `--color-tile-accent` | `#5c4300` | **6.13:1** (WCAG AA) | Deep Antique Brass links, prices, hover accents, badges on Warm Stone tiles |
| `--color-tile-border` | `#bfb6a6` | — | Crisp warm-stone border framing `#D8D1C4` tiles against Linen/Charcoal canvases and internal tile dividers |

### 2.2 Adaptive Canvas Tokens
- **Light mode (`:root`):**
  - `--color-bg: var(--color-linen)` (`#efe9dc`)
  - `--color-text: var(--color-charcoal)`
  - `--color-text-heading: var(--color-forest-slate)`
  - `--color-text-muted: #4a4f4c`
  - `--color-border: var(--color-tile-border)` (`#bfb6a6`, updated from `var(--color-stone)` so dividers remain distinct from `#d8d1c4` tiles)
  - `--color-accent-link: #5c4300`
- **Dark mode (`@media (prefers-color-scheme: dark)`):**
  - Keeps `--color-bg: var(--color-charcoal)`, `--color-text: var(--color-linen)`, `--color-text-heading: var(--color-linen)`, `--color-text-muted: var(--color-stone)`, `--color-border: rgb(178 148 91 / 30%)`, `--color-accent-link: var(--color-gold-light)`.
  - **Removes** `--color-surface: #252b27` and `--color-surface-subtle: rgb(239 233 220 / 6%)` so all tiles and nested tile wells stay Warm Stone with dark ink in both modes.

---

## 3. Component & Page Mapping

### 3.1 Previously Dark Forest Slate Tiles → Warm Stone (`#D8D1C4`)
1. **`src/App.css` — `.app-footer` & `.footer-nav`:**
   - `.app-footer`: `background-color: var(--color-surface);`, `border-top: 2px solid var(--color-gold);`, `color: var(--color-tile-text);`.
   - `.footer-nav a`: `color: var(--color-tile-heading);` (matches `.app-nav a` in `.app-header-banner`).
   - `.footer-nav a:hover, .footer-nav a:focus-visible`: `color: var(--color-tile-accent);`, `outline: 2px solid var(--color-tile-accent);`.
   - `.footer-nav-sep`: `color: var(--color-tile-accent); opacity: 0.65;`.
   - Preserve Stylelint `no-descending-specificity` rule: keep all `(0, 1, 1)` anchor selectors (`.app-nav a`, `.breadcrumb a`, `.footer-nav a`) above any `(0, 2, 1)` `:hover` / `:focus-visible` anchor selectors.
2. **`src/components/CategoryFilter.css`:**
   - `.category-filter`: `background: var(--color-surface); border: 1px solid var(--color-tile-border);`.
   - `.category-filter-title`: `color: var(--color-tile-heading); font-weight: 700;`.
   - `.category-btn`: `background: transparent; border: 1px solid rgb(42 51 46 / 35%); color: var(--color-tile-text); font-weight: 700;`.
   - `.category-btn:hover`: `background: rgb(42 51 46 / 10%); border-color: var(--color-forest-slate); color: var(--color-tile-text); font-weight: 700;`.
   - `.category-btn.active`: retains `background: var(--color-gold); border-color: var(--color-gold); color: var(--color-charcoal);` (`#1c1e1f`).
   - `.category-count`: replaces white/linen text with `background: rgb(42 51 46 / 12%); color: var(--color-tile-text);`.
   - `.category-btn.active .category-count`: `background: rgb(28 30 31 / 15%); color: var(--color-charcoal);`.
   - `.products-section h2:has(> .product-count)`: `background: var(--color-surface); color: var(--color-tile-text); border: 1px solid var(--color-tile-border); font-weight: 700;`.
   - `.products-section h2:has(> .product-count) .product-count`: `color: var(--color-tile-heading);`.
3. **`src/components/SortControls.css`:**
   - `.sort-controls`: `background: var(--color-surface); border: 1px solid var(--color-tile-border);`.
   - `.search-input` & `.sort-select`: `background-color: var(--color-linen); border: 1px solid rgb(42 51 46 / 35%); color: var(--color-tile-text); caret-color: var(--color-tile-text); font-weight: 700;`. Keep `font-size: 16px` and `min-height: 44px` (`#111`).
   - `.search-input:focus` & `.sort-select:focus`: `border-color: var(--color-forest-slate); background-color: #f7f3ea;`.
   - `.search-input::placeholder`: `color: var(--color-tile-muted); font-weight: 700; opacity: 1;` (6.88:1 on Linen `#efe9dc`).
   - `.sort-label`: `color: var(--color-tile-text); font-weight: 700;`.
4. **`src/components/OrderConfirmation.css`:**
   - `.order-header`: `background: var(--color-surface); border: 1px solid var(--color-gold); color: var(--color-tile-text);`.
   - `.order-header h1`: `color: var(--color-tile-heading);`.
   - `.order-number`: `color: var(--color-tile-accent);`.
   - `.order-message`: `color: var(--color-tile-muted);`.
   - `.order-section`, `.order-item`, `.address-box`, `.btn-secondary`: use `--color-surface`, `--color-surface-subtle`, `--color-tile-border`, `--color-tile-text`, `--color-tile-heading`, `--color-tile-muted`, `--color-tile-accent`.
   - `.order-error` and `.order-footer` sit directly on the outer page canvas (`--color-bg`), so they keep adaptive `--color-text-*` tokens.
5. **`src/pages/OrderHistory.css`:**
   - `.order-card`: `background: var(--color-surface); border: 1px solid var(--color-tile-border);`.
   - `.order-card-header`: `background: var(--color-surface); border-bottom: 1px solid var(--color-gold);`.
   - `.order-card-header h3`: `color: var(--color-tile-heading);`.
   - `.order-card-header .order-date`: `color: var(--color-tile-muted);` (keep scoped to avoid cross-file cascade collision with `OrderConfirmation.css`).
   - `.order-card-body`, `.order-card-footer`, `.order-item-mini`, `.order-total`, `.btn-view-order`: use `--color-tile-*` tokens.
   - `.order-history h1`, `.order-count`, `.order-history-error`, `.order-history-empty` sit on `--color-bg` and keep adaptive `--color-text-*` tokens.

### 3.2 Existing Surface Tiles → Invariant Dark Ink & Contrast Polish
1. **`src/components/ProductCard.css`:**
   - `.product-card`: `background: var(--color-surface); border: 1px solid var(--color-tile-border);`.
   - `.product-name` → `--color-tile-heading`; `.product-description`, `.product-image-placeholder` → `--color-tile-muted`; `.product-price` → `--color-tile-text`; `.view-more` → `--color-tile-accent`; `.product-footer` divider → `1px solid rgb(42 51 46 / 18%)`.
   - `.stock-status.in-stock, .stock-status.unlimited`: darken foreground to `#14532d` (~5.9:1 on `#d8d1c4` with subtle tint). `.stock-status.low`: `color: var(--color-tile-accent);`. `.stock-status.out-of-stock`: `#991b1b`.
   - Remove `@media (prefers-color-scheme: dark)` pastel overrides (`#86efac`, `#fca5a5`) inside `.product-card` since cards are always Warm Stone.
2. **`src/components/Cart.css`:**
   - `.cart`: `background: var(--color-surface); border: 1px solid var(--color-tile-border);` with invariant dark danger tokens (`#991b1b` / `#7f1d1d`) and `--cart-header-border: var(--color-forest-slate)`.
   - All child headings, item titles, prices, quantities, totals, empty/loading text, badges, local-mode notice, borders, and close/quantity buttons use `--color-tile-*` tokens.
   - Remove `@media (prefers-color-scheme: dark)` pastel danger override (`#fca5a5`) since `.cart` is always Warm Stone.
3. **`src/components/ProductModal.css`:**
   - `.modal-content`: `background: var(--color-surface); border: 1px solid var(--color-tile-border); color: var(--color-tile-text);`.
   - All inner headings, prices, descriptions, metadata rows, placeholders, borders, and `.modal-close` use `--color-tile-*` tokens.
   - Remove `@media (prefers-color-scheme: dark)` pastel disabled button override (`#fca5a5`) since `.modal-content` is always Warm Stone.
   - Add scoped `.modal-content .stock-available`, `.modal-content .stock-low`, `.modal-content .stock-out` rules (dark green `#14532d`, `--color-tile-accent`, dark red `#991b1b`) so `StockIndicator` stays high-contrast inside the Warm Stone modal even when OS dark mode applies light-text overrides on `ProductPage`.
4. **`src/components/ProductPage.css`:**
   - Gallery tile surfaces (`.product-page-main-image`, `.product-page-thumb`, `.product-page-no-image`): use `background: var(--color-surface); border: 1px solid var(--color-tile-border);` and `.product-page-no-image` uses `color: var(--color-tile-muted);`.
   - Page-level details column, breadcrumbs, and back link sit directly on `--color-bg` and keep adaptive `--color-text*` tokens.
   - Lightbox overlay controls (`.image-modal-close`, `.image-modal-nav button`) sit on dark `rgb(28 30 31 / 88%)` and keep gold-light icons.
5. **`src/pages/ContactPage.css`:**
   - `.contact-field input, .contact-field textarea`: `background: var(--color-surface); border: 1px solid var(--color-tile-border); color: var(--color-tile-text);`, plus `::placeholder` in `var(--color-tile-muted)`.
   - Page headings, labels, intro, confirmation banner, and fallback links sit on `--color-bg` and keep adaptive `--color-text*` tokens.
6. **`src/pages/ArchitecturePage.css`:**
   - `.architecture-table-wrapper` and `.architecture-chart-container` are Warm Stone tiles (`var(--color-surface)` + `var(--color-tile-border)`): table `th`, `td`, dividers, and `.mermaid-code-fallback` inside them use `--color-tile-heading`, `--color-tile-text`, `--color-tile-border`.
7. **`src/pages/ReleasenotesPage.css`:**
   - `.releasenotes-content pre`: `background: var(--color-surface); color: var(--color-tile-text); border: 1px solid var(--color-tile-border);`.
8. **`src/pages/AboutPage.css` & `src/pages/FooterContentPage.css`:**
   - `.about-debug`: `background: var(--color-surface); border: 1px dashed var(--color-tile-border); color: var(--color-tile-text);`.
   - Fix `.about-loading .skeleton` and `.footer-skeleton` light-mode shimmer gradient midpoint from `var(--color-stone)` to `var(--color-linen)` so the shimmer remains visible now that `--color-surface` equals `var(--color-stone)`.

---

## 4. Test & Policy Impact

1. **`src/components/CategoryFilter.test.jsx`:** Update Story #242 gold-text assertions to verify Issue #417 Warm Stone (`var(--color-surface)`) tile background and dark tile-text tokens (`var(--color-tile-heading)` / `var(--color-tile-text)` / `#1c1e1f`) on `.category-filter`, `.category-filter-title`, `.category-btn`, `.category-btn:hover`, `.category-count`, and `.products-section h2:has(> .product-count)`, while preserving the active gold pill check (`.category-btn.active`) and bold weight (`700`) contracts.
2. **`src/components/SortControls.test.jsx`:** Update Story #242 gold-text assertions to verify Issue #417 Warm Stone (`var(--color-surface)`) container, Linen inset inputs, and dark tile-text tokens (`var(--color-tile-text)` / `var(--color-tile-muted)`) on `.search-input`, `.search-input::placeholder`, `.sort-label`, and `.sort-select`, while preserving all `#111` responsive contracts (`16px`, `44px`, `<=479px` vertical stacking).
3. **`scripts/tests/category-sort-text-color.policy.mjs`:** Allow `var(--color-tile-text)` and `var(--color-tile-heading)` alongside `var(--color-text)` so the policy script passes cleanly against the new invariant tile tokens.
4. **`tests/brand-theme.test.js`:** Add Issue #417 assertions verifying:
   - `--color-surface: var(--color-stone)` and all `--color-tile-*` tokens exist in `src/index.css`
   - `@media (prefers-color-scheme: dark)` in `src/index.css` does not override `--color-surface` to `#252b27`
   - `.app-footer`, `.category-filter`, `.sort-controls`, `.order-header`, `.order-card-header` use `var(--color-surface)` (not `var(--color-forest-slate)`)
   - No `color: var(--color-linen)` white text remains on Warm Stone tiles (`.footer-nav a`, `.category-count`, `.order-header`, `.order-card-header h3`).

---

## 5. Verification Strategy

1. Run `node --test scripts/tests/category-sort-text-color.policy.mjs`
2. Run full Vitest suite (`npx vitest run`)
3. Run `npm run lint` (`eslint .`) and `npm run typecheck` (`tsc --noEmit`)
4. Check CSS rules against MegaLinter Stylelint constraints (range media queries, space-separated `rgb(... / ...)`, lowercase hex, no `transition: all`, no descending specificity in `src/App.css`, empty line after custom properties)
5. Run `npm run build` (including prerender)
6. Visually inspect live preview at `http://localhost:5173/` across light and dark OS color schemes.
