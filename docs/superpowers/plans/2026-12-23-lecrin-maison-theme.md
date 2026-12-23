# L'Écrin Maison Brand Theme & Visual Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the storefront to the **L'Écrin Maison** visual identity (`www.lecrinmaison.co.uk`) using the official five-swatch colour palette, serif/tracked-sans typography system, custom circular `L'É` monogram seal & botanical SVG assets, Forest Slate header/footer anchors, and Raw Natural Linen core canvas.

**Architecture:** Establish official palette and semantic CSS custom properties in `src/index.css` with Raw Natural Linen (`#efe9dc`) as the default canvas and Forest Slate (`#2a332e`) as the architectural brand anchor (plus dark-mode token overrides). Create four vector SVGs in `public/`, cut over `SITE_NAME` and `SITE_URL` in `src/utils/structuredData.ts`, `index.html`, and `scripts/prerender.mjs`, restyle the header/footer shell in `src/App.jsx` & `src/App.css`, and harmonize all component and page stylesheets onto the semantic tokens.

**Tech Stack:** React 18, Vite 6, CSS Custom Properties, SVG, Vitest + React Testing Library, Playwright.

## Global Constraints

- **No New Dependencies:** Pure CSS, SVG, and existing packages only.
- **Official Palette Hex Values (exact from concept sheet):**
  - Forest Slate: `#2a332e`
  - Antique Brass Gold: `#b2945b` (hover `#977942`, light `#cbb17e`)
  - Raw Natural Linen: `#efe9dc`
  - Deep Charcoal: `#1c1e1f`
  - Warm Stone / Putty: `#d8d1c4`
- **Brand Identity:** `SITE_NAME = "L'Écrin Maison"`, tagline `Curated Antiques · Homeware · Objects of Curiosity`, `SITE_URL = 'https://www.lecrinmaison.co.uk'`.
- **Single `<h1>` Invariant:** Only the header brand heading is `<h1>`.
- **Responsive & Accessibility Contracts:** Preserve `#111` touch targets (`font-size: 16px`, `min-height: 44px`, phone stack `<= 479px`), `#108` hamburger (`<= 640px`) and cart drawer (`<= 768px`), Story `#242` bold `var(--color-gold)` tokens on `CategoryFilter`/`SortControls`, WCAG AA contrast, and zero horizontal overflow.
- **MegaLinter Compliance:** ESLint, TypeScript (`tsc --noEmit`), Stylelint (range media queries `@media (width <= ...)`, space-separated `rgb(... / ...)`, lowercase hex, strict `no-descending-specificity`), StandardJS on non-Wix `.js` files (e.g. `tests/brand-theme.test.js`), `jscpd <= 5%`, and `lychee` link safety.

---

## File Structure

- Create: `public/favicon.svg`, `public/images/logo-seal.svg`, `public/images/logo-seal-dark.svg`, `public/images/leaf-flourish.svg` — L'Écrin Maison vector brand marks & botanical flourishes.
- Create: `tests/brand-theme.test.js` — StandardJS-formatted unit test suite verifying SVG assets, official palette hex tokens, typography, and `index.html` favicon/brand metadata.
- Modify: `index.html`, `.lycheeignore` — wire `/favicon.svg` and L'Écrin Maison SEO head defaults.
- Modify: `src/index.css` — official palette variables, semantic tokens, Google Fonts (`Cormorant Garamond`, `EB Garamond`, `Montserrat`, `Lato`), Linen-first default canvas, and dark-mode token overrides.
- Modify: `src/utils/structuredData.ts`, `scripts/prerender.mjs` — cut over `SITE_NAME` and `SITE_URL`.
- Modify: `src/App.jsx`, `src/App.css`, `src/App.test.jsx` — Forest Slate header banner with `L'É` seal + leaf flourishes, Forest Slate footer, and updated brand assertions.
- Modify: `src/pages/AboutPage.jsx`, `src/pages/FooterContentPage.jsx`, `src/pages/ArchitecturePage.jsx`, `src/pages/ReleasenotesPage.jsx` — replace remaining hardcoded `Antiques Marketplace` meta strings with `SITE_NAME`.
- Modify: `src/components/CategoryFilter.css`, `src/components/CategoryFilter.test.jsx`, `src/components/SortControls.css`, `src/components/ProductCard.css`, `src/components/Cart.css`, `src/components/ProductPage.css`, `src/components/ProductModal.css`, `src/components/Pagination.css`, `src/components/OrderConfirmation.css`, `src/pages/OrderHistory.css`, `src/pages/AboutPage.css`, `src/pages/FooterContentPage.css`, `src/pages/ContactPage.css`, `src/pages/ArchitecturePage.css`, `src/pages/ReleasenotesPage.css` — harmonize onto L'Écrin Maison semantic tokens.
- Modify: `e2e/home.spec.ts`, `e2e/about.spec.ts` — update brand heading assertions to `L'Écrin Maison`.

