# Top Tile Content from Wix CMS (`HeaderJewelBox`) Implementation Plan (#426)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the homepage top frame (`HomeLanding` hero image, curator quote, and both archive tiles) to the first published row of the Wix Content CMS `HeaderJewelBox` collection (`#426`), with dimension-matched loading placeholders and automatic fallback to the mock defaults on error or unconfigured environments.

**Architecture:** Add `fetchHeaderJewelBox()` to `src/services/wixContentService.js`, extract `DEFAULT_HEADER_JEWEL_BOX` and pure `normalizeHeaderJewelBox(items)` into `src/data/headerJewelBox.js`, wrap TanStack Query in `src/hooks/useWixHeaderContent.js` (enabled only on `/` when `VITE_WIX_CONTENT_CLIENT_ID` is configured), and pass `headerContent` + `headerLoading` from `src/App.jsx` into `src/components/HomeLanding.jsx`. Update `.archive-tile-media img` to `aspect-ratio: 1 / 1` so the `1024×1024` Wix archive photographs never clip top-edge wall lettering.

**Tech Stack:** React 18, Vite 6, `@wix/sdk` + `@wix/data`, `@tanstack/react-query` v5, plain CSS custom properties, Vitest + React Testing Library, Playwright E2E, ESLint, TypeScript (`tsc --noEmit`), MegaLinter (Stylelint + StandardJS + Lychee).

**Design Spec:** `docs/superpowers/specs/2026-12-27-top-tile-content-design.md`

## Global Constraints

- **Shell:** Windows PowerShell 5.1 — chain commands with `;` and check `$LASTEXITCODE` (never `&&` or `||`).
- **Git & E2E sandbox:** Run `git` commands, full `npx vitest run`, and `npx playwright test` with `BypassSandbox: true`.
- **StandardJS (`JAVASCRIPT_STANDARD` in MegaLinter CI):** Runs on every `.js` file whose path does NOT match `wix|stripe|pr-reviewer` — this includes **`src/data/headerJewelBox.js`**, **`src/data/headerJewelBox.test.js`**, and **`tests/brand-theme.test.js`**! Strict rules: 2-space indent, single quotes (double quotes allowed only if the string contains `'`), no semicolons, space before function parens `function name ()` and `() =>`, no trailing commas (`comma-dangle`), single trailing newline.
- **Stylelint rules (enforced by MegaLinter CI):**
  - Range media queries (`@media (width <= 900px)`), empty line before CSS comments (except first line inside `{`), empty line after `--*` custom properties, lowercase hex, space-separated `rgb(... / ...)`, shorthand properties, no `transition: all`, no duplicate selectors in the same scope, non-decreasing specificity (`no-descending-specificity`).
- **Pre-commit hook:** Husky runs `npm run lint` (`eslint .`) and `npm run typecheck` (`tsc --noEmit`) on every `git commit`.
- **No new npm dependencies.**

---

## File Map

- Create: `src/data/headerJewelBox.js` — `DEFAULT_HEADER_JEWEL_BOX` fallback constant and pure `normalizeHeaderJewelBox(items)` mapper for the live `HeaderJewelBox` Wix fields.
- Create: `src/data/headerJewelBox.test.js` — unit tests for `normalizeHeaderJewelBox` (live field mapping, `wix:image://v1/...` resolution, whitespace trimming, `PUBLISHED` filtering, per-field fallback, `tile1Caption` suppression).
- Modify: `src/services/wixContentService.js` — add `fetchHeaderJewelBox()` querying `'HeaderJewelBox'`.
- Modify: `src/services/wixContentService.test.js` — unit test for `fetchHeaderJewelBox()`.
- Create: `src/hooks/useWixHeaderContent.js` — TanStack Query hook wrapping `fetchHeaderJewelBox` + `normalizeHeaderJewelBox` with unconfigured/error fallback and `enabled` support.
- Create: `src/hooks/useWixHeaderContent.test.js` — hook unit tests for unconfigured env, loading state, Wix success, error fallback, empty collection fallback, and `enabled: false`.
- Modify: `src/components/HomeLanding.jsx` — accept `headerContent` and `headerLoading` props, render dimension-matched skeleton placeholders when loading, render mapped Wix/default quote, images, alt texts, labels, and conditional `tile1Caption`.
- Modify: `src/components/HomeLanding.css` — `aspect-ratio: 1 / 1` on `.archive-tile-media img` and shimmer placeholder styles respecting `prefers-reduced-motion`.
- Modify: `src/components/HomeLanding.test.jsx` — unit tests for `headerLoading`, Wix-populated `headerContent` (including omission of `.archive-tile-caption`), and default fallback.
- Modify: `src/App.jsx` — call `useWixHeaderContent({ enabled: isHome })` and pass `headerContent` and `headerLoading` to `<HomeLanding />`.
- Modify: `src/App.test.jsx` — mock `useWixHeaderContent` with `DEFAULT_HEADER_JEWEL_BOX` by default so existing synchronous `App` tests remain deterministic without network calls, plus add integration test verifying `App` forwards Wix `headerContent` to `HomeLanding`.
- Modify: `tests/brand-theme.test.js` — update `#420` static source check to read `src/data/headerJewelBox.js` alongside `src/components/HomeLanding.jsx`, and add `#426` contract tests.

---

