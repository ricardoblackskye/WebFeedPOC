# Issue #426 Design Spec: Top Tile Content from Wix CMS (`HeaderJewelBox`)

**Issue:** `ricardoblackskye/WebFeedPOC#426` — *Top tile content*
**Branch:** `feat/top-tile-content-426` (branched from `origin/main` @ `a4e2017`)
**Date:** 2026-12-27

## 1. Problem & Goal

The homepage editorial top frame (`HomeLanding` — the Living Archive hero image and the curator's-note archive band with its quote and two archive tiles) currently renders hardcoded mock copy and local SVGs (`hero-living-archive.svg`, `tile-textile-archive.svg`, `tile-earthenware.svg`).

Issue #426 wires those top-tile images, alt texts, labels, and curator quote to the Wix Content CMS (configured via `VITE_WIX_CONTENT_CLIENT_ID`, alongside `AboutUs` and `FooterPages`).

### Live Wix CMS Schema Discovery

Live inspection of the Wix Content site confirmed:
- The internal Wix CMS Collection ID is **`HeaderJewelBox`** (dashboard URL `/wix-cms/data/HeaderJewelBox`).
- Because Wix locks a column's internal field key when first created even after display names are edited in the CMS UI, the first published row in `HeaderJewelBox` exposes these exact field keys:

| Homepage UI Target (`HomeLanding`) | Issue / CMS Display Name | Wix API Field Key | Live Row Example Value |
| --- | --- | --- | --- |
| Curator quote (`.archive-quote p`) | `Description` | `description` | `“An écrin is a jewel box—a sanctuary for things that endure.”` |
| Hero image (`.home-hero-figure img`) | `TopTileMainImage` / `Image1` | `topTileMainImage` | `wix:image://v1/.../L'Écrin Maison.webp` (`1024×1024`) |
| Hero image `alt` attribute | `TopTileImage1AltText` | `image1Text` | `"This is the alt tag text for the top main image"` |
| Archive Tile 1 image (`#textile-archive img`) | `Image1` | `image` | `wix:image://v1/.../The Textile Archive.webp` (`1024×1024`) |
| Archive Tile 1 `alt` attribute | `Image1AltTag` | `imageAltText` | `" 01 - The Textile Archive"` |
| Archive Tile 1 label below image | `Image1Text` | `image1Text1` | `"01 - The Textile Archive"` |
| Archive Tile 2 image | `Image2` | `image2` | `wix:image://v1/.../Earthenware & Clay.webp` (`1024×1024`) |
| Archive Tile 2 `alt` attribute | `Image2AltTag` | `image2AltText` | `"02 - Earthenware & Clay"` |
| Archive Tile 2 label below image | `Image2Text` | `image2Text` | `"02 - Earthenware & Clay"` |

### Confirmed User Decisions

1. **Exact `HeaderJewelBox` field mapping:** Map the nine live field keys above from the first published row of `HeaderJewelBox` on the Wix Content site (`VITE_WIX_CONTENT_CLIENT_ID`).
2. **Suppress mock Tile 1 overlay caption when Wix data loads:** `The Textile Archive.webp` is a real gallery photograph that already displays *"The Textile Archive"* on the wall; omit the mock `<figcaption className="archive-tile-caption">18th Century French Linen & Hemp Textiles</figcaption>` whenever Wix content is active.
3. **Loading placeholders & mock fallback:** Show subtle, dimension-matched placeholders while fetching `HeaderJewelBox` so mock SVGs never flash before Wix `.webp` images arrive; fall back to `DEFAULT_HEADER_JEWEL_BOX` (the current mock SVGs and copy) only if `VITE_WIX_CONTENT_CLIENT_ID` is unconfigured, the fetch errors, or the collection has no published row.

---

## 2. Architecture & Component Design

### 2.1 Defaults & Pure Normalizer (`src/data/headerJewelBox.js`)

Create `src/data/headerJewelBox.js` (StandardJS-formatted module) with:
- `DEFAULT_HEADER_JEWEL_BOX`:
  - `description`: `'“An écrin is a jewel box—a sanctuary for things that endure.”'`
  - `heroImage`: `'/images/mock/hero-living-archive.svg'`
  - `heroImageAlt`: `'A terracotta urn and two candlesticks on a stone ledge beside a sunlit window'`
  - `tile1Image`: `'/images/mock/tile-textile-archive.svg'`
  - `tile1ImageAlt`: `'Folded 18th century French linen and hemp textiles'`
  - `tile1Text`: `'02 · The Textile Archive'`
  - `tile1Caption`: `'18th Century French Linen\n& Hemp Textiles'`
  - `tile2Image`: `'/images/mock/tile-earthenware.svg'`
  - `tile2ImageAlt`: `'Terracotta amphora on a pale stone ledge'`
  - `tile2Text`: `'03 · Earthenware & Clay'`
  - `isFromWix`: `false`
- `normalizeHeaderJewelBox(items)`:
  - Selects the first row in `items` whose `_publishStatus` is either absent/empty or `'PUBLISHED'` (case-insensitive). Returns `null` if `items` is not a non-empty array or contains no published object row.
  - Resolves `topTileMainImage`, `image`, and `image2` via `resolveWixImageUrl(...)` from `src/utils/helpers.ts`, falling back field-by-field to `DEFAULT_HEADER_JEWEL_BOX` if an image URI is missing or invalid.
  - Trims string fields (`description`, `image1Text`, `imageAltText`, `image1Text1`, `image2AltText`, `image2Text`), falling back field-by-field to `DEFAULT_HEADER_JEWEL_BOX` if blank or non-string.
  - Sets `tile1Caption: null` and `isFromWix: true`.

### 2.2 Wix Content Service (`src/services/wixContentService.js`)

- Add `export async function fetchHeaderJewelBox()` calling `return fetchCollection('HeaderJewelBox')`.

### 2.3 TanStack Query Hook (`src/hooks/useWixHeaderContent.js`)

- `useWixHeaderContent({ enabled = true } = {})`:
  - Checks `const isConfigured = Boolean(import.meta.env.VITE_WIX_CONTENT_CLIENT_ID?.trim())`.
  - Runs `useQuery` with `queryKey: ['wix-content', 'fetchHeaderJewelBox']`, `queryFn: fetchHeaderJewelBox`, `staleTime: 10 * 60 * 1000`, `enabled: Boolean(enabled) && isConfigured`.
  - When `!isConfigured`: returns `{ headerContent: DEFAULT_HEADER_JEWEL_BOX, headerLoading: false, headerError: null }` immediately (zero network retry delay in CI/offline dev).
  - When `enabled && isConfigured && isPending`: returns `{ headerContent: null, headerLoading: true, headerError: null }`.
  - When resolved: calls `normalizeHeaderJewelBox(data)` — if non-null, returns `{ headerContent: normalized, headerLoading: false, headerError: null }`; if `null` (empty collection or only draft rows) or `error` is present, falls back to `{ headerContent: DEFAULT_HEADER_JEWEL_BOX, headerLoading: false, headerError: error?.message ?? null }`.

### 2.4 App Wiring & `HomeLanding` Presentation (`src/App.jsx`, `src/components/HomeLanding.jsx`, `src/components/HomeLanding.css`)

- **`src/App.jsx`:**
  - Calls `const { headerContent, headerLoading } = useWixHeaderContent({ enabled: isHome })`.
  - Passes `<HomeLanding headerContent={headerContent} headerLoading={headerLoading} />` when `isHome` is `true`.
- **`src/components/HomeLanding.jsx`:**
  - Remains a pure, `QueryClient`-decoupled component accepting `headerContent = DEFAULT_HEADER_JEWEL_BOX`, `headerLoading = false`, and `curatedItems = CURATED_ANTIQUES_MOCK`.
  - Resolves `const content = headerContent || DEFAULT_HEADER_JEWEL_BOX`.
  - **Quote styling & quotation marks:** Renders `<p>{content.description}</p>` directly inside `<blockquote className="archive-quote">` (preserving `.archive-quote p` Cormorant Garamond italic typography without wrapping duplicate `&ldquo;` / `&rdquo;` around Wix strings that already carry `“...”`).
  - **Loading state (`headerLoading === true`):**
    - `.home-hero-figure` renders `<div className="header-tile-skeleton header-hero-skeleton" aria-hidden="true" />` inside the gold double-border frame (`aria-busy="true"` on `.home-frame`).
    - `.archive-quote` renders two shimmer lines (`header-quote-skeleton`) matching the quote block height.
    - Each `.archive-tile` renders `<div className="header-tile-skeleton archive-media-skeleton" aria-hidden="true" />` and `<span className="header-label-skeleton" aria-hidden="true" />`, keeping `#textile-archive` in the DOM so anchor navigation (`/#textile-archive`) always finds its target even mid-load.
  - **Loaded / Fallback state (`headerLoading === false`):**
    - Hero `<img src={content.heroImage} alt={content.heroImageAlt} width="800" height="600" />`.
    - Tile 1 (`#textile-archive`) `<img src={content.tile1Image} alt={content.tile1ImageAlt} width="400" height="400" />`, conditional `{content.tile1Caption && <figcaption className="archive-tile-caption">...</figcaption>}` (split on `\n` with `<br />` so fallback renders identically to `#420` while Wix rows omit it), and `<p className="archive-tile-label">{content.tile1Text}</p>`.
    - Tile 2 `<img src={content.tile2Image} alt={content.tile2ImageAlt} width="400" height="400" />` and `<p className="archive-tile-label">{content.tile2Text}</p>`.
- **`src/components/HomeLanding.css`:**
  - Change `.archive-tile-media img` `aspect-ratio` from `4 / 3` to `1 / 1` (matching `width="400" height="400"`, the `400×400` mock SVG `viewBox`, and the `1024×1024` Wix `.webp` photos so *"The Textile Archive"* wall lettering near the top of Tile 1 is never clipped).
  - Add subtle shimmer skeleton rules (`.header-tile-skeleton`, `.header-hero-skeleton`, `.archive-media-skeleton`, `.header-quote-skeleton`, `.header-label-skeleton`) matching the existing `AboutPage.css` / `FooterContentPage.css` Warm Stone / Linen palette and respecting `prefers-reduced-motion: reduce`.

---

## 3. Testing & Verification Strategy

1. **Normalizer & Service Unit Tests (`src/services/wixContentService.test.js`, `src/data/headerJewelBox.test.js`):**
   - `fetchHeaderJewelBox()` queries `'HeaderJewelBox'`.
   - `normalizeHeaderJewelBox()` maps all 9 Wix fields from the live row shape, resolves `wix:image://v1/<id>/...` URIs to `static.wixstatic.com/media/<id>` HTTPS URLs, trims leading/trailing whitespace (e.g. `" 01 - The Textile Archive"`), sets `tile1Caption: null`, skips `DRAFT` rows in favor of the first `PUBLISHED` row, returns `null` when empty or all-draft, and falls back field-by-field when individual fields are blank.
2. **Hook Unit Tests (`src/hooks/useWixHeaderContent.test.js`):**
   - Returns `DEFAULT_HEADER_JEWEL_BOX` synchronously without querying when `VITE_WIX_CONTENT_CLIENT_ID` is unset.
   - Returns `headerLoading: true` and `headerContent: null` while pending when configured.
   - Returns normalized Wix content on success.
   - Falls back to `DEFAULT_HEADER_JEWEL_BOX` with `headerLoading: false` when `fetchHeaderJewelBox` rejects or returns `[]`.
   - Does not fetch when `enabled: false` (non-home routes).
3. **Component & Integration Tests (`src/components/HomeLanding.test.jsx`, `src/App.test.jsx`, `tests/brand-theme.test.js`):**
   - `HomeLanding.test.jsx`: renders skeleton placeholders with `aria-busy="true"` while `headerLoading={true}` (keeping `#textile-archive` present), renders Wix-supplied quote, 3 images, 3 alt texts, 2 tile labels, and omits `.archive-tile-caption` when `tile1Caption` is `null`, and preserves default mock rendering when no props are passed.
   - `App.test.jsx`: wraps or mocks `useWixHeaderContent` cleanly so existing synchronous `App` integration tests pass and verifies `<App />` forwards live `headerContent` to `<HomeLanding />` on `/`.
   - `tests/brand-theme.test.js`: updates the `#420` static source check to inspect `src/data/headerJewelBox.js` alongside `src/components/HomeLanding.jsx`, and adds `#426` assertions for `1 / 1` archive tile aspect ratio and `HeaderJewelBox` wiring.
4. **CI / Linter Gates:**
   - `npx vitest run`, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright `e2e/home.spec.ts` + `e2e/responsive-shell.spec.ts`.
   - Strict compliance with MegaLinter Stylelint, StandardJS (on `src/data/headerJewelBox.js`, `src/data/headerJewelBox.test.js`, `tests/brand-theme.test.js`), and Lychee (no raw URLs or broken markdown links).
