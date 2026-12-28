# About Us Top Company Details Implementation Plan (#431)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Warm Stone editorial company-details section from Wix CMS (`AboutLEcrinMaison`) at the top of `/about` under `'About Us'` and above the personal profiles, alongside the release copy updates.

**Architecture:** Add `fetchAboutLEcrinMaison()` in `src/services/wixContentService.js`, fetch it independently in `src/pages/AboutPage.jsx` via `useWixContent`, render the first published row as a Warm Stone card (`.about-company`) using invariant `--color-tile-*` ink tokens, and cover with Vitest unit/theme tests and Playwright E2E.

**Tech Stack:** React 18, `@wix/sdk` + `@wix/data`, TanStack Query v5, plain CSS custom properties, Vitest + Testing Library, Playwright E2E, ESLint, TypeScript, MegaLinter (Stylelint + StandardJS + Lychee).

**Design Spec:** `docs/superpowers/specs/2026-12-28-about-us-top-details-design.md`

---

### Task 1: Commit Release Copy Updates & Docs

- [ ] **Step 1:** Fix `"objects of sanctaury"` → `"objects of sanctuary"` in `src/utils/structuredData.ts`.
- [ ] **Step 2:** Commit `index.html`, `src/App.jsx`, `src/pages/AboutPage.jsx`, `src/utils/structuredData.ts`, and the `#431` spec/plan docs.

### Task 2: `fetchAboutLEcrinMaison` Content Service (TDD)

- [ ] **Step 1:** Add failing unit test for `fetchAboutLEcrinMaison()` in `src/services/wixContentService.test.js` (`RED`).
- [ ] **Step 2:** Implement `fetchAboutLEcrinMaison()` in `src/services/wixContentService.js` (`GREEN`) and commit.

### Task 3: Warm Stone Company Top Section on `AboutPage` (TDD)

- [ ] **Step 1:** Create `src/pages/AboutPage.test.jsx` and add `#431` Warm Stone assertions in `tests/brand-theme.test.js` (`RED`).
- [ ] **Step 2:** Update `src/pages/AboutPage.jsx` and `src/pages/AboutPage.css` (`GREEN`), verify lint/typecheck, and commit.

### Task 4: Playwright E2E & Full Verification

- [ ] **Step 1:** Update `e2e/about.spec.ts` to verify `.about-company` renders above `.about-items` when CMS data loads.
- [ ] **Step 2:** Run full `npx vitest run`, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright (`e2e/about.spec.ts`), then commit.
