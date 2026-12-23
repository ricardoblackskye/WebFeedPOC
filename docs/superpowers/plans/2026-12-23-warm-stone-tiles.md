# Warm Stone Tiles & Inverted Contrast Typography Implementation Plan (#417)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch all tile/card/bar surfaces across the site to Warm Stone (`#D8D1C4`, matching `.app-header-banner`) in both light and dark OS modes, and replace all white/light/low-contrast text inside those tiles with Deep Charcoal (`#1C1E1F`) / Forest Slate (`#2A332E`) / Deep Antique Brass (`#5C4300`) dark-ink tokens while keeping the outer page canvas (`--color-bg`) adaptable.

**Architecture:** Introduce invariant `--color-tile-*` semantic tokens alongside invariant `--color-surface: var(--color-stone)` and `--color-surface-subtle` in `src/index.css` (`:root`, without flipping them in `@media (prefers-color-scheme: dark)`). Leave `--color-bg`, `--color-text*`, and `--color-accent-link` adaptive for loose copy directly on the page canvas. Convert all five previously-dark Forest Slate tiles and update every existing surface tile to consume `--color-tile-*` tokens.

**Tech Stack:** Vite 6 + React + plain CSS custom properties, Vitest + Testing Library, Node `node:test` policy checks, ESLint, TypeScript (`tsc --noEmit`), MegaLinter (Stylelint + StandardJS + Lychee).

**Design Spec:** `docs/superpowers/specs/2026-12-23-warm-stone-tiles-design.md`

---

### Repo Guardrails (Read Before Every Task)
- **Windows shell:** PowerShell 5.1 — use `;` and `if ($LASTEXITCODE -eq 0)` (never `&&`/`||`).
- **Git & Vitest sandbox:** Run `git` and full `npx vitest run` with `BypassSandbox: true` (`git` is not on sandbox PATH; `tests/yamlLinting.test.ts` times out in sandbox).
- **Stylelint rules (enforced in MegaLinter CI):**
  - Range media queries (`@media (width <= 768px)`), space-separated `rgb(42 51 46 / 12%)`, lowercase hex (`#1c1e1f`), no `transition: all`, empty line after custom property declarations inside a rule block, no duplicate selectors.
  - **`src/App.css` `no-descending-specificity`:** ALL `(0, 1, 1)` anchor rules (`.app-nav a`, `.breadcrumb a`, `.footer-nav a`) MUST appear before ANY `(0, 2, 1)` pseudo-class rules (`.app-nav a:hover`, `.breadcrumb a:hover`, `.footer-nav a:hover`, `.footer-nav a:focus-visible`).
- **StandardJS (`standard`) on `.js` test files (e.g., `tests/brand-theme.test.js`):** 2-space indent, single quotes (double only if string contains `'`), no semicolons, space before function parens, 0 trailing blank lines at EOF.
- **Cross-file CSS cascade:** Both `OrderConfirmation.css` and `OrderHistory.css` are eagerly imported in `src/main.jsx` — keep `.order-date` strictly scoped (`.order-footer .order-date` and `.order-card-header .order-date`).
- **Husky pre-commit:** Every `git commit` runs `npm run lint` and `npm run typecheck`.

---

## Task 1: Invariant Warm Stone Surface & Tile Ink Tokens (`src/index.css`)

**Files:**
- Modify: `src/index.css`
- Test: `tests/brand-theme.test.js`

- [ ] **Step 1: Write failing token tests in `tests/brand-theme.test.js`**

Append a new `describe` block to `tests/brand-theme.test.js` (StandardJS formatting — 2 spaces, no semicolons, single quotes unless string contains `'`):