### Task 1: `HeaderJewelBox` Defaults, Normalizer & Content Service (`src/data/headerJewelBox.js`, `src/services/wixContentService.js`)

**Files:**
- Create: `src/data/headerJewelBox.js`
- Create: `src/data/headerJewelBox.test.js`
- Modify: `src/services/wixContentService.js`
- Modify: `src/services/wixContentService.test.js`

**Interfaces:**
- Consumes: `resolveWixImageUrl(raw)` from `src/utils/helpers.ts`; `fetchCollection(collectionId)` in `src/services/wixContentService.js`.
- Produces:
  - `DEFAULT_HEADER_JEWEL_BOX` (`{ description, heroImage, heroImageAlt, tile1Image, tile1ImageAlt, tile1Text, tile1Caption, tile2Image, tile2ImageAlt, tile2Text, isFromWix }`) from `src/data/headerJewelBox.js`.
  - `normalizeHeaderJewelBox(items)` returning normalized object (with `tile1Caption: null`, `isFromWix: true`) or `null` when no published row exists.
  - `fetchHeaderJewelBox()` from `src/services/wixContentService.js` querying `'HeaderJewelBox'`.

- [ ] **Step 1: Write failing unit tests in `src/data/headerJewelBox.test.js` and `src/services/wixContentService.test.js`**

1. Create `src/data/headerJewelBox.test.js` (strict StandardJS style — 2 spaces, single quotes, space before `()`, no semicolons, no trailing commas):

```js
import { describe, it, expect } from 'vitest'
import { DEFAULT_HEADER_JEWEL_BOX, normalizeHeaderJewelBox } from './headerJewelBox'

const LIVE_WIX_ROW = {
  _id: '6a399fa0-06c6-4331-99c2-dcb1148aa47b',
  _publishStatus: 'PUBLISHED',
  title: 'Top Main Tile',
  description: '“An écrin is a jewel box—a sanctuary for things that endure.”',
  topTileMainImage: "wix:image://v1/77cdd2_a5e027e703df472c96ccfc57e3ba789d~mv2.webp/L'%C3%89crin%20Maison.webp#originWidth=1024&originHeight=1024",
  image1Text: 'This is the alt tag text for the top main image',
  image: 'wix:image://v1/77cdd2_0739fea62be4437d803ea385137d6016~mv2.webp/The%20Textile%20Archive.webp#originWidth=1024&originHeight=1024',
  imageAltText: ' 01 - The Textile Archive',
  image1Text1: '01 - The Textile Archive',
  image2: 'wix:image://v1/77cdd2_7b6f16ea1e3f4ea98f49c452ac6cbb78~mv2.webp/%20Earthenware%20&%20Clay.webp#originWidth=1024&originHeight=1024',
  image2AltText: '02 - Earthenware & Clay',
  image2Text: '02 - Earthenware & Clay'
}

describe('normalizeHeaderJewelBox (#426)', () => {
  const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

  it('maps all nine fields from the first published HeaderJewelBox row and suppresses tile1Caption', () => {
    const result = normalizeHeaderJewelBox([LIVE_WIX_ROW])

    expect(result).toEqual({
      description: '“An écrin is a jewel box—a sanctuary for things that endure.”',
      heroImage: `${WIX_MEDIA_BASE}/77cdd2_a5e027e703df472c96ccfc57e3ba789d~mv2.webp`,
      heroImageAlt: 'This is the alt tag text for the top main image',
      tile1Image: `${WIX_MEDIA_BASE}/77cdd2_0739fea62be4437d803ea385137d6016~mv2.webp`,
      tile1ImageAlt: '01 - The Textile Archive',
      tile1Text: '01 - The Textile Archive',
      tile1Caption: null,
      tile2Image: `${WIX_MEDIA_BASE}/77cdd2_7b6f16ea1e3f4ea98f49c452ac6cbb78~mv2.webp`,
      tile2ImageAlt: '02 - Earthenware & Clay',
      tile2Text: '02 - Earthenware & Clay',
      isFromWix: true
    })
  })

  it('skips DRAFT rows and selects the first PUBLISHED row (or row without _publishStatus)', () => {
    const draftRow = { ...LIVE_WIX_ROW, _id: 'draft-1', _publishStatus: 'DRAFT', description: 'Draft quote' }
    const publishedRow = { ...LIVE_WIX_ROW, _id: 'pub-1', _publishStatus: 'PUBLISHED', description: 'Published quote' }

    const result = normalizeHeaderJewelBox([draftRow, publishedRow])
    expect(result.description).toBe('Published quote')

    const noStatusResult = normalizeHeaderJewelBox([{ description: 'Unversioned row' }])
    expect(noStatusResult.description).toBe('Unversioned row')
  })

  it('returns null when collection is empty, non-array, or contains only non-published rows', () => {
    expect(normalizeHeaderJewelBox([])).toBeNull()
    expect(normalizeHeaderJewelBox(null)).toBeNull()
    expect(normalizeHeaderJewelBox([{ _id: 'draft-only', _publishStatus: 'DRAFT' }])).toBeNull()
  })

  it('falls back field-by-field to DEFAULT_HEADER_JEWEL_BOX when individual fields are blank or invalid', () => {
    const sparseRow = {
      _id: 'sparse-1',
      _publishStatus: 'PUBLISHED',
      description: '   ',
      topTileMainImage: 'not-a-valid-uri',
      image1Text: '',
      image: null,
      imageAltText: '  ',
      image1Text1: null,
      image2: '',
      image2AltText: undefined,
      image2Text: 'Custom Tile 2 Label'
    }

    const result = normalizeHeaderJewelBox([sparseRow])
    expect(result).toEqual({
      description: DEFAULT_HEADER_JEWEL_BOX.description,
      heroImage: DEFAULT_HEADER_JEWEL_BOX.heroImage,
      heroImageAlt: DEFAULT_HEADER_JEWEL_BOX.heroImageAlt,
      tile1Image: DEFAULT_HEADER_JEWEL_BOX.tile1Image,
      tile1ImageAlt: DEFAULT_HEADER_JEWEL_BOX.tile1ImageAlt,
      tile1Text: DEFAULT_HEADER_JEWEL_BOX.tile1Text,
      tile1Caption: null,
      tile2Image: DEFAULT_HEADER_JEWEL_BOX.tile2Image,
      tile2ImageAlt: DEFAULT_HEADER_JEWEL_BOX.tile2ImageAlt,
      tile2Text: 'Custom Tile 2 Label',
      isFromWix: true
    })
  })
})
```

