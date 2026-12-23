# Design Spec: Common Footer Menu Items & CMS Pages (Issue #2)

**Date:** 2026-12-22
**Branch:** `feat/footer-menu-issue-2`
**Source Issue:** [GitHub Issue #2](https://github.com/ricardoblackskye/WebFeedPOC/issues/2)

---

## 1. Goal & Scope

Add a footer navigation menu above the copyright notice (and below the footer top border line) linking to four new pages backed by the existing Wix Content CMS pattern used by `/about`:

1. **Terms and Conditions** (`/terms-and-conditions`)
2. **Privacy** (`/privacy`)
3. **Returns Policy** (`/returns-policy`)
4. **Contact Us** (`/contact`)

All four pages and the footer navigation will be delivered on this branch in sequenced, independently testable commits:

1. Footer navigation links + responsive styling + tests.
2. Shared Wix CMS data fetching (`fetchFooterPages`), shared `resolveWixImageUrl` utility, and reusable `FooterContentPage` for Terms and Conditions, Privacy, and Returns Policy.
3. Dedicated `ContactPage` with an accessible validated contact form, confirmation state, `mailto:` fallback, and an isolated submission boundary so a future Wix Backend POST can be plugged in without rewriting UI code.
4. End-to-end Playwright coverage and full CI verification.

---

## 2. Verified Wix CMS Collection Contract

Inspected live against the second Wix content site (`VITE_WIX_CONTENT_CLIENT_ID`) using `@wix/data`:

- **Collection ID:** `FooterPages` (publicly readable via `OAuthStrategy({ clientId })`, identical to `AboutUs`).
- **Observed Published Items:** 3 items (`Returns Policy`, `Privacy`, `Terms and Conditions`).
- **Observed Item Fields:**
  - `_id` (`string`): Wix item identifier.
  - `_publishStatus` (`string`): Wix publish status (e.g. `"PUBLISHED"`).
  - `title` (`string`): Primary field (`"Terms and Conditions"`, `"Privacy"`, `"Returns Policy"`).
  - `description` (`string`): Short page summary (used for `<meta name="description">`).
  - `content` (`string` or Wix rich-text object `{ html, plainText }`): Main page body.
  - `image` (`string` or `{ url, src }`): `wix:image://v1/...` URI or HTTPS URL.
  - `imageAltText` (`string`): Accessible alt text for the page image.

---

## 3. Architecture & Component Boundaries

### 3.1 Footer Navigation (`src/App.jsx`, `src/App.css`)

- Inside `<footer className="app-footer">`, render `<nav className="footer-nav" aria-label="Footer navigation">` directly **above** the existing copyright `<p>` (both sitting below `.app-footer`'s `border-top` divider).
- Links render in the exact order requested in Issue #2:
  - `Terms and Conditions` → `/terms-and-conditions`
  - `Privacy` → `/privacy`
  - `Returns Policy` → `/returns-policy`
  - `Contact Us` → `/contact`
- Visual pipe separators (`|`) are rendered via `<span className="footer-nav-sep" aria-hidden="true">|</span>` so screen readers navigate clean link landmarks without announcing literal pipes.
- Styling uses `display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.5rem 0.75rem; margin-bottom: 1rem;` with high-contrast text in both dark and `prefers-color-scheme: light` themes, gold hover/focus indicators, and zero horizontal overflow at phone breakpoints (`<= 479px`).

### 3.2 Wix Content Service & Shared Media Helper

- **`src/services/wixContentService.js`:**
  - Add `export async function fetchFooterPages()` returning `fetchCollection('FooterPages')`.
  - Consumed through the existing generic `useWixContent(fetchFooterPages)` hook (`queryKey: ['wix-content', 'fetchFooterPages']`, 10-minute `staleTime`). All three CMS pages share one cached query, so navigating between footer pages requires at most one network request.
- **`src/utils/helpers.ts`:**
  - Add `export function resolveWixImageUrl(raw: unknown): string | null` converting `wix:image://v1/<id>/...` URIs to `https://static.wixstatic.com/media/<id>`, passing through `http(s)` URLs and `{ url | src }` objects, and returning `null` for missing/invalid inputs.
  - Refactor `src/pages/AboutPage.jsx` to import `resolveWixImageUrl` from `../utils/helpers` so `AboutPage` and `FooterContentPage` share one implementation (preventing `jscpd` duplication).

### 3.3 Reusable CMS Page (`src/pages/FooterContentPage.jsx`, `src/pages/FooterContentPage.css`)

Mounted explicitly on three routes in both `src/main.jsx` and `src/entry-server.jsx`:

| Route | `pageTitle` | `canonicalPath` |
| :--- | :--- | :--- |
| `/terms-and-conditions` | `Terms and Conditions` | `/terms-and-conditions` |
| `/privacy` | `Privacy` | `/privacy` |
| `/returns-policy` | `Returns Policy` | `/returns-policy` |

**Behavior:**
- Calls `useWixContent(fetchFooterPages)`.
- Matches the item from `items` where:
  - `item._publishStatus` is absent or `'PUBLISHED'` (case-insensitive), AND
  - `item.title` matches `pageTitle` case-insensitively after trimming.
- **States** (matching `AboutPage.jsx` conventions):
  - **Loading:** Skeleton blocks inside `<div className="footer-page-loading" aria-label="Loading content">`.
  - **Error:** `<div className="footer-page-error" role="alert">` with user-friendly message and DEV-only `<details>` error dump.
  - **Empty / Not Found:** `<p className="footer-page-empty">No content available yet.</p>`.
  - **Loaded:** Renders:
    - `<Helmet>` with `<title>{displayTitle} | {SITE_NAME}</title>`, `<meta name="description" content={metaDescription} />`, and `<link rel="canonical" href={canonicalPath} />`.
    - `<h2 className="footer-page-heading">{displayTitle}</h2>` (preserving single `<h1>` in header) with optional `Updating…` refreshing indicator (`aria-live="polite"`).
    - Optional hero image (`resolveWixImageUrl(item.image)`) with `alt={item.imageAltText || displayTitle}`.
    - Optional description lead paragraph when `item.description` differs from `item.title`.
    - Rich-text / HTML body (`item.content` string or `{ html, plainText }`) rendered in `<div className="footer-page-body">`.

### 3.4 Contact Us Page (`src/pages/ContactPage.jsx`, `src/pages/ContactPage.css`)

Mounted at `/contact` in `src/main.jsx` and `src/entry-server.jsx`.

**Behavior:**
- Sets `<Helmet>` metadata (`Contact Us | {SITE_NAME}`, canonical `/contact`, description).
- Optionally checks `useWixContent(fetchFooterPages)` for a published `"Contact Us"` item; if found, renders its optional intro `content` and `image` above the form. If absent or if CMS fetch fails, the form still renders immediately without error blocking.
- **Form Fields:**
  - `name` — text input, required, trimmed non-empty.
  - `email` — email input, required, validated via `isValidEmail` from `src/utils/helpers.ts`.
  - `subject` — text input, required, trimmed non-empty.
  - `message` — textarea, required, minimum 10 non-whitespace characters.
- **Validation & Accessibility:**
  - `noValidate` on `<form>` so custom accessible validation runs consistently across browsers.
  - Each field links to its error message via `aria-invalid` and `aria-describedby`.
  - On submit with errors, focuses the first invalid control and displays inline error text.
- **Submission Boundary (Wix Backend Extensibility):**
  - Accepts an optional `onSubmit` prop defaulting to `submitContactForm(payload)` in `src/services/contactService.js`.
  - Current `submitContactForm(payload)` validates required fields and resolves with `{ ok: true, submittedAt: new Date().toISOString() }` in the client (no backend secret or Wix collection write required yet), transitioning the page to a confirmation banner (`role="status"`) displaying a thank-you summary and a "Send another message" reset button.
  - Also checks `useWixContent(fetchAboutUs)` for a `contactEmail` field; when present, renders a direct `mailto:` fallback link below the form so visitors have an immediate email channel without hardcoding placeholder addresses.
  - When a Wix backend endpoint (e.g. `/api/wix-contact` or Wix Forms / `@wix/data` insert) is later chosen, only `src/services/contactService.js` changes; form UI and validation remain untouched.

---

## 4. Global Constraints

- **No New Dependencies:** Uses only installed packages (`react`, `react-router-dom`, `react-helmet-async`, `@tanstack/react-query`, `@wix/sdk`, `@wix/data`, `prop-types`).
- **SSR Safety:** All new components and helpers must render cleanly under Node.js (`renderToString` in `src/entry-server.jsx`) with zero unguarded `window`/`document` accesses.
- **Single `<h1>` Invariant:** Page headings use `<h2>` so the site header `<h1>` remains the sole `<h1>` per page (required by existing accessibility E2E checks).
- **MegaLinter Compliance:**
  - ESLint (`npm run lint`) and TypeScript (`npm run typecheck`) pass with 0 errors.
  - Stylelint CSS conventions: modern range media queries (`@media (width <= 768px)`), space-separated `rgb(... / ...)` alpha syntax, no duplicate selectors.
  - StandardJS rules on any non-Wix `.js` files (2-space indent, single quotes, no semicolons, 0 trailing blank lines).
  - Copy-paste threshold (`jscpd` <= 5%) respected via shared `FooterContentPage` and `resolveWixImageUrl`.
  - No horizontal scrollbars on mobile viewports (`e2e/no-scrollbar.spec.js`).

---

## 5. Testing Strategy

1. **Unit & Component Tests (Vitest + React Testing Library):**
   - `src/utils/helpers.test.ts`: test `resolveWixImageUrl` with `wix:image://`, `https://`, object `{ url }` / `{ src }`, `null`, and invalid strings.
   - `src/services/wixContentService.test.js`: test `fetchFooterPages()` queries `'FooterPages'` and returns items.
   - `src/App.test.jsx`: verify `<nav aria-label="Footer navigation">` renders inside `.app-footer` above copyright text with all 4 expected links and paths.
   - `src/pages/FooterContentPage.test.jsx`: test loading skeleton, published item rendering (`title`, `description`, HTML `content`, resolved `wix:image://` with `imageAltText`), ignoring draft items, case-insensitive title match, empty state, and `role="alert"` error state.
   - `src/pages/ContactPage.test.jsx`: test all form controls and labels, empty-submit validation errors, invalid email validation, short message validation, valid submission confirmation banner + reset, and custom `onSubmit` async error handling.
2. **End-to-End Tests (Playwright):**
   - `e2e/footer-pages.spec.ts`: verify footer nav links on `/`, navigation to `/terms-and-conditions`, `/privacy`, `/returns-policy`, and `/contact`, single `<h1>` and footer nav accessibility, and Contact Us form validation + submission flow.
3. **Verification Commands:**
   - `npm run lint`
   - `npm run typecheck`
   - `npx vitest run`
   - `npm run build`
