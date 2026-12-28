# Promoted Products in Curated Antiques Row Implementation Plan (#425)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the homepage `Curated Antiques · Recent Acquisitions` carousel (`#curated-antiques`) to live Wix store products belonging to the `'Promotions'` collection, hide both the section and `"Curated antiques"` header nav link when no products belong to `'Promotions'`, and link each item (with a thumbnail hover overlay cue) to its `/products/:slug` details page.

**Architecture:** Enrich `fetchWixProducts()` and `fetchWixProduct()` in `src/services/wixService.js` with `categories: string[]` containing all resolved collection names, add pure `filterPromotedProducts(products)` in `src/utils/promotedProducts.js`, compute `promotedProducts` in `src/App.jsx` to conditionally render both the `"Curated antiques"` header jump link and `<HomeLanding curatedItems={promotedProducts} />`, and wrap each curated card in a React Router `<Link>` with a hover/focus `"View"` thumbnail overlay.

**Tech Stack:** React 18, React Router 7, Vite 6, `@wix/sdk` + `@wix/stores`, Vitest + Testing Library, Playwright E2E, ESLint, TypeScript, MegaLinter (Stylelint + StandardJS + Lychee).

**Design Spec:** `docs/superpowers/specs/2026-12-28-promoted-products-design.md`

## Global Constraints

- **Shell:** Windows PowerShell 5.1 — chain commands with `;` and check `$LASTEXITCODE`.
- **StandardJS (`JAVASCRIPT_STANDARD` in MegaLinter CI):** Applies to `src/utils/promotedProducts.js`, `src/utils/promotedProducts.test.js`, and `tests/brand-theme.test.js` (2-space indent, single quotes, no semicolons, space before function parens, no trailing commas, single trailing newline).
- **Stylelint (`CSS_STYLELINT` in MegaLinter CI):** Range media queries, blank line before comments, space-separated `rgb(18 36 56 / 76%)`, shorthand `inset`, no `transition: all`, ascending/equal specificity (`no-descending-specificity`).
- **Pre-commit hook:** Husky runs `npm run lint` and `npm run typecheck`.
- **No new npm dependencies.**

---

### Task 1: Multi-Collection Resolution & `filterPromotedProducts`

**Files:**
- Create: `src/utils/promotedProducts.js`
- Create: `src/utils/promotedProducts.test.js`
- Modify: `src/services/wixService.js`
- Modify: `src/services/wixService.test.js`
- Modify: `src/hooks/useWixProducts.js`

- [ ] **Step 1:** Write failing unit tests in `src/utils/promotedProducts.test.js` and `src/services/wixService.test.js` covering multi-collection `categories` resolution and `'Promotions'` matching (primary, secondary, case-insensitive, empty/missing).
- [ ] **Step 2:** Run `npx vitest run src/utils/promotedProducts.test.js src/services/wixService.test.js` to verify RED.
- [ ] **Step 3:** Implement `src/utils/promotedProducts.js`, add `categories` resolution in `src/services/wixService.js`, and tag 6 offline demo fallback items in `src/hooks/useWixProducts.js` (`getMockProducts()`) with `'Promotions'` in `categories`.
- [ ] **Step 4:** Re-run targeted Vitest tests (`GREEN`) and commit.

---

### Task 2: Conditional Section/Header Link & Product Detail Hover Links

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/components/HomeLanding.jsx`
- Modify: `src/components/HomeLanding.css`
- Modify: `src/components/HomeLanding.test.jsx`
- Modify: `src/App.test.jsx`
- Modify: `tests/brand-theme.test.js`

- [ ] **Step 1:** Update tests in `src/components/HomeLanding.test.jsx`, `src/App.test.jsx`, and `tests/brand-theme.test.js` for conditional hiding of `#curated-antiques` and `"Curated antiques"` nav link when 0 promoted products exist, `/products/:slug` link rendering, `.curated-thumb-overlay` hover cue, and `image: null` placeholder handling.
- [ ] **Step 2:** Run targeted Vitest tests to verify RED.
- [ ] **Step 3:** Update `src/App.jsx`, `src/components/HomeLanding.jsx`, and `src/components/HomeLanding.css`.
- [ ] **Step 4:** Re-run targeted Vitest tests (`GREEN`), `npm run lint`, `npm run typecheck`, and commit.

---

### Task 3: E2E Regression Coverage & Full Build Verification

**Files:**
- Modify: `e2e/home.spec.ts`

- [ ] **Step 1:** Add Playwright E2E test in `e2e/home.spec.ts` verifying promoted items in `#curated-antiques` link to `/products/:slug` and clicking one navigates to its product details page.
- [ ] **Step 2:** Run full `npx vitest run`, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright (`e2e/home.spec.ts`, `e2e/responsive-shell.spec.ts` with `--reporter=list`).
- [ ] **Step 3:** Commit `e2e/home.spec.ts`.