2. In `src/services/wixContentService.test.js`, update line 2 import to include `fetchHeaderJewelBox`:

```js
import { fetchCollection, fetchAboutUs, fetchFooterPages, fetchHeaderJewelBox } from '../services/wixContentService'
```

And append inside `describe('wixContentService', ...)`:

```js
  describe('fetchHeaderJewelBox', () => {
    it('queries the HeaderJewelBox collection', async () => {
      const headerMock = [
        { _id: 'hj-1', _publishStatus: 'PUBLISHED', description: '“An écrin is a jewel box.”' },
      ]
      const fakeClient = makeFakeClient(headerMock)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchHeaderJewelBox()

      expect(fakeClient.items.query).toHaveBeenCalledWith('HeaderJewelBox')
      expect(result).toEqual(headerMock)
    })
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/data/headerJewelBox.test.js src/services/wixContentService.test.js`
Expected: FAIL (`Cannot find module './headerJewelBox'` and `fetchHeaderJewelBox is not a function`).

- [ ] **Step 3: Implement `src/data/headerJewelBox.js` and `fetchHeaderJewelBox` in `src/services/wixContentService.js`**

1. Create `src/data/headerJewelBox.js` (strict StandardJS style — 2 spaces, single quotes, space before `()`, no semicolons, no trailing commas):

```js
import { resolveWixImageUrl } from '../utils/helpers'

export const DEFAULT_HEADER_JEWEL_BOX = {
  description: '“An écrin is a jewel box—a sanctuary for things that endure.”',
  heroImage: '/images/mock/hero-living-archive.svg',
  heroImageAlt: 'A terracotta urn and two candlesticks on a stone ledge beside a sunlit window',
  tile1Image: '/images/mock/tile-textile-archive.svg',
  tile1ImageAlt: 'Folded 18th century French linen and hemp textiles',
  tile1Text: '02 · The Textile Archive',
  tile1Caption: '18th Century French Linen\n& Hemp Textiles',
  tile2Image: '/images/mock/tile-earthenware.svg',
  tile2ImageAlt: 'Terracotta amphora on a pale stone ledge',
  tile2Text: '03 · Earthenware & Clay',
  isFromWix: false
}

function cleanText (value, fallback) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : fallback
}

function cleanImage (value, fallback) {
  return resolveWixImageUrl(value) || fallback
}

export function normalizeHeaderJewelBox (items) {
  if (!Array.isArray(items) || items.length === 0) return null

  const row = items.find((item) => {
    if (!item || typeof item !== 'object') return false
    const status = typeof item._publishStatus === 'string'
      ? item._publishStatus.trim().toUpperCase()
      : ''
    return !status || status === 'PUBLISHED'
  })

  if (!row) return null

  return {
    description: cleanText(row.description, DEFAULT_HEADER_JEWEL_BOX.description),
    heroImage: cleanImage(row.topTileMainImage, DEFAULT_HEADER_JEWEL_BOX.heroImage),
    heroImageAlt: cleanText(row.image1Text, DEFAULT_HEADER_JEWEL_BOX.heroImageAlt),
    tile1Image: cleanImage(row.image, DEFAULT_HEADER_JEWEL_BOX.tile1Image),
    tile1ImageAlt: cleanText(row.imageAltText, DEFAULT_HEADER_JEWEL_BOX.tile1ImageAlt),
    tile1Text: cleanText(row.image1Text1, DEFAULT_HEADER_JEWEL_BOX.tile1Text),
    tile1Caption: null,
    tile2Image: cleanImage(row.image2, DEFAULT_HEADER_JEWEL_BOX.tile2Image),
    tile2ImageAlt: cleanText(row.image2AltText, DEFAULT_HEADER_JEWEL_BOX.tile2ImageAlt),
    tile2Text: cleanText(row.image2Text, DEFAULT_HEADER_JEWEL_BOX.tile2Text),
    isFromWix: true
  }
}
```

2. Append `fetchHeaderJewelBox` to `src/services/wixContentService.js`:

```js
/**
 * Fetches the "HeaderJewelBox" CMS collection from the content site (#426).
 * Returns an array of top-tile editorial content rows (first published row drives HomeLanding).
 */
export async function fetchHeaderJewelBox() {
  return fetchCollection('HeaderJewelBox')
}
```

