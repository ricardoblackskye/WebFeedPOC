# Issue #432 Design Spec: The Journal (`/journal` & `/journal/:slug`)

**Issue:** `ricardoblackskye/WebFeedPOC#432` — *The Journal*
**Branch:** `feat/journal-432` (branched from `origin/main` @ `6c1daed`)
**Date:** 2026-12-28

## 1. Problem & Goal

The header navigation link `'The Journal'` in `src/App.jsx` currently links to `/architecture`, which is intended for developers only.

Issue #432 specifies:
- Remove the direct navigation link to `/architecture` while keeping the `/architecture` route intact for developers.
- Point `'The Journal'` link to a new `/journal` page backed by Wix Blog (`Blog/Posts` on the Content Wix site, `VITE_WIX_CONTENT_CLIENT_ID`).
- Visiting `/journal` displays the latest journal post in full, followed by a paginated table of previous journals (maximum 10 rows per page; hidden when fewer than 2 posts exist).
- Clicking any row in the previous journals table navigates to the journal details page (`/journal/:slug`).

### Live Wix Blog Schema Discovery

Live inspection of `Blog/Posts` on `VITE_WIX_CONTENT_CLIENT_ID` via `@wix/data` confirmed:
- `client.items.query('Blog/Posts')` works natively with zero new npm dependencies.
- Fields returned per post: `_id`, `uuid`, `title`, `slug` (may include non-ASCII characters such as `l-écrin-maison`), `publishedDate`, `lastPublishedDate`, `timeToRead`, `excerpt`, `coverImage` (`wix:image://v1/...`), `coverImageDisplayed`, `plainContent`, and `richContent` (Wix Ricos JSON `{ nodes: [...] }` including `PARAGRAPH`, `HEADING`, `IMAGE`, `BULLETED_LIST`, `ORDERED_LIST`, `BLOCKQUOTE`, `DIVIDER`, and decorated `TEXT` nodes).

---

## 2. Component & Styling Design

1. **Navigation & Routing (`src/App.jsx`, `src/main.jsx`, `src/entry-server.jsx`):**
   - Update `'The Journal'` header `<Link>` from `/architecture` to `/journal`.
   - Keep `<Route path="architecture" element={<ArchitecturePage />} />` accessible by direct URL.
   - Add `<Route path="journal" element={<JournalPage />} />` and `<Route path="journal/:slug" element={<JournalDetailPage />} />`.
2. **Service & Normalizer (`src/services/wixContentService.js`, `src/utils/journalPosts.js`):**
   - `fetchJournalPosts()` queries `Blog/Posts` on the Content site, paginating through `.hasNext()`.
   - `normalizeJournalPosts(items)` sorts newest-first by `publishedDate` (falling back to `lastPublishedDate` / `_createdDate`), resolves `coverImage` via `resolveWixImageUrl`, ensures a non-empty `slug`, and preserves `richContent`, `plainContent`, `excerpt`, `timeToRead`, and `coverImageDisplayed`.
   - `findJournalPostBySlug(posts, slug)` safely compares decoded slugs (supporting `l-écrin-maison`).
   - `formatJournalDate(dateStr)` formats dates in `en-GB` (`28 December 2026`).
3. **Safe Ricos Renderer (`src/components/WixRichContent.jsx`):**
   - Renders Wix Ricos `nodes` directly into semantic React JSX (no `dangerouslySetInnerHTML`), supporting paragraphs, headings (clamped to `h3`–`h6`), inline Wix images (`src.id` / `src.url`), lists, blockquotes, dividers, and bold/italic/underline/safe-URL link decorations, falling back to `plainContent` paragraphs if `richContent` is empty.
4. **Journal Pages (`src/pages/JournalPage.jsx`, `src/pages/JournalDetailPage.jsx`, `src/pages/JournalPage.css`):**
   - Warm Stone editorial styling (`var(--color-surface)` + invariant `--color-tile-*` dark ink in both light and dark OS modes, gold top accent).
   - `/journal` displays `posts[0]` in `.journal-featured`, and when `posts.length > 1`, displays `posts.slice(1)` in `.journal-archive-table` (columns: Title, Date, Excerpt; max 10 rows per page via `<Pagination />`; clicking a row or its `<Link>` navigates to `/journal/${encodeURIComponent(post.slug)}`).
   - `/journal/:slug` displays breadcrumb (`Home › The Journal › <Title>`), full Warm Stone article card, `← Back to The Journal` link, and a "Journal Not Found" fallback for unknown slugs.

---

## 3. Testing & Verification

- Unit tests: `src/utils/journalPosts.test.js`, `src/services/wixContentService.test.js`, `src/components/WixRichContent.test.jsx`, `src/pages/JournalPage.test.jsx`, `src/App.test.jsx`, `tests/brand-theme.test.js`.
- Playwright E2E: `e2e/journal.spec.ts` (header link to `/journal`, live post rendering, direct `/architecture` route preserved, single `<h1>` accessibility).
- Full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`.