```js
describe('Warm Stone tile surface & dark-ink tokens (#417)', () => {
  const indexCss = read('src/index.css')

  it('sets --color-surface to Warm Stone and defines invariant --color-tile-* tokens', () => {
    expect(indexCss).toMatch(/--color-surface:\s*var\(--color-stone\)/)
    expect(indexCss).toMatch(/--color-tile-text:\s*var\(--color-charcoal\)/)
    expect(indexCss).toMatch(/--color-tile-heading:\s*var\(--color-forest-slate\)/)
    expect(indexCss).toMatch(/--color-tile-muted:\s*#4a4f4c/i)
    expect(indexCss).toMatch(/--color-tile-accent:\s*#5c4300/i)
    expect(indexCss).toMatch(/--color-tile-border:\s*#bfb6a6/i)
  })

  it('keeps --color-surface Warm Stone in dark mode (does not flip back to dark slate)', () => {
    const darkBlockMatch = indexCss.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{[\s\S]*$/)
    expect(darkBlockMatch).not.toBeNull()
    const darkBlock = darkBlockMatch[0]
    expect(darkBlock).not.toMatch(/--color-surface\s*:/)
    expect(darkBlock).not.toMatch(/--color-surface-subtle\s*:/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: FAIL — `--color-surface` is `#f7f3ea`, `--color-tile-*` tokens do not exist, and dark mode overrides `--color-surface: #252b27`.

- [ ] **Step 3: Update `src/index.css` semantic tokens & dark-mode block**

In `src/index.css`:
1. Replace the `/* Semantic Surface & Text Tokens ... */` section inside `:root` with:

```css
  /* Semantic Canvas Tokens (adapt between Light Linen and Dark Charcoal) */
  --color-bg: var(--color-linen);
  --color-text: var(--color-charcoal);
  --color-text-heading: var(--color-forest-slate);
  --color-text-muted: #4a4f4c;
  --color-border: var(--color-tile-border);
  --color-accent-link: #5c4300;

  /* Invariant Warm Stone Tile Tokens (#417 — shared across light & dark OS modes) */
  --color-surface: var(--color-stone);
  --color-surface-subtle: rgb(42 51 46 / 8%);
  --color-tile-text: var(--color-charcoal);
  --color-tile-heading: var(--color-forest-slate);
  --color-tile-muted: #4a4f4c;
  --color-tile-accent: #5c4300;
  --color-tile-border: #bfb6a6;
```

2. Update `@media (prefers-color-scheme: dark)` in `src/index.css` by removing `--color-surface` and `--color-surface-subtle` so tiles remain Warm Stone (`#d8d1c4`) in both modes:

```css
@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: var(--color-charcoal);
    --color-text: var(--color-linen);
    --color-text-heading: var(--color-linen);
    --color-text-muted: var(--color-stone);
    --color-border: rgb(178 148 91 / 30%);
    --color-accent-link: var(--color-gold-light);
  }
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: PASS (all tests in `tests/brand-theme.test.js`).

- [ ] **Step 5: Commit Task 1**

Run (`BypassSandbox: true`):
```powershell
git add src/index.css tests/brand-theme.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "style(tokens): define invariant Warm Stone surface and tile-ink tokens (#417)" }
```

---

## Task 2: Footer & Storefront Filter/Sort Tiles (`App.css`, `CategoryFilter.css`, `SortControls.css`) + Tests

**Files:**
- Modify: `src/App.css`
- Modify: `src/components/CategoryFilter.css`
- Modify: `src/components/SortControls.css`
- Modify: `src/components/CategoryFilter.test.jsx`
- Modify: `src/components/SortControls.test.jsx`
- Modify: `scripts/tests/category-sort-text-color.policy.mjs`

- [ ] **Step 1: Update unit & policy tests first (TDD RED)**

1. In `src/components/CategoryFilter.test.jsx`:
   - Replace `hasGold` helper usage on resting/heading/tile rules with dark-ink helpers verifying Warm Stone (`var(--color-surface)` / `var(--color-stone)`) and dark tile-ink (`var(--color-tile-heading)` / `var(--color-tile-text)` / `#1c1e1f` / `var(--color-charcoal)`):
     - `.category-filter` uses `background: var(--color-surface)`
     - `.category-filter-title` uses dark tile heading (`var(--color-tile-heading)` or `var(--color-tile-text)`) and `font-weight: 700`
     - `.category-btn` and `.category-btn:hover` use `var(--color-tile-text)` and `font-weight: 700`
     - `.category-count` uses `var(--color-tile-text)` (no `var(--color-linen)` white text)
     - `.category-btn.active` keeps gold fill (`var(--color-gold)`) with dark charcoal text (`#1c1e1f` or `var(--color-charcoal)`)
     - `.products-section h2:has(> .product-count)` uses `background: var(--color-surface)`, dark tile text (`var(--color-tile-text)`), and `font-weight: 700`, and `.product-count` inside it uses `var(--color-tile-heading)` (no `var(--color-gold-light)`)