- [ ] **Step 4: Run unit tests, lint, and typecheck**

Run:

```powershell
npx vitest run src/data/headerJewelBox.test.js src/services/wixContentService.test.js; npm run lint; npm run typecheck
```

Expected: PASS with 0 errors.

- [ ] **Step 5: Commit Task 1**

Run (`BypassSandbox: true`):

```powershell
git add src/data/headerJewelBox.js src/data/headerJewelBox.test.js src/services/wixContentService.js src/services/wixContentService.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(cms): add HeaderJewelBox content fetcher and field normalizer (#426)" }
```

---

### Task 2: `useWixHeaderContent` Hook (`src/hooks/useWixHeaderContent.js`)

**Files:**
- Create: `src/hooks/useWixHeaderContent.js`
- Create: `src/hooks/useWixHeaderContent.test.js`

**Interfaces:**
- Consumes: `fetchHeaderJewelBox` from `src/services/wixContentService.js`; `DEFAULT_HEADER_JEWEL_BOX` and `normalizeHeaderJewelBox` from `src/data/headerJewelBox.js`.
- Produces: `useWixHeaderContent({ enabled = true } = {})` returning `{ headerContent: Object|null, headerLoading: boolean, headerError: string|null }`.

- [ ] **Step 1: Write failing hook unit tests in `src/hooks/useWixHeaderContent.test.js`**

Create `src/hooks/useWixHeaderContent.test.js`:

```js
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useWixHeaderContent } from './useWixHeaderContent'
import { DEFAULT_HEADER_JEWEL_BOX } from '../data/headerJewelBox'
import { createQueryWrapper } from '../test-utils'
import * as wixContentService from '../services/wixContentService'

describe('useWixHeaderContent (#426)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('returns DEFAULT_HEADER_JEWEL_BOX synchronously without fetching when VITE_WIX_CONTENT_CLIENT_ID is unset', () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', '')
    const spy = vi.spyOn(wixContentService, 'fetchHeaderJewelBox')

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    expect(result.current.headerLoading).toBe(false)
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
    expect(result.current.headerError).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not fetch and returns DEFAULT_HEADER_JEWEL_BOX when enabled is false (non-home routes)', () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    const spy = vi.spyOn(wixContentService, 'fetchHeaderJewelBox')

    const { result } = renderHook(
      () => useWixHeaderContent({ enabled: false }),
      { wrapper: createQueryWrapper() }
    )

    expect(result.current.headerLoading).toBe(false)
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
    expect(spy).not.toHaveBeenCalled()
  })

  it('exposes headerLoading=true while pending and resolves normalized Wix content on success', async () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    vi.spyOn(wixContentService, 'fetchHeaderJewelBox').mockResolvedValue([
      {
        _id: 'row-1',
        _publishStatus: 'PUBLISHED',
        description: '“Live Wix Quote”',
        topTileMainImage: 'https://www.lecrinmaison.co.uk/media/hero.webp',
        image1Text: 'Hero alt from Wix',
        image: 'https://www.lecrinmaison.co.uk/media/tile1.webp',
        imageAltText: 'Tile 1 alt from Wix',
        image1Text1: '01 - The Textile Archive',
        image2: 'https://www.lecrinmaison.co.uk/media/tile2.webp',
        image2AltText: 'Tile 2 alt from Wix',
        image2Text: '02 - Earthenware & Clay',
      },
    ])

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    expect(result.current.headerLoading).toBe(true)
    expect(result.current.headerContent).toBeNull()

    await waitFor(() => {
      expect(result.current.headerLoading).toBe(false)
    })

    expect(result.current.headerError).toBeNull()
    expect(result.current.headerContent).toEqual({
      description: '“Live Wix Quote”',
      heroImage: 'https://www.lecrinmaison.co.uk/media/hero.webp',
      heroImageAlt: 'Hero alt from Wix',
      tile1Image: 'https://www.lecrinmaison.co.uk/media/tile1.webp',
      tile1ImageAlt: 'Tile 1 alt from Wix',
      tile1Text: '01 - The Textile Archive',
      tile1Caption: null,
      tile2Image: 'https://www.lecrinmaison.co.uk/media/tile2.webp',
      tile2ImageAlt: 'Tile 2 alt from Wix',
      tile2Text: '02 - Earthenware & Clay',
      isFromWix: true,
    })
  })

  it('falls back to DEFAULT_HEADER_JEWEL_BOX when fetch rejects or returns empty rows', async () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    vi.spyOn(wixContentService, 'fetchHeaderJewelBox').mockRejectedValue(new Error('WDE0025'))

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    await waitFor(() => {
      expect(result.current.headerLoading).toBe(false)
    })

    expect(result.current.headerError).toBe('WDE0025')
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
  })

  it('falls back to DEFAULT_HEADER_JEWEL_BOX when collection has zero published rows', async () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    vi.spyOn(wixContentService, 'fetchHeaderJewelBox').mockResolvedValue([])

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    await waitFor(() => {
      expect(result.current.headerLoading).toBe(false)
    })

    expect(result.current.headerError).toBeNull()
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/hooks/useWixHeaderContent.test.js`
Expected: FAIL (`Cannot find module './useWixHeaderContent'`).