---

### Task 1: L'Écrin Maison Vector Brand Assets, Favicon & `index.html`

**Files:**
- Create: `public/favicon.svg`
- Create: `public/images/logo-seal.svg`
- Create: `public/images/logo-seal-dark.svg`
- Create: `public/images/leaf-flourish.svg`
- Create: `tests/brand-theme.test.js`
- Modify: `index.html:1-24`
- Modify: `.lycheeignore:1-18`

**Interfaces:**
- Produces: Static SVG assets served at `/favicon.svg`, `/images/logo-seal.svg`, `/images/logo-seal-dark.svg`, and `/images/leaf-flourish.svg`.

- [ ] **Step 1: Write failing asset & `index.html` tests in `tests/brand-theme.test.js` (StandardJS style)**

```js
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const read = (relPath) => readFileSync(path.resolve(process.cwd(), relPath), 'utf8')

describe("L'Écrin Maison brand assets & index.html (#415)", () => {
  const expectedSvgs = [
    'public/favicon.svg',
    'public/images/logo-seal.svg',
    'public/images/logo-seal-dark.svg',
    'public/images/leaf-flourish.svg'
  ]

  it.each(expectedSvgs)('provides valid SVG asset %s using official palette colours', (svgPath) => {
    expect(existsSync(path.resolve(process.cwd(), svgPath))).toBe(true)
    const svg = read(svgPath)
    expect(svg).toMatch(/<svg[\s\S]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
    expect(svg).toMatch(/#b2945b/i)
  })

  it('wires /favicon.svg and L\'Écrin Maison metadata in index.html', () => {
    const html = read('index.html')
    expect(html).toContain('href="/favicon.svg"')
    expect(html).not.toContain('/vite.svg')
    expect(html).toContain("L'Écrin Maison")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: FAIL — SVG files do not exist and `index.html` still references `/vite.svg` and `Antiques Marketplace`.

- [ ] **Step 3: Create the four vector SVG assets and update `index.html` & `.lycheeignore`**

Create `public/favicon.svg`:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="L'Écrin Maison monogram">
  <circle cx="32" cy="32" r="30" fill="#2a332e" stroke="#b2945b" stroke-width="3" />
  <circle cx="32" cy="32" r="24" fill="none" stroke="#b2945b" stroke-width="1" opacity="0.85" />
  <text x="32" y="40" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="24" font-weight="500" fill="#b2945b" letter-spacing="1">L'É</text>
</svg>
```

