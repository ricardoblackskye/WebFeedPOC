# Homepage Responsive Fixes & Curated Antiques Carousel Implementation Plan (#423)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all four responsive layout and interaction issues on the new homepage (`#423`): snap mobile product tiles cleanly inside the viewport after product-detail round-trips, eliminate header logo/link overlap via a two-tier medium header bar (`641px–1180px`), center stacked hero and quote copy at `<= 900px`, and replace the Curated Antiques scrollbar with flanking left/right arrow controls ready for Wix items.

**Architecture:** Use pure CSS Grid/Flex track sizing (`minmax(0, 1fr)`, `min-width: 0`, wrapping pagination) to remove the 532px intrinsic overflow that caused mobile zoom/clipping drift, a bounded `@media (width >= 641px) and (width <= 1180px)` two-row flex layout on `.app-header-bar` so the centered gold wordmark sits above a unified centered link row without duplicating DOM nodes, centered alignment inside `@media (width <= 900px)` in `HomeLanding.css`, and a ref-backed native-scroll arrow carousel in `HomeLanding.jsx` (`scroll` + `ResizeObserver` + `curatedItems` effect) with hidden scrollbars.

**Tech Stack:** React 18, Vite 6, plain CSS custom properties, Vitest + React Testing Library, Playwright E2E, ESLint, TypeScript (`tsc --noEmit`), MegaLinter (Stylelint + StandardJS + Lychee).

**Design Spec:** `docs/superpowers/specs/2026-12-27-homepage-responsive-fixes-design.md`

## Global Constraints

- **Shell:** Windows PowerShell 5.1 — chain commands with `;` and check `$LASTEXITCODE` (never `&&` or `||`).
- **Git & E2E sandbox:** Run `git` commands and Playwright browser runs with `BypassSandbox: true`.
- **Stylelint rules (enforced by MegaLinter CI):**
  - Always use range media queries (`@media (width <= 900px)`, `@media (width >= 641px) and (width <= 1180px)`).
  - Always leave an empty line before CSS comments (except when a comment is the very first line inside `{`) and an empty line after custom property (`--*`) declarations.
  - Use lowercase hex (`#1c1e1f`), space-separated `rgb(203 177 126 / 65%)`, shorthand properties (`inset`, `margin`, `padding`), and never `transition: all` or duplicate selectors within the same scope.
  - Preserve `no-descending-specificity`: in `src/App.css`, keep all `(0, 1, 1)` anchor selectors (`.app-nav a`, `.breadcrumb a`, `.footer-nav a`) above all `(0, 2, 1)` anchor pseudo-class selectors.
- **StandardJS (`JAVASCRIPT_STANDARD` in MegaLinter CI):** Runs on `.js` files not matching `wix|stripe|pr-reviewer` (including `tests/brand-theme.test.js`): 2-space indent, single quotes, no semicolons, space before function parens `function ()`, no trailing commas, single trailing newline.
- **Pre-commit hook:** Husky runs `npm run lint` and `npm run typecheck` on every `git commit`.
- **No new npm dependencies.**

---

## File Map

- Modify: `src/App.css` — `minmax(0, 1fr)` on `.app-main`, `min-width: 0` on `.products-section`, and two-tier stacked `.app-header-bar` for `641px <= width <= 1180px`.
- Modify: `src/components/ProductList.css` — `minmax(0, 1fr)` / `minmax(min(100%, 280px), 1fr)` grid columns so cards never overflow narrow viewports.
- Modify: `src/components/ProductCard.css` — `min-width: 0` on `.product-card`.
- Modify: `src/components/Pagination.css` — `flex-wrap: wrap` on `.pagination` and `.pagination-pages` plus compact `<= 479px` button sizing.
- Modify: `src/components/HomeLanding.jsx` — `.curated-carousel` wrapper, flanking left/right arrow buttons, `scrollBy` handler, and `canScrollLeft` / `canScrollRight` tracking across `scroll`, `ResizeObserver`, and `curatedItems` updates.
- Modify: `src/components/HomeLanding.css` — centered `.home-hero-copy`, `.home-hero-tagline`, and `.archive-quote` at `<= 900px`; `.curated-carousel`, `.curated-arrow`, and hidden scrollbar on `.curated-track`.
- Modify: `src/components/HomeLanding.test.jsx` — unit tests for arrow rendering, boundary disabled states, smooth `scrollBy` clicks, and `curatedItems` prop updates.
- Modify: `tests/brand-theme.test.js` — CSS contract assertions for `#423` (`minmax(0, 1fr)` grid tracks, two-tier header rule, `<= 900px` hero centering, `scrollbar-width: none`).
- Modify: `e2e/responsive-shell.spec.ts` — mobile product-detail round-trip snap/overflow E2E test and header resize non-overlap sweep (`1280px` down to `641px`).