- [ ] **Step 3: Implement `src/hooks/useWixHeaderContent.js`**

Create `src/hooks/useWixHeaderContent.js`:

```js
import { useQuery } from '@tanstack/react-query'
import { fetchHeaderJewelBox } from '../services/wixContentService'
import { DEFAULT_HEADER_JEWEL_BOX, normalizeHeaderJewelBox } from '../data/headerJewelBox'

/**
 * Fetches and normalizes the top-tile editorial content from Wix CMS (`HeaderJewelBox`, #426).
 *
 * - When `VITE_WIX_CONTENT_CLIENT_ID` is unconfigured or `enabled` is false, returns
 *   `DEFAULT_HEADER_JEWEL_BOX` immediately without network delay.
 * - While the initial query is pending on `/`, returns `headerLoading: true` and
 *   `headerContent: null` so `HomeLanding` renders dimension-matched placeholders
 *   without flashing mock SVGs.
 * - On query error or empty/unpublished collection, falls back to `DEFAULT_HEADER_JEWEL_BOX`.
 */
export function useWixHeaderContent({ enabled = true } = {}) {
  const clientId = import.meta.env.VITE_WIX_CONTENT_CLIENT_ID
  const isConfigured = typeof clientId === 'string' && clientId.trim().length > 0
  const shouldFetch = Boolean(enabled) && isConfigured

  const { data, isPending, error } = useQuery({
    queryKey: ['wix-content', 'fetchHeaderJewelBox'],
    queryFn: fetchHeaderJewelBox,
    staleTime: 10 * 60 * 1000,
    enabled: shouldFetch,
  })

  if (!shouldFetch) {
    return {
      headerContent: DEFAULT_HEADER_JEWEL_BOX,
      headerLoading: false,
      headerError: null,
    }
  }

  if (isPending) {
    return {
      headerContent: null,
      headerLoading: true,
      headerError: null,
    }
  }

  const normalized = error ? null : normalizeHeaderJewelBox(data)

  return {
    headerContent: normalized ?? DEFAULT_HEADER_JEWEL_BOX,
    headerLoading: false,
    headerError: error?.message ?? null,
  }
}
```

- [ ] **Step 4: Run test, lint, and typecheck**

Run:

```powershell
npx vitest run src/hooks/useWixHeaderContent.test.js; npm run lint; npm run typecheck
```

Expected: PASS (5/5 tests, 0 lint/typecheck errors).

- [ ] **Step 5: Commit Task 2**

Run (`BypassSandbox: true`):

```powershell
git add src/hooks/useWixHeaderContent.js src/hooks/useWixHeaderContent.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(hooks): add useWixHeaderContent query hook with loading and fallback states (#426)" }
```

---

### Task 3: Wire `HomeLanding` & `App` with Wix Top-Tile Content, Loading Placeholders & `1 / 1` Archive Tile Framing

**Files:**
- Modify: `src/components/HomeLanding.jsx`
- Modify: `src/components/HomeLanding.css`
- Modify: `src/App.jsx`
- Modify: `src/components/HomeLanding.test.jsx`
- Modify: `src/App.test.jsx`
- Modify: `tests/brand-theme.test.js`

**Interfaces:**
- Consumes: `DEFAULT_HEADER_JEWEL_BOX` from `src/data/headerJewelBox.js`; `useWixHeaderContent` from `src/hooks/useWixHeaderContent.js`.
- Produces:
  - `<HomeLanding headerContent={headerContent} headerLoading={headerLoading} curatedItems={...} />`.
  - Dimension-matched shimmer placeholders when `headerLoading` is `true` (`aria-busy="true"` on `.home-frame`, preserving `#textile-archive` anchor).
  - `aspect-ratio: 1 / 1` on `.archive-tile-media img` so `1024×1024` Wix archive photos display uncropped.
  - Conditional `.archive-tile-caption` (rendered on mock fallback, omitted when Wix row supplies `tile1Caption: null`).

- [ ] **Step 1: Write failing component, integration, and theme tests**

1. In `src/components/HomeLanding.test.jsx`, add a new `describe('#426 HomeLanding Wix HeaderJewelBox content', ...)` block:

```jsx
describe('#426 HomeLanding Wix HeaderJewelBox content', () => {
  it('renders dimension-matched loading placeholders without flashing mock SVGs when headerLoading is true', () => {
    render(
      <RouterWrapper>
        <HomeLanding headerContent={null} headerLoading={true} />
      </RouterWrapper>
    )

    const frame = document.querySelector('.home-frame')
    expect(frame.getAttribute('aria-busy')).toBe('true')
    expect(document.querySelector('.header-hero-skeleton')).not.toBeNull()
    expect(document.querySelectorAll('.archive-media-skeleton').length).toBe(2)
    expect(document.querySelector('.home-hero-figure img')).toBeNull()
    expect(document.getElementById('textile-archive')).not.toBeNull()
  })

  it('renders all Wix HeaderJewelBox fields and omits the mock Tile 1 overlay caption', () => {
    const wixHeader = {
      description: '“Custom Wix Jewel Box Quote”',
      heroImage: 'https://www.lecrinmaison.co.uk/media/hero-custom.webp',
      heroImageAlt: 'Custom hero alt text',
      tile1Image: 'https://www.lecrinmaison.co.uk/media/tile1-custom.webp',
      tile1ImageAlt: '01 - The Textile Archive Alt',
      tile1Text: '01 - The Textile Archive',
      tile1Caption: null,
      tile2Image: 'https://www.lecrinmaison.co.uk/media/tile2-custom.webp',
      tile2ImageAlt: '02 - Earthenware & Clay Alt',
      tile2Text: '02 - Earthenware & Clay',
      isFromWix: true,
    }

    render(
      <RouterWrapper>
        <HomeLanding headerContent={wixHeader} headerLoading={false} />
      </RouterWrapper>
    )

    expect(screen.getByText('“Custom Wix Jewel Box Quote”')).toBeDefined()

    const heroImg = document.querySelector('.home-hero-figure img')
    expect(heroImg.getAttribute('src')).toBe('https://www.lecrinmaison.co.uk/media/hero-custom.webp')
    expect(heroImg.getAttribute('alt')).toBe('Custom hero alt text')

    const tileImgs = document.querySelectorAll('.archive-tile-media img')
    expect(tileImgs[0].getAttribute('src')).toBe('https://www.lecrinmaison.co.uk/media/tile1-custom.webp')
    expect(tileImgs[0].getAttribute('alt')).toBe('01 - The Textile Archive Alt')
    expect(tileImgs[1].getAttribute('src')).toBe('https://www.lecrinmaison.co.uk/media/tile2-custom.webp')
    expect(tileImgs[1].getAttribute('alt')).toBe('02 - Earthenware & Clay Alt')

    expect(screen.getByText('01 - The Textile Archive')).toBeDefined()
    expect(screen.getByText('02 - Earthenware & Clay')).toBeDefined()
    expect(document.querySelector('.archive-tile-caption')).toBeNull()
  })
})
```

2. In `src/App.test.jsx`:
   - Import `* as wixHeaderHook from './hooks/useWixHeaderContent'` and `{ DEFAULT_HEADER_JEWEL_BOX } from './data/headerJewelBox'` at the top of `src/App.test.jsx`, and mock `useWixHeaderContent` with `vi.mock('./hooks/useWixHeaderContent', async () => { const { DEFAULT_HEADER_JEWEL_BOX } = await import('./data/headerJewelBox'); return { useWixHeaderContent: vi.fn(() => ({ headerContent: DEFAULT_HEADER_JEWEL_BOX, headerLoading: false, headerError: null })) } })` right below the `@stripe/stripe-js` mock so all existing `renderApp()` tests run synchronously without requiring a `QueryClientProvider` or network access.
   - Append a new test at the bottom of `src/App.test.jsx`:

```jsx
  it('wires Wix HeaderJewelBox content from useWixHeaderContent into HomeLanding on the home route (#426)', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({ products: [], loading: false, error: null })
    vi.mocked(wixHeaderHook.useWixHeaderContent).mockReturnValueOnce({
      headerContent: {
        ...DEFAULT_HEADER_JEWEL_BOX,
        description: '“Wix CMS Sanctuary Quote”',
        tile1Text: '01 - The Textile Archive',
        tile1Caption: null,
        tile2Text: '02 - Earthenware & Clay',
        isFromWix: true,
      },
      headerLoading: false,
      headerError: null,
    })

    renderApp()

    expect(screen.getByText('“Wix CMS Sanctuary Quote”')).toBeDefined()
    expect(screen.getByText('01 - The Textile Archive')).toBeDefined()
    expect(screen.getByText('02 - Earthenware & Clay')).toBeDefined()
    expect(document.querySelector('.archive-tile-caption')).toBeNull()
  })
```

3. In `tests/brand-theme.test.js` (strict StandardJS — 2 spaces, single quotes, no semicolons, no trailing commas):
   - In `describe('Blue header bar, hero and curated antiques row (#420)', ...)`: add `const headerDefaults = read('src/data/headerJewelBox.js')` and update `carries the hero copy, the CTA to the products and the two archive tiles from the mock` so the static copy checks inspect `landingJsx + '\n' + headerDefaults` (since the mock defaults now live in `src/data/headerJewelBox.js`, noting `&` instead of `&amp;` in JS strings: check `/Earthenware &(amp;)? Clay/`).
   - Append a new `describe('Wix HeaderJewelBox top-tile wiring (#426)', ...)` block at the bottom of `tests/brand-theme.test.js`:

```js
describe('Wix HeaderJewelBox top-tile wiring (#426)', () => {
  const landingCss = read('src/components/HomeLanding.css')
  const contentService = read('src/services/wixContentService.js')
  const headerDefaults = read('src/data/headerJewelBox.js')

  it('queries HeaderJewelBox and maps topTileMainImage, image, image2 and description fields', () => {
    expect(contentService).toContain("fetchCollection('HeaderJewelBox')")
    expect(headerDefaults).toContain('row.topTileMainImage')
    expect(headerDefaults).toContain('row.image1Text1')
    expect(headerDefaults).toContain('row.image2Text')
  })

  it('frames .archive-tile-media img at 1 / 1 aspect-ratio so 1024x1024 Wix tiles do not clip top wall text', () => {
    const mediaImgBlock = landingCss.match(/\.archive-tile-media img\s*\{[^}]*\}/)?.[0] ?? ''
    expect(mediaImgBlock).toMatch(/aspect-ratio:\s*1\s*\/\s*1/)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/HomeLanding.test.jsx src/App.test.jsx tests/brand-theme.test.js`