Create `public/images/logo-seal.svg`:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" role="img" aria-label="L'Écrin Maison — Curated Antiques and Homeware">
  <defs>
    <path id="topArcLight" d="M 38,110 A 72,72 0 1,1 182,110" />
    <path id="bottomArcLight" d="M 34,112 A 76,76 0 0,0 186,112" />
  </defs>
  <circle cx="110" cy="110" r="102" fill="#efe9dc" stroke="#b2945b" stroke-width="4" />
  <circle cx="110" cy="110" r="94" fill="none" stroke="#b2945b" stroke-width="1.5" />
  <circle cx="110" cy="110" r="56" fill="none" stroke="#b2945b" stroke-width="1.5" />
  <text fill="#2a332e" font-family="Georgia, 'Times New Roman', serif" font-size="16" font-weight="600" letter-spacing="2.8">
    <textPath href="#topArcLight" startOffset="50%" text-anchor="middle">L'ÉCRIN MAISON</textPath>
  </text>
  <text fill="#2a332e" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" letter-spacing="1.6">
    <textPath href="#bottomArcLight" startOffset="50%" text-anchor="middle">CURATED ANTIQUES &amp; HOMEWARE</textPath>
  </text>
  <path d="M110 66 L112.5 72 L118.5 74.5 L112.5 77 L110 83 L107.5 77 L101.5 74.5 L107.5 72 Z" fill="#b2945b" />
  <path d="M110 137 L112.5 143 L118.5 145.5 L112.5 148 L110 154 L107.5 148 L101.5 145.5 L107.5 143 Z" fill="#b2945b" />
  <path d="M40 105 L41.8 109.2 L46 111 L41.8 112.8 L40 117 L38.2 112.8 L34 111 L38.2 109.2 Z" fill="#b2945b" />
  <path d="M180 105 L181.8 109.2 L186 111 L181.8 112.8 L180 117 L178.2 112.8 L174 111 L178.2 109.2 Z" fill="#b2945b" />
  <text x="110" y="124" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="500" fill="#2a332e" letter-spacing="1">L'É</text>
</svg>
```

Create `public/images/logo-seal-dark.svg`:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" role="img" aria-label="L'Écrin Maison — Curated Antiques and Homeware">
  <defs>
    <path id="topArcDark" d="M 38,110 A 72,72 0 1,1 182,110" />
    <path id="bottomArcDark" d="M 34,112 A 76,76 0 0,0 186,112" />
  </defs>
  <circle cx="110" cy="110" r="102" fill="#2a332e" stroke="#b2945b" stroke-width="4" />
  <circle cx="110" cy="110" r="94" fill="none" stroke="#b2945b" stroke-width="1.5" />
  <circle cx="110" cy="110" r="56" fill="none" stroke="#b2945b" stroke-width="1.5" />
  <text fill="#efe9dc" font-family="Georgia, 'Times New Roman', serif" font-size="16" font-weight="600" letter-spacing="2.8">
    <textPath href="#topArcDark" startOffset="50%" text-anchor="middle">L'ÉCRIN MAISON</textPath>
  </text>
  <text fill="#cbb17e" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" letter-spacing="1.6">
    <textPath href="#bottomArcDark" startOffset="50%" text-anchor="middle">CURATED ANTIQUES &amp; HOMEWARE</textPath>
  </text>
  <path d="M110 66 L112.5 72 L118.5 74.5 L112.5 77 L110 83 L107.5 77 L101.5 74.5 L107.5 72 Z" fill="#b2945b" />
  <path d="M110 137 L112.5 143 L118.5 145.5 L112.5 148 L110 154 L107.5 148 L101.5 145.5 L107.5 143 Z" fill="#b2945b" />
  <path d="M40 105 L41.8 109.2 L46 111 L41.8 112.8 L40 117 L38.2 112.8 L34 111 L38.2 109.2 Z" fill="#b2945b" />
  <path d="M180 105 L181.8 109.2 L186 111 L181.8 112.8 L180 117 L178.2 112.8 L174 111 L178.2 109.2 Z" fill="#b2945b" />
  <text x="110" y="124" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="500" fill="#b2945b" letter-spacing="1">L'É</text>
</svg>
```

Create `public/images/leaf-flourish.svg`:

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 88" fill="none" aria-hidden="true">
  <path d="M36 82 C34 62 30 42 20 12" stroke="#b2945b" stroke-width="1.6" stroke-linecap="round" />
  <path d="M33 66 C20 63 14 55 12 46 C22 48 29 55 33 66 Z" stroke="#b2945b" stroke-width="1.4" fill="none" />
  <path d="M31 50 C43 44 50 35 53 26 C42 29 35 38 31 50 Z" stroke="#b2945b" stroke-width="1.4" fill="none" />
  <path d="M26 36 C16 32 10 25 8 18 C17 20 23 26 26 36 Z" stroke="#b2945b" stroke-width="1.4" fill="none" />
  <path d="M23 22 C31 16 36 10 38 4 C30 7 25 13 23 22 Z" stroke="#b2945b" stroke-width="1.4" fill="none" />