2. In `src/components/SortControls.test.jsx`:
   - Keep `SortControls responsive CSS contract (#111)` 100% unchanged!
   - Update the `#242` block (now `#417` Warm Stone tile contrast) to verify:
     - `.sort-controls` uses `background: var(--color-surface)`
     - `.search-input::placeholder` uses `var(--color-tile-muted)`, `font-weight: 700`, `opacity: 1`
     - `.search-input` uses `background-color: var(--color-linen)`, `color: var(--color-tile-text)`, `font-weight: 700`
     - `.sort-label` uses `color: var(--color-tile-text)`, `font-weight: 700`
     - `.sort-select` uses `background-color: var(--color-linen)`, `color: var(--color-tile-text)`, `font-weight: 700`
     - Keep the native chevron assertion intact (updated to expect dark ink if a custom arrow is ever added).
3. In `scripts/tests/category-sort-text-color.policy.mjs`:
   - Extend the dark/theme text color regexes on `.category-filter-title`, `.category-btn`, and `.sort-label` to accept `var(--color-tile-text)` and `var(--color-tile-heading)` alongside `var(--color-text)`.
   - Extend `.category-btn.active` color regex to also accept `var(--color-charcoal)`.

- [ ] **Step 2: Run unit & policy tests to verify they fail before CSS edits**

Run:
```powershell
npx vitest run src/components/CategoryFilter.test.jsx src/components/SortControls.test.jsx; node --test scripts/tests/category-sort-text-color.policy.mjs
```
Expected: FAIL on the updated `#417` assertions.

- [ ] **Step 3: Update `src/App.css`, `src/components/CategoryFilter.css`, and `src/components/SortControls.css`**

1. **`src/App.css`** (CRITICAL: keep `.footer-nav a` ABOVE `.app-nav a:hover` for Stylelint `no-descending-specificity`!):
   - `.footer-nav a`: change `color: var(--color-linen);` → `color: var(--color-tile-heading);`
   - `.footer-nav a:hover, .footer-nav a:focus-visible`: change `color: var(--color-gold-light);` → `color: var(--color-tile-accent);`
   - `.footer-nav a:focus-visible`: change `outline: 2px solid var(--color-gold-light);` → `outline: 2px solid var(--color-tile-accent);`
   - `.app-footer`: change `background-color: var(--color-forest-slate);` → `background-color: var(--color-surface);` and `color: var(--color-stone);` → `color: var(--color-tile-text);`
   - `.footer-nav-sep`: change `color: var(--color-gold);` → `color: var(--color-tile-accent);`
   - (Also double-check `.app-header-banner` stays `background-color: var(--color-stone);` — identical `#d8d1c4` — and its text/nav already use `var(--color-forest-slate)`, `var(--color-charcoal)`, and `#5c4300`.)

2. **`src/components/CategoryFilter.css`**:

```css
.category-filter {
  background: var(--color-surface);
  border: 1px solid var(--color-tile-border);
  border-radius: 12px;
  padding: 1.5rem;
  margin-bottom: 2rem;
}

.category-filter-title {
  font-size: 1.25rem;
  margin: 0 0 1rem;
  color: var(--color-tile-heading);
  font-family: var(--font-display);
  font-weight: 700;
}

.category-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.category-btn {
  padding: 0.6rem 1rem;
  background: transparent;
  border: 1px solid rgb(42 51 46 / 35%);
  border-radius: 4px;
  color: var(--color-tile-text);
  cursor: pointer;
  transition: border-color 0.3s, background-color 0.3s, color 0.3s;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: var(--font-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  font-weight: 700;
}

.category-btn:hover {
  background: rgb(42 51 46 / 10%);
  border-color: var(--color-forest-slate);
  color: var(--color-tile-text);
  font-weight: 700;
}

.category-btn.active {
  background: var(--color-gold);
  border-color: var(--color-gold);
  color: var(--color-charcoal);
}

.category-count {
  background: rgb(42 51 46 / 12%);
  color: var(--color-tile-text);
  padding: 0.25rem 0.5rem;
  border-radius: 12px;
  font-size: 0.85rem;
  font-weight: 600;
  min-width: 24px;
  text-align: center;
}

.category-btn.active .category-count {
  background: rgb(28 30 31 / 15%);
  color: var(--color-charcoal);
}

.product-count {
  color: inherit;
  font-weight: 700;
}

/* The 'All Items (N)' heading lives in HomePage.jsx.
   .product-count is the unique marker span rendered inside that heading, so :has()
   anchors the Warm Stone tile treatment to that single heading without touching HomePage. */
.products-section h2:has(> .product-count) {
  color: var(--color-tile-text);
  font-weight: 700;
  background: var(--color-surface);
  padding: 0.5rem 1rem;
  border-radius: 6px;
  border: 1px solid var(--color-tile-border);
}

.products-section h2:has(> .product-count) .product-count {
  color: var(--color-tile-heading);
}
```
(Keep the existing `@media (width <= 768px)` block unchanged.)