Expected: FAIL on `#426` loading skeleton, Wix prop rendering, and `1 / 1` `aspect-ratio` assertions.

- [ ] **Step 3: Implement `HomeLanding.jsx`, `HomeLanding.css`, and `App.jsx` changes**

1. Update `src/components/HomeLanding.jsx`:

```jsx
import { useRef, useState, useEffect, useCallback } from 'react'
import PropTypes from 'prop-types'
import SectionLink from './SectionLink'
import { CURATED_ANTIQUES_MOCK } from '../data/curatedAntiques'
import { DEFAULT_HEADER_JEWEL_BOX } from '../data/headerJewelBox'
import './HomeLanding.css'

/**
 * The home page's editorial top (#420 / #423 / #426):
 * the Living Archive hero, the curator's-note band with its two archive tiles
 * (wired to Wix `HeaderJewelBox` via `headerContent` / `headerLoading`),
 * and the Curated Antiques recent-acquisitions arrow carousel.
 */
function HomeLanding({
  curatedItems = CURATED_ANTIQUES_MOCK,
  headerContent = DEFAULT_HEADER_JEWEL_BOX,
  headerLoading = false,
}) {
  const content = headerContent || DEFAULT_HEADER_JEWEL_BOX
  const captionLines = typeof content.tile1Caption === 'string' && content.tile1Caption.length > 0
    ? content.tile1Caption.split('\n')
    : null

  const trackRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const { scrollLeft, scrollWidth, clientWidth } = el
    setCanScrollLeft(scrollLeft > 1)
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 1)
  }, [])

  useEffect(() => {
    updateScrollState()
    const el = trackRef.current
    if (!el) return undefined

    window.addEventListener('resize', updateScrollState)
    let observer
    if (typeof globalThis.ResizeObserver === 'function') {
      observer = new globalThis.ResizeObserver(updateScrollState)
      observer.observe(el)
    }

    return () => {
      window.removeEventListener('resize', updateScrollState)
      if (observer) observer.disconnect()
    }
  }, [curatedItems, updateScrollState])

  const scrollTrack = (direction) => {
    const el = trackRef.current
    if (!el) return
    const firstCard = el.querySelector('.curated-card')
    const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 0
    const computedGap = Number.parseFloat(globalThis.getComputedStyle(el).columnGap || '0') || 0
    const step = cardWidth > 0
      ? cardWidth + computedGap
      : Math.max(el.clientWidth * 0.75, 240)
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <>
      <div className="home-frame" aria-busy={headerLoading ? 'true' : undefined}>
        <div className="home-frame-outline" aria-hidden="true" />
        <section className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <h2 id="home-hero-title" className="home-hero-title">
                L&apos;Écrin Maison
              </h2>
              <p className="home-hero-kicker">01 / The Living Archive</p>
              <p className="home-hero-tagline">
                Curated Antiques, French Stoneware
                <br />
                &amp; Rare Objects of Sanctuary
              </p>
              <SectionLink className="home-hero-cta" id="products">
                Explore the new collection
                <span aria-hidden="true"> &#8594;</span>
              </SectionLink>
            </div>
            <figure className="home-hero-figure">
              {headerLoading ? (
                <div className="header-tile-skeleton header-hero-skeleton" aria-hidden="true" />
              ) : (
                <img
                  src={content.heroImage}
                  alt={content.heroImageAlt}
                  width="800"
                  height="600"
                />
              )}
            </figure>
          </div>
        </section>

        <section className="archive-band" aria-label="From the curator's note">
          <div className="archive-band-inner">
            <blockquote className="archive-quote">
              {headerLoading ? (
                <div className="header-quote-skeleton" aria-hidden="true">
                  <span className="header-tile-skeleton header-quote-line" />
                  <span className="header-tile-skeleton header-quote-line short" />
                </div>
              ) : (
                <p>{content.description}</p>
              )}
            </blockquote>
            <div className="archive-tiles">
              <figure className="archive-tile" id="textile-archive">
                <div className="archive-tile-media">
                  {headerLoading ? (
                    <div className="header-tile-skeleton archive-media-skeleton" aria-hidden="true" />
                  ) : (
                    <>
                      <img
                        src={content.tile1Image}
                        alt={content.tile1ImageAlt}
                        width="400"
                        height="400"
                      />
                      {captionLines && (
                        <figcaption className="archive-tile-caption">
                          {captionLines.map((line, index) => (
                            <span key={line}>
                              {index > 0 && <br />}
                              {line}
                            </span>
                          ))}
                        </figcaption>
                      )}
                    </>
                  )}
                </div>
                {headerLoading ? (
                  <span className="header-tile-skeleton header-label-skeleton" aria-hidden="true" />
                ) : (
                  <p className="archive-tile-label">{content.tile1Text}</p>
                )}
              </figure>
              <figure className="archive-tile">
                <div className="archive-tile-media">
                  {headerLoading ? (
                    <div className="header-tile-skeleton archive-media-skeleton" aria-hidden="true" />
                  ) : (
                    <img
                      src={content.tile2Image}
                      alt={content.tile2ImageAlt}
                      width="400"
                      height="400"
                    />
                  )}
                </div>
                {headerLoading ? (
                  <span className="header-tile-skeleton header-label-skeleton" aria-hidden="true" />
                ) : (
                  <p className="archive-tile-label">{content.tile2Text}</p>
                )}
              </figure>
            </div>
          </div>
        </section>

      </div>

      <section
        className="curated-section"
        id="curated-antiques"
        aria-labelledby="curated-heading"
      >
        <h2 id="curated-heading" className="curated-heading">
          Curated Antiques <span aria-hidden="true">&middot;</span> Recent Acquisitions
        </h2>
        <div className="curated-carousel">
          <button
            type="button"
            className="curated-arrow curated-arrow-prev"
            aria-label="Scroll curated antiques left"
            onClick={() => scrollTrack(-1)}
            disabled={!canScrollLeft}
          >
            <span aria-hidden="true">&#8592;</span>
          </button>
          <ul
            className="curated-track"
            ref={trackRef}
            onScroll={updateScrollState}
          >
            {curatedItems.map((item) => (
              <li key={item.id} className="curated-card">
                <img
                  className="curated-thumb"
                  src={item.image}
                  alt=""
                  width="64"
                  height="64"
                  aria-hidden="true"
                />
                <span className="curated-name">{item.name}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="curated-arrow curated-arrow-next"
            aria-label="Scroll curated antiques right"
            onClick={() => scrollTrack(1)}
            disabled={!canScrollRight}
          >
            <span aria-hidden="true">&#8594;</span>
          </button>
        </div>
      </section>
    </>
  )
}

HomeLanding.propTypes = {
  curatedItems: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      image: PropTypes.string.isRequired,
    })
  ),
  headerContent: PropTypes.shape({
    description: PropTypes.string.isRequired,
    heroImage: PropTypes.string.isRequired,
    heroImageAlt: PropTypes.string.isRequired,
    tile1Image: PropTypes.string.isRequired,
    tile1ImageAlt: PropTypes.string.isRequired,
    tile1Text: PropTypes.string.isRequired,
    tile1Caption: PropTypes.string,
    tile2Image: PropTypes.string.isRequired,
    tile2ImageAlt: PropTypes.string.isRequired,
    tile2Text: PropTypes.string.isRequired,
    isFromWix: PropTypes.bool,
  }),
  headerLoading: PropTypes.bool,
}

export default HomeLanding
```