---

### Task 1: Mobile Product Grid & Pagination Snap-to-Fit (Issue #423 Item 1)

**Files:**
- Modify: `src/App.css:309-348`
- Modify: `src/components/ProductList.css:1-20`
- Modify: `src/components/ProductCard.css:1-10`
- Modify: `src/components/Pagination.css:1-78`
- Test: `tests/brand-theme.test.js`

**Interfaces:**
- Consumes: Existing `.app-main`, `.products-section`, `.product-list`, `.product-card`, and `.pagination` class contracts.
- Produces: Zero intrinsic horizontal overflow (`document.scrollingElement.scrollWidth === clientWidth`) on phones (`>= 320px`) even when multi-page pagination is rendered.

- [ ] **Step 1: Write the failing CSS contract test in `tests/brand-theme.test.js`**

Append a new `describe` block at the bottom of `tests/brand-theme.test.js` (strict StandardJS style: 2 spaces, single quotes, no semicolons, no trailing commas):

```js
describe('Homepage responsive layout & carousel fixes (#423)', () => {
  const appCss = read('src/App.css')
  const productListCss = read('src/components/ProductList.css')
  const productCardCss = read('src/components/ProductCard.css')
  const paginationCss = read('src/components/Pagination.css')

  it('prevents mobile horizontal overflow in .app-main, .product-list, .product-card and .pagination', () => {
    const appMainBlock = appCss.match(/\.app-main\s*\{[^}]*\}/)?.[0] ?? ''
    expect(appMainBlock).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s+350px/)

    const productsSectionBlock = appCss.match(/\.products-section\s*\{[^}]*\}/)?.[0] ?? ''
    expect(productsSectionBlock).toMatch(/min-width:\s*0/)

    expect(productListCss).toMatch(/minmax\(min\(100%,\s*280px\),\s*1fr\)/)
    expect(productListCss).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/)
    expect(productListCss).toMatch(/repeat\(2,\s*minmax\(0,\s*1fr\)\)/)

    const productCardBlock = productCardCss.match(/\.product-card\s*\{[^}]*\}/)?.[0] ?? ''
    expect(productCardBlock).toMatch(/min-width:\s*0/)

    const paginationBlock = paginationCss.match(/\.pagination\s*\{[^}]*\}/)?.[0] ?? ''
    expect(paginationBlock).toMatch(/flex-wrap:\s*wrap/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: FAIL on `prevents mobile horizontal overflow in .app-main, .product-list, .product-card and .pagination`.

- [ ] **Step 3: Update `src/App.css`, `src/components/ProductList.css`, `src/components/ProductCard.css`, and `src/components/Pagination.css`**

1. In `src/App.css`, update `.app-main`, add `.products-section`, and update `@media (width <= 968px)`:

```css
.app-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 350px;
  gap: 2rem;
}

.products-section {
  min-width: 0;
}
```

And in `@media (width <= 968px)` in `src/App.css`:

```css
@media (width <= 968px) {
  .app-main {
    grid-template-columns: minmax(0, 1fr);
  }

  .cart-section {
    order: -1;
  }
}
```

2. Replace `src/components/ProductList.css` with:

```css
.product-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 1.5rem;
}