3. **`src/components/SortControls.css`**:

```css
.sort-controls {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding: 1rem 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-tile-border);
  border-radius: 8px;
  align-items: center;
  flex-wrap: wrap;
}

.search-box {
  flex: 1;
  min-width: 200px;
}

.search-input {
  width: 100%;
  padding: 0.7rem 1rem;
  border: 1px solid rgb(42 51 46 / 35%);
  border-radius: 4px;
  background-color: var(--color-linen);
  color: var(--color-tile-text);
  caret-color: var(--color-tile-text);
  font-weight: 700;

  /* 16px minimum prevents iOS Safari auto-zoom on focus (issue #111) */
  font-size: 16px;

  /* WCAG 2.5.5: touch targets must be at least 44x44px */
  min-height: 44px;
  outline: none;
  transition: border-color 0.3s, background-color 0.3s;
  font-family: var(--font-secondary);
}

.search-input::placeholder {
  color: var(--color-tile-muted);
  font-weight: 700;
  opacity: 1;
}

.search-input:focus {
  border-color: var(--color-forest-slate);
  background-color: #f7f3ea;
}

.sort-box {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.sort-label {
  /* Not a focus-zoom target; keep compact but legible (issue #111) */
  font-size: 0.8rem;
  color: var(--color-tile-text);
  white-space: nowrap;
  font-family: var(--font-secondary);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.sort-select {
  padding: 0.7rem 0.8rem;
  border: 1px solid rgb(42 51 46 / 35%);
  border-radius: 4px;
  background-color: var(--color-linen);
  color: var(--color-tile-text);
  font-weight: 700;

  /* 16px minimum prevents iOS Safari auto-zoom on focus (issue #111) */
  font-size: 16px;

  /* WCAG 2.5.5: touch targets must be at least 44x44px */
  min-height: 44px;
  cursor: pointer;
  outline: none;
  transition: border-color 0.3s, background-color 0.3s;
  font-family: var(--font-secondary);
}

.sort-select:focus {
  border-color: var(--color-forest-slate);
  background-color: #f7f3ea;
}

.sort-select option {
  background-color: var(--color-linen);
  color: var(--color-charcoal);
}
```
(Keep the existing `@media (width <= 479px)` block unchanged.)

- [ ] **Step 4: Run unit & policy tests to verify they pass**

Run:
```powershell
npx vitest run src/components/CategoryFilter.test.jsx src/components/SortControls.test.jsx; node --test scripts/tests/category-sort-text-color.policy.mjs
```
Expected: ALL PASS.

- [ ] **Step 5: Commit Task 2**

Run (`BypassSandbox: true`):
```powershell
git add src/App.css src/components/CategoryFilter.css src/components/SortControls.css src/components/CategoryFilter.test.jsx src/components/SortControls.test.jsx scripts/tests/category-sort-text-color.policy.mjs; if ($LASTEXITCODE -eq 0) { git commit -m "style(storefront): convert footer, category, and sort tiles to Warm Stone (#417)" }
```

---

## Task 3: Product Cards, Cart, and Product Modal Tiles (`ProductCard.css`, `Cart.css`, `ProductModal.css`)

**Files:**
- Modify: `src/components/ProductCard.css`
- Modify: `src/components/Cart.css`
- Modify: `src/components/ProductModal.css`

