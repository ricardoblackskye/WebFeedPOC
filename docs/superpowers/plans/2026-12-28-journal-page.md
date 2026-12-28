# The Journal Implementation Plan (#432)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `'The Journal'` header link to `/architecture` with a new `/journal` and `/journal/:slug` experience backed by Wix `Blog/Posts`, showing the latest journal in full, a 10-per-page Previous Journals table (hidden until 2+ posts exist) with clickable rows to `/journal/:slug`, while keeping `/architecture` accessible directly for developers.

**Architecture:** Query `Blog/Posts` via `@wix/data` in `wixContentService.js`, normalize and sort newest-first in `src/utils/journalPosts.js`, render Wix Ricos `richContent` safely in React via `src/components/WixRichContent.jsx`, and build Warm Stone `JournalPage` and `JournalDetailPage` using `useWixContent` and `<Pagination />`.

**Tech Stack:** React 18, React Router 7, `@wix/data`, TanStack Query v5, Vite 6, Vitest + Testing Library, Playwright E2E, ESLint, TypeScript, MegaLinter (Stylelint + StandardJS + Lychee).

**Design Spec:** `docs/superpowers/specs/2026-12-28-journal-page-design.md`

---

### Task 1: `journalPosts` Helpers & `fetchJournalPosts` Service (TDD)

- [ ] **Step 1:** Create `src/utils/journalPosts.test.js` (StandardJS) and add `fetchJournalPosts` test in `src/services/wixContentService.test.js` (`RED`).
- [ ] **Step 2:** Create `src/utils/journalPosts.js` (StandardJS) and add `fetchJournalPosts()` to `src/services/wixContentService.js` (`GREEN`), then commit.

### Task 2: Safe `WixRichContent` Renderer (TDD)

- [ ] **Step 1:** Create `src/components/WixRichContent.test.jsx` covering paragraphs, headings, inline Wix images, text decorations, safe links, lists, blockquotes, and `plainContent` fallback (`RED`).
- [ ] **Step 2:** Create `src/components/WixRichContent.jsx` (`GREEN`), then commit.

### Task 3: `JournalPage`, `JournalDetailPage`, Styling & Navigation Wiring (TDD)

- [ ] **Step 1:** Create `src/pages/JournalPage.test.jsx`, update `src/App.test.jsx` (`The Journal` → `/journal`, no nav link to `/architecture`), and add `#432` assertions to `tests/brand-theme.test.js` (`RED`).
- [ ] **Step 2:** Create `src/pages/JournalPage.jsx`, `src/pages/JournalDetailPage.jsx`, `src/pages/JournalPage.css`, and wire routes/link in `src/App.jsx`, `src/main.jsx`, `src/entry-server.jsx` (`GREEN`), then commit.

### Task 4: Playwright E2E & Full Build Verification

- [ ] **Step 1:** Create `e2e/journal.spec.ts` verifying header navigation to `/journal`, live post rendering, direct `/architecture` access, and single `<h1>` accessibility.
- [ ] **Step 2:** Run full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright `e2e/journal.spec.ts`, then commit.