/* phones: single column (≤479px) */
@media (width <= 479px) {
  .product-list {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* tablets: two columns (480–768px). Contiguous with the phone tier above
   (no gap, no overlap): at exactly 480px the 2-col rule applies. */
@media (width >= 480px) and (width <= 768px) {
  .product-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
```

3. In `src/components/ProductCard.css`, add `min-width: 0;` to `.product-card`:

```css
.product-card {
  min-width: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-tile-border);
  border-radius: 12px;
  overflow: hidden;
  transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
  cursor: pointer;
}
```

4. In `src/components/Pagination.css`, add `flex-wrap: wrap` to `.pagination` and `.pagination-pages`, and append the `@media (width <= 479px)` block at the end of the file:

```css
.pagination {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.5rem;
  margin-top: 2rem;
  padding: 1rem 0;
}
```

```css
.pagination-pages {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.25rem;
}
```

And at the end of `src/components/Pagination.css`:

```css
@media (width <= 479px) {
  .pagination {
    gap: 0.35rem;
  }

  .pagination-btn {
    padding: 0.45rem 0.7rem;
    font-size: 0.78rem;
  }

  .pagination-page {
    width: 32px;
    height: 32px;
    font-size: 0.85rem;
  }

  .pagination-ellipsis {
    width: 24px;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: PASS.

- [ ] **Step 5: Commit Task 1**

Run (`BypassSandbox: true`):

```powershell
git add src/App.css src/components/ProductList.css src/components/ProductCard.css src/components/Pagination.css tests/brand-theme.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "fix(layout): prevent mobile product grid overflow from unwrapped pagination (#423)" }
```

---

### Task 2: Two-Tier Medium Header Bar & Stacked Hero Centering (Issue #423 Items 2a & 2b)

**Files:**
- Modify: `src/App.css:198-257`
- Modify: `src/components/HomeLanding.css:235-260`
- Modify: `tests/brand-theme.test.js`

**Interfaces:**
- Consumes: Existing `.app-header-bar`, `.app-header-brand`, `.app-nav`, `.app-nav-left`, `.app-header-right`, `.home-hero-copy`, `.home-hero-tagline`, and `.archive-quote` selectors (no DOM structure changes in `src/App.jsx`).
- Produces: Non-overlapping two-row header across `641px <= width <= 1180px`, unchanged single-row 3-column header at `>= 1181px`, unchanged hamburger header at `<= 640px`, and centered hero/quote copy at `<= 900px`.

- [ ] **Step 1: Add failing tests for 2a and 2b in `tests/brand-theme.test.js`**

Inside `describe('Homepage responsive layout & carousel fixes (#423)', ...)` in `tests/brand-theme.test.js`, add `const landingCss = read('src/components/HomeLanding.css')` and two new `it(...)` tests:

```js
  it('stacks the header brand above a centered link row on medium viewports (641px to 1180px)', () => {
    expect(appCss).toMatch(/@media\s*\(width\s*>=\s*641px\)\s*and\s*\(width\s*<=\s*1180px\)/)
    expect(appCss).toMatch(/order:\s*-1/)
    expect(appCss).toMatch(/flex:\s*0 0 100%/)
  })

  it('centers stacked hero copy, tagline and archive quote at <= 900px', () => {
    const media900Index = landingCss.indexOf('@media (width <= 900px)')
    expect(media900Index).toBeGreaterThan(-1)
    const responsiveTail = landingCss.slice(media900Index)
    expect(responsiveTail).toMatch(/\.home-hero-copy\s*\{\s*text-align:\s*center;/)
    expect(responsiveTail).toMatch(/\.home-hero-tagline\s*\{\s*margin-inline:\s*auto;/)
    expect(responsiveTail).toMatch(/\.archive-quote\s*\{\s*text-align:\s*center;/)
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: FAIL on both new `#423` assertions.

- [ ] **Step 3: Update `src/App.css` medium header breakpoints and `src/components/HomeLanding.css` `<= 900px` alignment**

1. In `src/App.css`, replace the two medium header media blocks (`@media (width <= 1024px)` and `@media (width <= 768px)` right above the `/* Hamburger breakpoint = 640px ... */` comment) with the bounded two-tier rules:

```css
/* Between 1180px and the 640px hamburger, all six nav items cannot share a single
   row beside the centered wordmark without colliding (#423 2a). Stack the gold
   wordmark on its own top row and center the combined link row underneath it. */
@media (width >= 641px) and (width <= 1180px) {
  .app-header-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0.55rem 1.25rem;
    padding: 0.65rem 1.25rem;
  }

  .app-header-brand {
    order: -1;
    flex: 0 0 100%;
  }

  .app-nav,
  .app-header-right {
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.45rem 1.25rem;
  }

  .app-nav a,
  .cart-btn {
    font-size: 0.68rem;
    letter-spacing: 0.12em;
  }

  .brand-wordmark {
    width: clamp(160px, 24vw, 240px);
  }
}

@media (width >= 641px) and (width <= 768px) {
  .app-header-bar {
    gap: 0.5rem 0.85rem;
    padding: 0.55rem 0.85rem;
  }

  .app-nav,
  .app-header-right {
    gap: 0.4rem 0.85rem;
  }

  .app-nav a,
  .cart-btn {
    font-size: 0.64rem;
    letter-spacing: 0.09em;
  }

  .brand-wordmark {
    width: clamp(145px, 24vw, 200px);
  }
}
```

2. In `src/components/HomeLanding.css`, update `@media (width <= 900px)` to center `.home-hero-copy`, `.home-hero-tagline`, and `.archive-quote`:

```css
/* ---- responsive ---- */
@media (width <= 900px) {
  .home-frame {
    --archive-pad-bottom: 2rem;
  }

  .home-hero-inner,
  .archive-band-inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.75rem;
  }

  .home-hero-inner {
    padding: 2.25rem 1.5rem 2.5rem;
  }

  .home-hero-copy {
    text-align: center;
  }

  .home-hero-tagline {
    margin-inline: auto;
  }

  .archive-band-inner {
    padding: 2rem 1.5rem var(--archive-pad-bottom);
  }

  .archive-quote {
    text-align: center;
  }
}
```

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `npx vitest run tests/brand-theme.test.js src/App.test.jsx`
Expected: PASS.

- [ ] **Step 5: Commit Task 2**

Run (`BypassSandbox: true`):

```powershell
git add src/App.css src/components/HomeLanding.css tests/brand-theme.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "fix(layout): add two-tier medium header bar and center stacked hero copy (#423)" }
```

---

### Task 3: Curated Antiques Scrollbar-Free Arrow Carousel (Issue #423 Item 2c)

**Files:**
- Modify: `src/components/HomeLanding.jsx`
- Modify: `src/components/HomeLanding.css`
- Modify: `src/components/HomeLanding.test.jsx`
- Modify: `tests/brand-theme.test.js`

**Interfaces:**
- Consumes: `HomeLanding({ curatedItems = CURATED_ANTIQUES_MOCK })` prop seam (`Array<{ id: string, name: string, image: string }>`).
- Produces:
  - `.curated-carousel` flex wrapper inside `#curated-antiques`.
  - Left button (`aria-label="Scroll curated antiques left"`, `.curated-arrow.curated-arrow-prev`) and right button (`aria-label="Scroll curated antiques right"`, `.curated-arrow.curated-arrow-next`) flanking `<ul className="curated-track">`.
  - Hidden native scrollbar (`scrollbar-width: none` + `::-webkit-scrollbar { display: none; }`) with smooth `scrollBy` navigation and reactive `disabled` states when `curatedItems` or container dimensions change.

- [ ] **Step 1: Write failing unit & CSS tests in `src/components/HomeLanding.test.jsx` and `tests/brand-theme.test.js`**

1. In `src/components/HomeLanding.test.jsx`, add a new `describe('#423 Curated Antiques arrow carousel', ...)` block:

```jsx
describe('#423 Curated Antiques arrow carousel', () => {
  function setTrackMetrics(track, { scrollLeft = 0, clientWidth = 400, scrollWidth = 1000 } = {}) {
    Object.defineProperty(track, 'scrollLeft', { value: scrollLeft, configurable: true, writable: true })
    Object.defineProperty(track, 'clientWidth', { value: clientWidth, configurable: true })
    Object.defineProperty(track, 'scrollWidth', { value: scrollWidth, configurable: true })
  }

  it('renders flanking left and right arrow buttons and disables both when all items fit', () => {
    render(
      <RouterWrapper>
        <HomeLanding />
      </RouterWrapper>
    )

    const leftBtn = screen.getByRole('button', { name: 'Scroll curated antiques left' })
    const rightBtn = screen.getByRole('button', { name: 'Scroll curated antiques right' })
    const track = document.querySelector('.curated-track')

    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 1200, scrollWidth: 1200 })
    fireEvent.scroll(track)

    expect(leftBtn.disabled).toBe(true)
    expect(rightBtn.disabled).toBe(true)
  })

  it('scrolls the track smoothly via arrow buttons and updates disabled states at boundaries', () => {
    render(
      <RouterWrapper>
        <HomeLanding />
      </RouterWrapper>
    )

    const leftBtn = screen.getByRole('button', { name: 'Scroll curated antiques left' })
    const rightBtn = screen.getByRole('button', { name: 'Scroll curated antiques right' })
    const track = document.querySelector('.curated-track')
    track.scrollBy = vi.fn()

    // Start of overflowing list: left disabled, right enabled
    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1000 })
    fireEvent.scroll(track)
    expect(leftBtn.disabled).toBe(true)
    expect(rightBtn.disabled).toBe(false)

    fireEvent.click(rightBtn)
    expect(track.scrollBy).toHaveBeenCalledTimes(1)
    const [rightArg] = track.scrollBy.mock.calls[0]
    expect(rightArg.left).toBeGreaterThan(0)
    expect(rightArg.behavior).toBe('smooth')

    // Mid-scroll: both arrows enabled
    setTrackMetrics(track, { scrollLeft: 250, clientWidth: 400, scrollWidth: 1000 })
    fireEvent.scroll(track)
    expect(leftBtn.disabled).toBe(false)
    expect(rightBtn.disabled).toBe(false)

    fireEvent.click(leftBtn)
    expect(track.scrollBy).toHaveBeenCalledTimes(2)
    const [leftArg] = track.scrollBy.mock.calls[1]
    expect(leftArg.left).toBeLessThan(0)
    expect(leftArg.behavior).toBe('smooth')

    // End of list: right disabled, left enabled
    setTrackMetrics(track, { scrollLeft: 600, clientWidth: 400, scrollWidth: 1000 })
    fireEvent.scroll(track)
    expect(leftBtn.disabled).toBe(false)
    expect(rightBtn.disabled).toBe(true)
  })

  it('recalculates arrow availability when curatedItems update (Wix async feed seam)', () => {
    const { rerender } = render(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK.slice(0, 1)} />
      </RouterWrapper>
    )

    const rightBtn = screen.getByRole('button', { name: 'Scroll curated antiques right' })
    const track = document.querySelector('.curated-track')

    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 400, scrollWidth: 400 })
    fireEvent.scroll(track)
    expect(rightBtn.disabled).toBe(true)

    // Simulate Wix products populating the track with overflowing width
    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 })
    rerender(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK} />
      </RouterWrapper>
    )

    expect(rightBtn.disabled).toBe(false)
  })
})
```

2. In `tests/brand-theme.test.js`, inside `describe('Homepage responsive layout & carousel fixes (#423)', ...)`, add:

```js
  it('hides the horizontal scrollbar on .curated-track and styles .curated-arrow controls', () => {
    const trackBlock = landingCss.match(/\.curated-track\s*\{[^}]*\}/)?.[0] ?? ''
    expect(trackBlock).toMatch(/scrollbar-width:\s*none/)
    expect(trackBlock).not.toMatch(/scrollbar-width:\s*thin/)
    expect(landingCss).toMatch(/\.curated-track::-webkit-scrollbar\s*\{\s*display:\s*none;/)
    expect(landingCss).toMatch(/\.curated-arrow\s*\{/)
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/HomeLanding.test.jsx tests/brand-theme.test.js`
Expected: FAIL — arrow buttons are missing and `.curated-track` still uses `scrollbar-width: thin`.

- [ ] **Step 3: Implement the arrow carousel in `src/components/HomeLanding.jsx` and `src/components/HomeLanding.css`**

1. Update `src/components/HomeLanding.jsx` to track scroll boundaries and drive smooth arrow scrolling:

```jsx
import { useRef, useState, useEffect, useCallback } from 'react'
import PropTypes from 'prop-types'
import SectionLink from './SectionLink'
import { CURATED_ANTIQUES_MOCK } from '../data/curatedAntiques'
import './HomeLanding.css'

/**
 * The home page's editorial top (#420 / #423):
 * the Living Archive hero, the curator's-note band with its two archive tiles,
 * and the Curated Antiques recent-acquisitions arrow carousel.
 *
 * `curatedItems` is the seam for the store catalogue: it defaults to the
 * mock list so the row can be reviewed before the Wix products feed it.
 */
function HomeLanding({ curatedItems = CURATED_ANTIQUES_MOCK }) {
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
      <div className="home-frame">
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
              <img
                src="/images/mock/hero-living-archive.svg"
                alt="A terracotta urn and two candlesticks on a stone ledge beside a sunlit window"
                width="800"
                height="600"
              />
            </figure>
          </div>
        </section>

        <section className="archive-band" aria-label="From the curator's note">
          <div className="archive-band-inner">
            <blockquote className="archive-quote">
              <p>
                &ldquo;An écrin is a jewel box&mdash;a sanctuary for things that
                endure.&rdquo;
              </p>
            </blockquote>
            <div className="archive-tiles">
              <figure className="archive-tile" id="textile-archive">
                <div className="archive-tile-media">
                  <img
                    src="/images/mock/tile-textile-archive.svg"
                    alt="Folded 18th century French linen and hemp textiles"
                    width="400"
                    height="400"
                  />
                  <figcaption className="archive-tile-caption">
                    18th Century French Linen
                    <br />
                    &amp; Hemp Textiles
                  </figcaption>
                </div>
                <p className="archive-tile-label">02 &middot; The Textile Archive</p>
              </figure>
              <figure className="archive-tile">
                <div className="archive-tile-media">
                  <img
                    src="/images/mock/tile-earthenware.svg"
                    alt="Terracotta amphora on a pale stone ledge"
                    width="400"
                    height="400"
                  />
                </div>
                <p className="archive-tile-label">03 &middot; Earthenware &amp; Clay</p>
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
}

export default HomeLanding
```

2. In `src/components/HomeLanding.css`, update the `/* ---- curated antiques row ---- */` section and the `@media (width <= 640px)` block:

```css
/* ---- curated antiques row ---- */
.curated-section {
  background-color: var(--color-stone);
  padding: 2.25rem 0 2.5rem;
  scroll-margin-top: 1rem;
}

.curated-heading {
  margin: 0 0 1.5rem;
  padding: 0 1rem;
  text-align: center;
  font-family: var(--font-secondary);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--color-charcoal);
}

.curated-carousel {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.curated-track {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  gap: 1.75rem;
  list-style: none;
  margin: 0;
  padding: 0.25rem 0;
  overflow-x: auto;
  scrollbar-width: none;
}

.curated-track::-webkit-scrollbar {
  display: none;
}

.curated-arrow {
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--color-forest-slate);
  background-color: var(--color-quote-band);
  color: var(--color-charcoal);
  font-size: 1.1rem;
  line-height: 1;
  letter-spacing: 0;
  text-transform: none;
}

.curated-arrow:focus-visible {
  outline: 2px solid var(--color-header-bar);
  outline-offset: 2px;
}

.curated-arrow:disabled,
.curated-arrow:disabled:hover {
  background-color: var(--color-quote-band);
  border-color: rgb(42 51 46 / 35%);
  color: var(--color-tile-muted);
  opacity: 0.4;
  cursor: not-allowed;
}

.curated-arrow:hover:not(:disabled) {
  background-color: var(--color-header-bar);
  border-color: var(--color-header-bar);
  color: var(--color-linen);
}
```

And inside `@media (width <= 640px)` at the bottom of `src/components/HomeLanding.css`:

```css
@media (width <= 640px) {
  .home-frame {
    --archive-pad-bottom: 1.75rem;
  }

  .home-hero-inner {
    padding: 1.75rem 1rem 2rem;
    gap: 1.5rem;
  }

  .archive-band-inner {
    padding: 1.75rem 1rem var(--archive-pad-bottom);
  }

  .curated-carousel {
    padding: 0 0.75rem;
    gap: 0.5rem;
  }

  .curated-track {
    gap: 1.25rem;
  }

  .curated-card {
    width: 13.5rem;
  }

  .curated-arrow {
    width: 36px;
    height: 36px;
    font-size: 1rem;
  }
}
```

- [ ] **Step 4: Run tests, lint, and typecheck**

Run:

```powershell
npx vitest run src/components/HomeLanding.test.jsx tests/brand-theme.test.js; npm run lint; npm run typecheck
```

Expected: PASS with 0 errors.

- [ ] **Step 5: Commit Task 3**

Run (`BypassSandbox: true`):

```powershell
git add src/components/HomeLanding.jsx src/components/HomeLanding.css src/components/HomeLanding.test.jsx tests/brand-theme.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(home): replace curated antiques scrollbar with flanking arrow controls (#423)" }
```

---

### Task 4: Playwright Responsive E2E Regression Suite & Full Build Verification

**Files:**
- Modify: `e2e/responsive-shell.spec.ts`

**Interfaces:**
- Consumes: All layout fixes from Tasks 1–3.
- Produces: End-to-end browser verification across mobile round-trip navigation (`/` → `/products/:slug` → back to `/`), intermediate header widths (`1280px` down to `641px`), stacked hero centering (`<= 900px`), and Curated Antiques arrow scrolling.

- [ ] **Step 1: Add Playwright E2E regression tests in `e2e/responsive-shell.spec.ts`**

Append a new `test.describe('Homepage responsive regressions (#423)', ...)` block to `e2e/responsive-shell.spec.ts`:

```ts
// ---- Issue #423 regressions ----
test.describe('Homepage responsive regressions (#423)', () => {
  test('mobile product detail round-trip snaps product tiles evenly inside viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/')
    await page.waitForSelector('.product-card-link', { timeout: 15000 })
    await expectNoHorizontalScroll(page)

    await page.locator('.product-card-link').first().click()
    await page.waitForSelector('.product-page', { timeout: 15000 })
    await expectNoHorizontalScroll(page)

    await page.goBack()
    await page.waitForSelector('.product-card', { timeout: 15000 })
    await expectNoHorizontalScroll(page)

    const cardBox = await page.locator('.product-card').first().boundingBox()
    expect(cardBox).not.toBeNull()
    if (cardBox) {
      expect(cardBox.x).toBeGreaterThanOrEqual(0)
      expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(375.5)
      const rightMargin = 375 - (cardBox.x + cardBox.width)
      expect(Math.abs(cardBox.x - rightMargin)).toBeLessThanOrEqual(2)
    }
  })

  test('header brand never overlaps navigation links across intermediate widths (1280px down to 641px)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    for (const width of [1280, 1180, 1100, 1024, 900, 768, 641]) {
      await page.setViewportSize({ width, height: 800 })
      await expectNoHorizontalScroll(page)

      const brandBox = await page.locator('.app-header-brand img.brand-wordmark').boundingBox()
      expect(brandBox, `brand wordmark visible at ${width}px`).not.toBeNull()

      const overlaps = await page.evaluate(() => {
        const brand = document.querySelector('.app-header-brand img.brand-wordmark')?.getBoundingClientRect()
        if (!brand) return ['missing-brand']
        const items = [...document.querySelectorAll('.app-nav a, .cart-btn')]
        return items
          .filter((el) => {
            const r = el.getBoundingClientRect()
            if (r.width === 0 || r.height === 0) return false
            const horizOverlap = r.left < brand.right - 0.5 && r.right > brand.left + 0.5
            const vertOverlap = r.top < brand.bottom - 0.5 && r.bottom > brand.top + 0.5
            return horizOverlap && vertOverlap
          })
          .map((el) => el.textContent?.trim() || el.className)
      })
      expect(overlaps, `no nav overlap with brand at ${width}px`).toEqual([])
    }
  })

  test('stacked hero copy is centered at <= 900px and curated antiques arrows scroll track', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const copyAlign = await page.locator('.home-hero-copy').evaluate(
      (el) => getComputedStyle(el).textAlign
    )
    expect(copyAlign).toBe('center')

    const scrollbarWidth = await page.locator('.curated-track').evaluate(
      (el) => getComputedStyle(el).scrollbarWidth
    )
    expect(scrollbarWidth).toBe('none')

    const leftBtn = page.getByRole('button', { name: 'Scroll curated antiques left' })
    const rightBtn = page.getByRole('button', { name: 'Scroll curated antiques right' })
    await expect(leftBtn).toBeDisabled()
    await expect(rightBtn).toBeEnabled()

    await rightBtn.click()
    await expect.poll(
      () => page.locator('.curated-track').evaluate((el) => el.scrollLeft),
      { timeout: 5000 }
    ).toBeGreaterThan(0)
    await expect(leftBtn).toBeEnabled()
  })
})
```

- [ ] **Step 2: Run full Playwright responsive-shell E2E suite, Vitest suite, lint, typecheck, and production build**

Run (`BypassSandbox: true`):

```powershell
npx playwright test e2e/responsive-shell.spec.ts --config playwright.config.cjs; npx vitest run; npm run lint; npm run typecheck; npm run build
```

Expected: All Playwright tests, Vitest tests, ESLint, TypeScript, and Vite production build pass with 0 errors.

- [ ] **Step 3: Commit Task 4**

Run (`BypassSandbox: true`):

```powershell
git add e2e/responsive-shell.spec.ts; if ($LASTEXITCODE -eq 0) { git commit -m "test(e2e): verify mobile tile snap, header non-overlap and curated carousel (#423)" }
```