- [ ] **Step 1: Update `src/components/ProductCard.css`**
  - `.product-card`: `border: 1px solid var(--color-tile-border);`
  - `.product-image-placeholder`: `color: var(--color-tile-muted);`
  - `.product-name`: `color: var(--color-tile-heading);`
  - `.product-description`: `color: var(--color-tile-muted);`
  - `.view-more`: `color: var(--color-tile-accent);`
  - `.product-footer`: `border-top: 1px solid rgb(42 51 46 / 18%);`
  - `.product-price`: `color: var(--color-tile-text);`
  - `.stock-status.in-stock, .stock-status.unlimited`: `background-color: rgb(20 83 45 / 12%); color: #14532d; border: 1px solid rgb(20 83 45 / 35%);`
  - `.stock-status.low`: `color: var(--color-tile-accent);`
  - `.stock-status.out-of-stock`: keep dark red (`#991b1b`) on `rgb(185 28 28 / 12%)`.
  - **Remove** the `@media (prefers-color-scheme: dark)` block at the bottom of `ProductCard.css` (pastel `#86efac`/`#fca5a5` text fails contrast on Warm Stone `#d8d1c4`).

- [ ] **Step 2: Update `src/components/Cart.css`**
  - `.cart`: `border: 1px solid var(--color-tile-border);`
  - Replace all tile-internal references inside `Cart.css`:
    - `var(--color-text-heading)` → `var(--color-tile-heading)`
    - `var(--color-text)` → `var(--color-tile-text)`
    - `var(--color-text-muted)` → `var(--color-tile-muted)`
    - `var(--color-accent-link)` → `var(--color-tile-accent)`
    - `var(--color-border)` → `var(--color-tile-border)`
  - **Remove** the `@media (prefers-color-scheme: dark)` block at the bottom of `Cart.css` (so danger text stays high-contrast `#991b1b` / `#7f1d1d` and header border stays `--color-forest-slate` on Warm Stone in both modes).