2. In `src/components/HomeLanding.css`:
   - Update `.archive-tile-media img` (`aspect-ratio: 1 / 1;` instead of `4 / 3`).
   - Add the loading skeleton styles right after `.archive-tile-label` (preserving all Stylelint rules: blank lines before comments, lowercase hex / tokens, range media queries, no `transition: all`):

```css
.archive-tile-media img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  border-radius: 2px;
}
```

And right after `.archive-tile-label { ... }`:

```css
/* ---- top-tile CMS loading placeholders (#426) ---- */
.header-tile-skeleton {
  display: block;
  background: linear-gradient(
    90deg,
    var(--color-stone) 25%,
    var(--color-linen) 50%,
    var(--color-stone) 75%
  );
  background-size: 200% 100%;
  animation: header-tile-shimmer 1.6s ease-in-out infinite;
  border-radius: 2px;
}

.header-hero-skeleton {
  width: 100%;
  aspect-ratio: 4 / 3;
}

.archive-media-skeleton {
  width: 100%;
  aspect-ratio: 1 / 1;
}

.header-quote-skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.header-quote-line {
  width: 100%;
  height: 1.8rem;
}

.header-quote-line.short {
  width: 72%;
}

.header-label-skeleton {
  margin-top: 0.6rem;
  width: 65%;
  height: 0.85rem;
}

@keyframes header-tile-shimmer {
  0% {
    background-position: 200% 0;
  }

  100% {
    background-position: -200% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .header-tile-skeleton {
    animation: none;
  }
}
```

3. In `src/App.jsx`:
   - Import `useWixHeaderContent`:
     ```jsx
     import { useWixHeaderContent } from './hooks/useWixHeaderContent'
     ```
   - Inside `App({ initialProducts })`, right after `const isHome = location.pathname === '/'`:
     ```jsx
     const { headerContent, headerLoading } = useWixHeaderContent({ enabled: isHome })
     ```
   - Replace `{isHome && <HomeLanding />}` with:
     ```jsx
     {isHome && (
       <HomeLanding
         headerContent={headerContent}
         headerLoading={headerLoading}
       />
     )}
     ```

- [ ] **Step 4: Run targeted and full Vitest suite, lint, typecheck, build, and Playwright E2E**

Run (`BypassSandbox: true`):

```powershell
npx vitest run; npm run lint; npm run typecheck; npm run build; npx playwright test e2e/home.spec.ts e2e/responsive-shell.spec.ts --project=chromium-desktop --project=chromium-mobile-se --config playwright.config.cjs --reporter=list
```

Expected: All Vitest tests, ESLint, TypeScript, Vite production build, and Playwright E2E checks pass with 0 errors.

- [ ] **Step 5: Commit Task 3**

Run (`BypassSandbox: true`):

```powershell
git add src/App.jsx src/App.test.jsx src/components/HomeLanding.jsx src/components/HomeLanding.css src/components/HomeLanding.test.jsx tests/brand-theme.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(home): wire top-tile hero, quote and archive tiles to Wix HeaderJewelBox (#426)" }
```