</svg>
```

Update `index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!--seo-head-start-->
    <title>L'Écrin Maison — Curated Antiques, Homeware &amp; Objects of Curiosity</title>
    <meta name="description" content="Discover curated 18th &amp; 19th century antiques, homeware, and objects of curiosity from L'Écrin Maison." />
    <meta name="robots" content="index, follow" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="L'Écrin Maison" />
    <meta property="og:title" content="L'Écrin Maison — Curated Antiques, Homeware &amp; Objects of Curiosity" />
    <meta property="og:description" content="Discover curated antiques, homeware, and objects of curiosity from L'Écrin Maison." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="L'Écrin Maison" />
    <meta name="twitter:description" content="Curated antiques, homeware, and objects of curiosity." />
    <!--seo-head-end-->
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

In `.lycheeignore`, add `/favicon.svg` right next to `/vite.svg` and `https://www.lecrinmaison.co.uk/` right next to `https://www.antiquesmarketplace.co.uk/`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: PASS (5 tests green).

- [ ] **Step 5: Commit**

```bash
git add public/favicon.svg public/images/logo-seal.svg public/images/logo-seal-dark.svg public/images/leaf-flourish.svg index.html .lycheeignore tests/brand-theme.test.js
git commit -m "feat(brand): add L'Ecrin Maison vector SVG logos, favicon, and index.html metadata (#415)"
```

---

### Task 2: Official Colour Palette, Typography & Semantic Tokens (`src/index.css`)

**Files:**
- Modify: `src/index.css:1-108`
- Modify: `tests/brand-theme.test.js`

**Interfaces:**
- Produces: Official CSS custom properties on `:root` (`--color-forest-slate`, `--color-gold`, `--color-gold-hover`, `--color-gold-light`, `--color-linen`, `--color-charcoal`, `--color-stone`, `--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-border`, `--font-display`, `--font-primary`, `--font-secondary`).

- [ ] **Step 1: Add failing palette & typography assertions to `tests/brand-theme.test.js`**

Append to `tests/brand-theme.test.js`:

```js
describe("L'Écrin Maison palette & typography tokens in src/index.css (#415)", () => {
  const indexCss = read('src/index.css')

  it('defines all five official palette swatches on :root', () => {
    expect(indexCss).toMatch(/--color-forest-slate:\s*#2a332e/i)
    expect(indexCss).toMatch(/--color-gold:\s*#b2945b/i)
    expect(indexCss).toMatch(/--color-linen:\s*#efe9dc/i)
    expect(indexCss).toMatch(/--color-charcoal:\s*#1c1e1f/i)
    expect(indexCss).toMatch(/--color-stone:\s*#d8d1c4/i)
  })

  it('uses Raw Natural Linen as the default canvas and loads Display Serif + Tracked Sans fonts', () => {
    expect(indexCss).toMatch(/Cormorant\+Garamond/)
    expect(indexCss).toMatch(/Montserrat/)
    expect(indexCss).toMatch(/--color-bg:\s*var\(--color-linen\)/)
    expect(indexCss).toMatch(/background-color:\s*var\(--color-bg\)/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: FAIL — `src/index.css` still defines `#D4AF37` and `#1a1a1a`.

- [ ] **Step 3: Update `src/index.css` with official L'Écrin Maison tokens & typography**

Replace `src/index.css`:

```css
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=EB+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Lato:wght@300;400;700&family=Montserrat:wght@400;500;600;700&display=swap');

:root {
  /* Typography — L'Écrin Maison editorial serif + tracked uppercase sans */
  --font-display: 'Cormorant Garamond', 'EB Garamond', 'Garamond', serif;
  --font-primary: 'EB Garamond', 'Cormorant Garamond', 'Garamond', 'Baskerville', serif;
  --font-secondary: 'Montserrat', 'Lato', 'Gill Sans', sans-serif;

  /* Official Brand Colour Palette (#415) */
  --color-forest-slate: #2a332e;
  --color-gold: #b2945b;
  --color-gold-hover: #977942;
  --color-gold-light: #cbb17e;
  --color-linen: #efe9dc;
  --color-charcoal: #1c1e1f;
  --color-stone: #d8d1c4;

  /* Semantic Surface & Text Tokens (Linen-first core canvas) */
  --color-bg: var(--color-linen);
  --color-surface: #f7f3ea;
  --color-surface-subtle: rgb(42 51 46 / 5%);
  --color-text: var(--color-charcoal);
  --color-text-heading: var(--color-forest-slate);
  --color-text-muted: #4a4f4c;
  --color-border: var(--color-stone);
  --color-accent-link: #5c4300;

  /* Responsive breakpoint scale (px) — documentation reference */
  --bp-phone-max: 479px;
  --bp-hamburger-max: 640px;
  --bp-tablet-max: 768px;
  --bp-sm-desktop-max: 1024px;

  /* Base rendering */
  font-family: var(--font-primary);
  line-height: 1.6;
  font-weight: 400;
  color-scheme: light dark;
  color: var(--color-text);
  background-color: var(--color-bg);
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  margin: 0;
  min-width: 320px;
  min-height: 100vh;
  background-color: var(--color-bg);
  color: var(--color-text);
}

/* Headers use editorial display serif */
h1,
h2,
h3,
h4,
h5,
h6 {
  font-family: var(--font-display);
  font-weight: 600;
  line-height: 1.25;
  color: var(--color-text-heading);
}

/* UI controls use tracked sans-serif */
button,
input,
select,
nav,
.ui-element {
  font-family: var(--font-secondary);
}

/* Brand button styling — Forest Slate anchor with Antique Brass Gold finish */
button {
  border-radius: 4px;
  border: 1.5px solid var(--color-forest-slate);
  padding: 0.6em 1.5em;
  font-size: 0.85em;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  background-color: transparent;
  color: var(--color-forest-slate);
  cursor: pointer;
  transition: background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease;
}

button:hover {
  background-color: var(--color-forest-slate);
  color: var(--color-linen);
  border-color: var(--color-forest-slate);
}

button:focus,
button:focus-visible {
  outline: 2px solid var(--color-gold-hover);
  outline-offset: 2px;
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: var(--color-charcoal);
    --color-surface: #252b27;
    --color-surface-subtle: rgb(239 233 220 / 6%);
    --color-text: var(--color-linen);
    --color-text-heading: var(--color-linen);
    --color-text-muted: var(--color-stone);
    --color-border: rgb(178 148 91 / 30%);
    --color-accent-link: var(--color-gold-light);
  }

  button {
    color: var(--color-gold-light);
    border-color: var(--color-gold);
  }

  button:hover {
    background-color: var(--color-gold);
    color: var(--color-charcoal);
    border-color: var(--color-gold);
  }

  button:focus,
  button:focus-visible {
    outline-color: var(--color-gold-light);
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/brand-theme.test.js`
Expected: PASS (7 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/index.css tests/brand-theme.test.js
git commit -m "feat(theme): establish L'Ecrin Maison colour palette, typography, and semantic tokens (#415)"
```

---

### Task 3: Brand Cutover, Forest Slate Header Banner, Footer & Meta Updates

**Files:**
- Modify: `src/utils/structuredData.ts:7-12`
- Modify: `scripts/prerender.mjs:10-16`
- Modify: `src/App.jsx:1-175`
- Modify: `src/App.css:1-387`
- Modify: `src/App.test.jsx:1-60`
- Modify: `src/pages/AboutPage.jsx:15-22`
- Modify: `src/pages/FooterContentPage.jsx:1-35`
- Modify: `src/pages/ArchitecturePage.jsx`
- Modify: `src/pages/ReleasenotesPage.jsx`

**Interfaces:**
- Consumes: `/images/logo-seal-dark.svg`, `/images/leaf-flourish.svg`, CSS variables from `src/index.css`.
- Produces: `SITE_NAME = "L'Écrin Maison"`, `SITE_URL = 'https://www.lecrinmaison.co.uk'`, Forest Slate framed header banner & footer in `src/App.jsx`/`src/App.css`.

- [ ] **Step 1: Update brand assertions in `src/App.test.jsx` (RED)**

In `src/App.test.jsx` (around line 37), update the brand header assertions to expect `L'Écrin Maison`, the new subtitle `Curated Antiques · Homeware · Objects of Curiosity`, and the brand seal image `/images/logo-seal-dark.svg`:

```jsx
    expect(screen.getByRole('heading', { level: 1, name: /L'Écrin Maison/i })).toBeDefined()
    expect(screen.getByText(/Curated Antiques · Homeware · Objects of Curiosity/i)).toBeDefined()
    expect(document.querySelector('img[src="/images/logo-seal-dark.svg"]')).not.toBeNull()
    expect(screen.getByText('Shopping Cart')).toBeDefined()
```

Run: `npx vitest run src/App.test.jsx`
Expected: FAIL — `App.jsx` still renders `Antiques Marketplace`.

- [ ] **Step 2: Cut over `SITE_NAME`, `SITE_URL`, header banner, footer, and page meta**

1. `src/utils/structuredData.ts`:
```ts
const SITE_NAME = "L'Écrin Maison"
const SITE_URL = 'https://www.lecrinmaison.co.uk'
```
2. `scripts/prerender.mjs`:
```js
const SITE_URL = 'https://www.lecrinmaison.co.uk'
```
3. `src/pages/AboutPage.jsx`: replace hardcoded `Antiques Marketplace` in `<meta name="description">` with `${SITE_NAME}`.
4. `src/pages/FooterContentPage.jsx`: update `FOOTER_CMS_ROUTES` `fallbackDescription` strings to reference `L'Écrin Maison`.
5. `src/pages/ArchitecturePage.jsx` and `src/pages/ReleasenotesPage.jsx`: replace hardcoded `Antiques Marketplace` in Helmet `<title>`/`<meta>` (without altering the `ARCHITECTURE.md` rendered `<h1>` content tested by `ArchitecturePage.test.jsx`).
6. `src/App.jsx`: update `<Helmet>` meta copy to L'Écrin Maison and render the Forest Slate brand banner inside `<header className="app-header">`:
```jsx
      <header className="app-header">
        <div className="app-header-banner">
          <Link to="/" className="app-header-link">
            <img
              src="/images/logo-seal-dark.svg"
              alt=""
              width="72"
              height="72"
              className="brand-seal"
              aria-hidden="true"
            />
            <span className="brand-title-group">
              <span className="brand-title-row">
                <img
                  src="/images/leaf-flourish.svg"
                  alt=""
                  width="24"
                  height="32"
                  className="brand-flourish brand-flourish-left"
                  aria-hidden="true"
                />
                <h1>L&apos;Écrin Maison</h1>
                <img
                  src="/images/leaf-flourish.svg"
                  alt=""
                  width="24"
                  height="32"
                  className="brand-flourish brand-flourish-right"
                  aria-hidden="true"
                />
              </span>
              <p>Curated Antiques · Homeware · Objects of Curiosity</p>
            </span>
          </Link>
          <div className="header-actions">
            <button
              type="button"
              className="nav-toggle"
              aria-expanded={navOpen}
              aria-controls="primary-nav"
              aria-label="Toggle navigation menu"
              onClick={() => setNavOpen((open) => !open)}
            >
              &#9776;
            </button>
            <button
              type="button"
              className="cart-btn"
              aria-expanded={cartDrawerOpen}
              aria-controls="cart-drawer"
              aria-label={`Cart, ${totalCartItems} item${totalCartItems === 1 ? '' : 's'}`}
              onClick={() => setCartDrawerOpen((open) => !open)}
            >
              <span aria-hidden="true">&#128722;</span>
              <span className="cart-badge" aria-hidden="true">{totalCartItems}</span>
            </button>
          </div>
          <nav id="primary-nav" className="app-nav" data-open={navOpen} aria-label="Site navigation">
            <Link to="/">Shop</Link>
            <Link to="/about">About</Link>
            <Link to="/architecture">Architecture</Link>
          </nav>
        </div>
      </header>
```
7. `src/App.css`: style `.app-header` as a **Forest Slate (`var(--color-forest-slate)`)** architectural banner with double Antique Brass Gold (`var(--color-gold)`) rules, centered circular `.brand-seal`, flipped `.brand-flourish-left`, `.app-header h1` in `var(--color-gold-light)` (`#cbb17e`, 7.1:1 on `#2a332e`), `.app-header p` in `var(--color-linen)`, high-contrast nav links inside the banner, matching Forest Slate `.app-footer` with gold top trim, and strict Stylelint ascending specificity (all `(0, 1, 1)` `... a` rules BEFORE `(0, 2, 1)` `... a:hover` / `... a:focus-visible` rules!).

- [ ] **Step 3: Run tests, lint, and typecheck to verify GREEN**

Run: `npx vitest run src/App.test.jsx src/utils/structuredData.test.ts src/pages/FooterContentPage.test.jsx src/pages/footerRoutesSsr.test.jsx src/pages/ArchitecturePage.test.jsx`
Expected: PASS (all green), plus `npm run lint` and `npm run typecheck` pass.

- [ ] **Step 4: Commit**

```bash
git add src/utils/structuredData.ts scripts/prerender.mjs src/App.jsx src/App.css src/App.test.jsx src/pages/AboutPage.jsx src/pages/FooterContentPage.jsx src/pages/ArchitecturePage.jsx src/pages/ReleasenotesPage.jsx
git commit -m "feat(brand): cut over to L'Ecrin Maison header banner, footer, and SEO metadata (#415)"
```

---

### Task 4: Harmonize All Component & Page Stylesheets to L'Écrin Maison Palette

**Files:**
- Modify: `src/components/CategoryFilter.css`
- Modify: `src/components/CategoryFilter.test.jsx`
- Modify: `src/components/SortControls.css`
- Modify: `src/components/ProductCard.css`
- Modify: `src/components/Cart.css`
- Modify: `src/components/ProductPage.css`
- Modify: `src/components/ProductModal.css`
- Modify: `src/components/Pagination.css`
- Modify: `src/components/OrderConfirmation.css`
- Modify: `src/pages/OrderHistory.css`
- Modify: `src/pages/AboutPage.css`
- Modify: `src/pages/FooterContentPage.css`
- Modify: `src/pages/ContactPage.css`
- Modify: `src/pages/ArchitecturePage.css`
- Modify: `src/pages/ReleasenotesPage.css`

**Interfaces:**
- Consumes: CSS custom properties from `src/index.css`.
- Produces: Cohesive Raw Natural Linen / Warm Stone / Forest Slate / Deep Charcoal / Antique Brass Gold styling across every component and route.

- [ ] **Step 1: Update `CategoryFilter.css`, `SortControls.css`, and `CategoryFilter.test.jsx`**

- In `src/components/CategoryFilter.css`:
  - Set `.category-filter` background to `var(--color-forest-slate)` with `border: 1px solid rgb(178 148 91 / 35%)`.
  - Keep `.category-filter-title`, `.category-btn`, `.category-btn:hover`, `.category-btn.active`, `.products-section h2:has(> .product-count)`, and `.product-count` using `var(--color-gold)` and `font-weight: 700` (Story #242 contract preserved!).
  - Replace `rgb(212 175 55 / ...)` with `rgb(178 148 91 / ...)`.
  - Keep `.category-btn.active` `color: #1c1e1f` (Deep Charcoal — update `CategoryFilter.test.jsx:200` regex to `/color:\s*(#1a1a1a|#1c1e1f)/i`).
  - Set `.category-count` background to `rgb(239 233 220 / 12%)` so counts stay crisp on Forest Slate.
- In `src/components/SortControls.css`:
  - Style `.sort-controls` as a matching Forest Slate (`var(--color-forest-slate)`) bar with padding (`1rem 1.25rem`), `border-radius: 8px`, and `border: 1px solid rgb(178 148 91 / 35%)`, keeping `.search-input`, `.search-input::placeholder`, `.sort-label`, and `.sort-select` in bold `var(--color-gold)` with `font-size: 16px`, `min-height: 44px`, and `@media (width <= 479px)` column stacking (all `#111` and `#242` contracts intact!).
  - Set `.sort-select option` to `background-color: var(--color-linen); color: var(--color-charcoal);`.

- [ ] **Step 2: Harmonize storefront cards, cart, modals, pagination, orders, and pages**

Update each CSS file to replace legacy `#1a1a1a`, `#faf8f3`, `#2c2416`, `#d4af37`, and dark-only `rgb(255 255 255 / ...)` borders/surfaces with L'Écrin Maison semantic tokens (`var(--color-surface)`, `var(--color-border)`, `var(--color-text)`, `var(--color-text-heading)`, `var(--color-text-muted)`, `var(--color-forest-slate)`, `var(--color-gold)`, `var(--color-charcoal)`, `var(--color-linen)`):
- `src/components/ProductCard.css`: `--color-surface` card with `1px solid var(--color-border)`, warm hover shadow, `--color-text-heading` product name, `--color-charcoal` (or `--color-text`) price with subtle brass accent, `--color-accent-link` `.view-more`.
- `src/components/Cart.css`: `--color-surface` panel with `1px solid var(--color-border)`, Forest Slate header accents, readable item dividers (`var(--color-border)`), accessible buttons & close button.
- `src/components/ProductPage.css`, `src/components/ProductModal.css`, `src/components/Pagination.css`: semantic surfaces, Warm Stone borders, Forest Slate / Antique Brass Gold active states.
- `src/components/OrderConfirmation.css`, `src/pages/OrderHistory.css`: replace all `#d4af37` / `#faf8f3` / `#2c2416` with `var(--color-gold)`, `var(--color-surface)`, `var(--color-text)`, `var(--color-border)`.
- `src/pages/AboutPage.css`, `src/pages/FooterContentPage.css`, `src/pages/ContactPage.css`, `src/pages/ArchitecturePage.css`, `src/pages/ReleasenotesPage.css`: align skeletons, inputs, cards, and dark/light overrides with `--color-surface`, `--color-border`, `--color-text`, `--color-gold`, and `--color-accent-link`.
- Keep all CSS strictly Stylelint-compliant (modern `@media (width <= ...)`, space-separated `rgb(... / ...)`, lowercase hex, ascending selector specificity).

- [ ] **Step 3: Run tests, lint, and build to verify GREEN**

Run: `npx vitest run src/components/CategoryFilter.test.jsx src/components/SortControls.test.jsx src/components/Cart.test.jsx src/components/ProductCard.test.jsx src/components/ProductModal.test.jsx src/components/ProductPage.test.jsx src/components/Pagination.test.jsx` and `npm run build`
Expected: PASS (all green).

- [ ] **Step 4: Commit**

```bash
git add src/components/*.css src/components/CategoryFilter.test.jsx src/pages/*.css
git commit -m "style(theme): harmonize storefront components and pages to L'Ecrin Maison palette (#415)"
```

---

### Task 5: Update E2E Brand Assertions & Full CI Gate Verification

**Files:**
- Modify: `e2e/home.spec.ts:10-16`
- Modify: `e2e/about.spec.ts:24-34, 92-98`

**Interfaces:**
- Consumes: Running Vite app via Playwright `webServer` config (`playwright.config.cjs`).
- Produces: Green Playwright E2E + full Vitest + ESLint + TypeScript + Vite build + prerender verification.

- [ ] **Step 1: Update E2E brand assertions**

In `e2e/home.spec.ts`:
- Change `expect(page.locator('header h1')).toContainText('Antiques Marketplace')` to `expect(page.locator('header h1')).toContainText("L'Écrin Maison")`.
- Add assertion confirming the brand seal logo (`img.brand-seal`) is visible in `header`.

In `e2e/about.spec.ts`:
- Change both occurrences of `expect(page.locator('header h1')).toContainText('Antiques Marketplace')` / `expect(h1s).toContainText('Antiques Marketplace')` to `"L'Écrin Maison"`.

- [ ] **Step 2: Run full project verification gates**

Run:
- `npm run lint`
- `npm run typecheck`
- `npx vitest run`
- `npm run build`
- `npm run build:prerender`
- `npx playwright test e2e/home.spec.ts e2e/about.spec.ts e2e/footer-pages.spec.ts e2e/no-scrollbar.spec.js --project=chromium-desktop`

Expected: All commands exit 0 with zero errors or horizontal overflow regressions.

- [ ] **Step 3: Commit**

```bash
git add e2e/home.spec.ts e2e/about.spec.ts
git commit -m "test(e2e): update brand assertions for L'Ecrin Maison theme (#415)"
```