- [ ] **Step 3: Update `src/components/ProductModal.css`**
  - `.modal-content`: `border: 1px solid var(--color-tile-border); color: var(--color-tile-text);`
  - Replace all tile-internal references inside `ProductModal.css`:
    - `var(--color-text-heading)` → `var(--color-tile-heading)`
    - `var(--color-text)` → `var(--color-tile-text)`
    - `var(--color-text-muted)` → `var(--color-tile-muted)`
    - `var(--color-accent-link)` → `var(--color-tile-accent)`
    - `var(--color-border)` → `var(--color-tile-border)`
  - **Remove** the `@media (prefers-color-scheme: dark)` block (pastel `#fca5a5` disabled button text fails contrast on Warm Stone).
  - Add scoped high-contrast rules for `StockIndicator` rendered inside `.modal-content` (so dark-mode `StockIndicator.css` pastel rules don't wash out on Warm Stone):

```css
/* Ensure StockIndicator keeps high-contrast dark ink on the Warm Stone modal in all OS modes */
.modal-content .stock-available {
  background: rgb(20 83 45 / 12%);
  color: #14532d;
  border-color: rgb(20 83 45 / 35%);
}

.modal-content .stock-low {
  background: rgb(178 148 91 / 18%);
  color: var(--color-tile-accent);
  border-color: rgb(178 148 91 / 50%);
}

.modal-content .stock-out {
  background: rgb(185 28 28 / 12%);
  color: #991b1b;
  border-color: rgb(185 28 28 / 35%);
}
```

- [ ] **Step 4: Run component tests & lint**

Run:
```powershell
npx vitest run src/components/ProductCard.test.jsx src/components/Cart.test.jsx src/components/ProductModal.test.jsx src/components/StockIndicator.test.jsx
```
Expected: ALL PASS.

- [ ] **Step 5: Commit Task 3**

Run (`BypassSandbox: true`):
```powershell
git add src/components/ProductCard.css src/components/Cart.css src/components/ProductModal.css; if ($LASTEXITCODE -eq 0) { git commit -m "style(cards): apply invariant dark tile-ink tokens to cards, cart, and modal (#417)" }
```

---

## Task 4: Order Confirmation & Order History Tiles (`OrderConfirmation.css`, `OrderHistory.css`)

**Files:**
- Modify: `src/components/OrderConfirmation.css`
- Modify: `src/pages/OrderHistory.css`

- [ ] **Step 1: Update `src/components/OrderConfirmation.css`**
  - `.order-header`: change `background: var(--color-forest-slate); color: var(--color-linen);` → `background: var(--color-surface); color: var(--color-tile-text);` (keep `border: 1px solid var(--color-gold);`).
  - `.order-header h1`: change `color: var(--color-linen);` → `color: var(--color-tile-heading);`
  - `.order-number`: change `color: var(--color-gold-light);` → `color: var(--color-tile-accent);`
  - `.order-message`: change `color: var(--color-stone);` → `color: var(--color-tile-muted);`
  - Inside `.order-section`, `.order-item`, `.order-totals`, `.address-box`, `.status-box`, `.btn-secondary`: replace `--color-text-heading` → `--color-tile-heading`, `--color-text` → `--color-tile-text`, `--color-text-muted` → `--color-tile-muted`, `--color-accent-link` → `--color-tile-accent`, `--color-border` → `--color-tile-border`.
  - Keep `.order-loading`, `.order-error`, and `.order-footer` (and `.order-footer .order-date`) on adaptive canvas `--color-text*` / `--color-border` tokens (they sit directly on `--color-bg`).

- [ ] **Step 2: Update `src/pages/OrderHistory.css`**
  - `.order-card`: `border: 1px solid var(--color-tile-border);`
  - `.order-card-header`: change `background: var(--color-forest-slate);` → `background: var(--color-surface);` (keeps `border-bottom: 1px solid var(--color-gold);`).
  - `.order-card-header h3`: change `color: var(--color-linen);` → `color: var(--color-tile-heading);`
  - `.order-card-header .order-date`: change `color: var(--color-stone);` → `color: var(--color-tile-muted);` (keep selector scoped as `.order-card-header .order-date`).
  - Inside `.order-card-body`, `.order-item-mini`, `.more-items`, `.order-card-footer`, `.order-total`, `.btn-view-order`: replace `--color-text` → `--color-tile-text`, `--color-text-muted` → `--color-tile-muted`, `--color-accent-link` → `--color-tile-accent`, `--color-border` → `--color-tile-border`.
  - Keep `.order-history h1`, `.order-count`, `.order-history-error`, `.order-history-empty` on adaptive canvas `--color-text*` tokens.

- [ ] **Step 3: Run order component/page tests**

Run:
```powershell
npx vitest run src/components/OrderConfirmation.test.jsx src/pages/OrderHistory.test.jsx
```
(Check actual test filenames if they differ; run any matching `Order*.test.*`.)
Expected: ALL PASS.

- [ ] **Step 4: Commit Task 4**

Run (`BypassSandbox: true`):
```powershell
git add src/components/OrderConfirmation.css src/pages/OrderHistory.css; if ($LASTEXITCODE -eq 0) { git commit -m "style(orders): convert order headers and cards to Warm Stone with dark ink (#417)" }
```

---

## Task 5: Page Tile Surfaces, Shimmer Fix, Regression Tests & Full Verification

**Files:**
- Modify: `src/components/ProductPage.css`
- Modify: `src/pages/ContactPage.css`
- Modify: `src/pages/ArchitecturePage.css`
- Modify: `src/pages/ReleasenotesPage.css`
- Modify: `src/pages/AboutPage.css`
- Modify: `src/pages/FooterContentPage.css`
- Modify: `tests/brand-theme.test.js`

- [ ] **Step 1: Update remaining page tile surfaces & shimmer skeletons**
  1. **`src/components/ProductPage.css`:**
     - `.product-page-main-image`, `.product-page-thumb`, `.product-page-no-image`: use `border: 1px solid var(--color-tile-border);` (and `border: 2px solid var(--color-tile-border);` on `.product-page-thumb`).
     - `.product-page-no-image`: change `color: var(--color-text-muted);` → `color: var(--color-tile-muted);`.
     - Leave `.product-page-details`, `.breadcrumb`, `.product-page-back`, `.product-page-not-found` on adaptive canvas tokens.
  2. **`src/pages/ContactPage.css`:**
     - `.contact-field input, .contact-field textarea`: change `border: 1px solid var(--color-border);` → `border: 1px solid var(--color-tile-border);` and `color: var(--color-text);` → `color: var(--color-tile-text);`.
     - Add `.contact-field input::placeholder, .contact-field textarea::placeholder { color: var(--color-tile-muted); opacity: 1; }`.
  3. **`src/pages/ArchitecturePage.css`:**
     - `.architecture-table-wrapper`: `border: 1px solid var(--color-tile-border);`
     - `.architecture-table th`: `color: var(--color-tile-heading);`
     - `.architecture-table td`: `border-bottom: 1px solid var(--color-tile-border); color: var(--color-tile-text);`
     - `.mermaid-code-fallback`: `color: var(--color-tile-text);`
  4. **`src/pages/ReleasenotesPage.css`:**
     - `.releasenotes-content pre`: `color: var(--color-tile-text); border: 1px solid var(--color-tile-border);`
  5. **`src/pages/AboutPage.css`:**
     - `.about-loading .skeleton`: change `var(--color-stone) 50%` → `var(--color-linen) 50%` so shimmer remains visible now that `--color-surface` equals `var(--color-stone)`.
     - `.about-debug`: `border: 1px dashed var(--color-tile-border); color: var(--color-tile-text);`
  6. **`src/pages/FooterContentPage.css`:**
     - `.footer-skeleton`: change `var(--color-stone) 50%` → `var(--color-linen) 50%`.

- [ ] **Step 2: Expand `tests/brand-theme.test.js` with Issue #417 tile & contrast regression guards**

Add tests inside the `Warm Stone tile surface & dark-ink tokens (#417)` describe block in `tests/brand-theme.test.js` (StandardJS style):
- `.app-footer` in `src/App.css` uses `var(--color-surface)` and `var(--color-tile-text)` (not `var(--color-forest-slate)`), and `.footer-nav a` uses `var(--color-tile-heading)` (not `var(--color-linen)`), and `.footer-nav a` appears before `.app-nav a:hover` (guards Stylelint `no-descending-specificity`).
- `.category-filter` and `.products-section h2:has(> .product-count)` in `src/components/CategoryFilter.css` use `var(--color-surface)` and `.category-count` does not use `var(--color-linen)`.
- `.sort-controls` in `src/components/SortControls.css` uses `var(--color-surface)`.
- `.order-header` in `src/components/OrderConfirmation.css` and `.order-card-header` in `src/pages/OrderHistory.css` use `var(--color-surface)` and do not use `color: var(--color-linen)`.
- `src/components/ProductCard.css`, `src/components/Cart.css`, and `src/components/ProductModal.css` do not contain `@media (prefers-color-scheme: dark)` pastel overrides (`#fca5a5` / `#86efac`).
- `src/pages/ContactPage.css` uses `var(--color-tile-text)` on `.contact-field input` / `textarea`.
- `src/pages/AboutPage.css` and `src/pages/FooterContentPage.css` shimmer gradients use `var(--color-linen)` midpoint instead of `var(--color-stone)`.

- [ ] **Step 3: Run full verification suite**

Run:
1. `node --test scripts/tests/category-sort-text-color.policy.mjs`
2. `npx vitest run` (`BypassSandbox: true`) — expect all 35+ test files passing
3. `npm run lint` — expect 0 errors/warnings
4. `npm run typecheck` — expect 0 errors
5. `npm run build` — expect clean Vite build + prerender
6. Static Stylelint audit across all modified `.css` files (no `transition: all`, no legacy `rgba(`, no uppercase hex, no legacy `@media (max-width:`, empty line after custom property blocks, `.footer-nav a` ordered before `.app-nav a:hover` in `src/App.css`).

- [ ] **Step 4: Commit Task 5**

Run (`BypassSandbox: true`):
```powershell
git add src/components/ProductPage.css src/pages/ContactPage.css src/pages/ArchitecturePage.css src/pages/ReleasenotesPage.css src/pages/AboutPage.css src/pages/FooterContentPage.css tests/brand-theme.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "style(pages): apply Warm Stone tile-ink tokens, fix skeletons, and add #417 guards" }
```
