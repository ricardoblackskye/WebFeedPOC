# Common Footer Menu Items & CMS Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a four-link footer navigation menu (`Terms and Conditions | Privacy | Returns Policy | Contact Us`) above the footer copyright text, backed by the Wix `FooterPages` CMS collection for the three policy pages and a validated, extensible `ContactPage` form.

**Architecture:** One cached `fetchFooterPages()` query in `src/services/wixContentService.js` feeds a single reusable `FooterContentPage` component mounted on `/terms-and-conditions`, `/privacy`, and `/returns-policy`. A dedicated `ContactPage` mounted on `/contact` renders optional Wix CMS intro content plus an accessible form whose submission is isolated behind `submitContactForm` in `src/services/contactService.js` so a future Wix Backend POST can replace only the service function.

**Tech Stack:** React 18, React Router v7, TanStack React Query v5, `react-helmet-async`, `@wix/sdk`, `@wix/data`, PropTypes, Vitest + React Testing Library, Playwright, Vite 6.

## Global Constraints

- **No New Dependencies:** Use only packages already in `package.json`.
- **Wix Collection Contract:** Collection ID is `FooterPages`; fields are `_id`, `_publishStatus`, `title`, `description`, `content`, `image`, `imageAltText`.
- **SSR Safety:** All components and helpers must execute safely under Node `renderToString` (`src/entry-server.jsx`) with zero unguarded `window`/`document` access.
- **Single `<h1>` Invariant:** Page titles must use `<h2>` so the header `<h1>` remains the only `<h1>` on every page.
- **Lint & Quality Gates:** `npm run lint`, `npm run typecheck`, `npx vitest run`, and `npm run build` must pass. CSS must follow Stylelint rules (range media queries like `@media (width <= 768px)`, space-separated `rgb(... / ...)` alpha). Non-Wix `.js` files (such as `src/services/contactService.js`) must follow StandardJS (2 spaces, single quotes, no semicolons, space before function parens, no trailing blank line). Avoid duplicated blocks (`jscpd` threshold is 5%).

---

## File Structure

- Modify: `src/utils/helpers.ts` — add shared `resolveWixImageUrl(raw)` helper.
- Modify: `src/utils/helpers.test.ts` — unit tests for `resolveWixImageUrl`.
- Modify: `src/pages/AboutPage.jsx` — import `resolveWixImageUrl` from `../utils/helpers` instead of duplicating it.
- Modify: `src/services/wixContentService.js` — add `fetchFooterPages()`.
- Modify: `src/services/wixContentService.test.js` — unit tests for `fetchFooterPages()`.
- Modify: `src/App.jsx`, `src/App.css`, `src/App.test.jsx` — add accessible footer navigation above copyright notice.
- Create: `src/pages/FooterContentPage.jsx`, `src/pages/FooterContentPage.css`, `src/pages/FooterContentPage.test.jsx` — reusable CMS page for Terms and Conditions, Privacy, and Returns Policy.
- Create: `src/services/contactService.js`, `src/services/contactService.test.js` — isolated form submission boundary.
- Create: `src/pages/ContactPage.jsx`, `src/pages/ContactPage.css`, `src/pages/ContactPage.test.jsx` — accessible Contact Us form page.
- Modify: `src/main.jsx`, `src/entry-server.jsx` — register `/terms-and-conditions`, `/privacy`, `/returns-policy`, and `/contact` routes.
- Create: `src/pages/footerRoutesSsr.test.jsx` — SSR rendering tests for all 4 new routes.
- Create: `e2e/footer-pages.spec.ts` — Playwright E2E coverage for footer links, navigation, accessibility, and Contact Us form.

---

### Task 1: Shared `resolveWixImageUrl` Utility & `fetchFooterPages` Service

**Files:**
- Modify: `src/utils/helpers.ts:60-75`
- Modify: `src/utils/helpers.test.ts:1-92`
- Modify: `src/pages/AboutPage.jsx:1-80`
- Modify: `src/services/wixContentService.js:40-54`
- Modify: `src/services/wixContentService.test.js:1-110`

**Interfaces:**
- Consumes: `fetchCollection(collectionId: string): Promise<Object[]>` from `src/services/wixContentService.js`.
- Produces:
  - `resolveWixImageUrl (raw: unknown): string | null` exported from `src/utils/helpers.ts`.
  - `fetchFooterPages (): Promise<Object[]>` exported from `src/services/wixContentService.js`.

- [ ] **Step 1: Write failing tests for `resolveWixImageUrl` and `fetchFooterPages`**

In `src/utils/helpers.test.ts`, update the import on line 2 and append a `describe('resolveWixImageUrl', ...)` block:

```ts
import { formatPrice, isValidEmail, generateId, stripHtml, truncateWords, resolveWixImageUrl } from './helpers'
```

```ts
describe('resolveWixImageUrl', () => {
  const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

  it('converts a wix:image URI to a static.wixstatic.com URL', () => {
    expect(
      resolveWixImageUrl('wix:image://v1/abc123~mv2.jpg/photo.jpg#originWidth=800&originHeight=600')
    ).toBe(`${WIX_MEDIA_BASE}/abc123~mv2.jpg`)
  })

  it('returns http and https URLs unchanged', () => {
    expect(resolveWixImageUrl('https://www.antiquesmarketplace.co.uk/img.png')).toBe(
      'https://www.antiquesmarketplace.co.uk/img.png'
    )
  })

  it('extracts url or src from object shapes', () => {
    expect(resolveWixImageUrl({ url: 'https://www.antiquesmarketplace.co.uk/a.jpg' })).toBe(
      'https://www.antiquesmarketplace.co.uk/a.jpg'
    )
    expect(resolveWixImageUrl({ src: 'https://www.antiquesmarketplace.co.uk/b.jpg' })).toBe(
      'https://www.antiquesmarketplace.co.uk/b.jpg'
    )
  })

  it('returns null for empty, invalid, or unrecognized inputs', () => {
    expect(resolveWixImageUrl(null)).toBeNull()
    expect(resolveWixImageUrl(undefined)).toBeNull()
    expect(resolveWixImageUrl('')).toBeNull()
    expect(resolveWixImageUrl('not-a-valid-uri')).toBeNull()
    expect(resolveWixImageUrl(42)).toBeNull()
  })
})
```

In `src/services/wixContentService.test.js`, update line 2 to import `fetchFooterPages` and append a `describe('fetchFooterPages', ...)` block:

```js
import { fetchCollection, fetchAboutUs, fetchFooterPages } from '../services/wixContentService'
```

```js
  describe('fetchFooterPages', () => {
    it('queries the FooterPages collection', async () => {
      const footerMock = [
        { _id: 'fp-1', _publishStatus: 'PUBLISHED', title: 'Privacy', content: '<p>Privacy</p>' },
      ]
      const fakeClient = makeFakeClient(footerMock)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchFooterPages()

      expect(fakeClient.items.query).toHaveBeenCalledWith('FooterPages')
      expect(result).toEqual(footerMock)
    })
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/utils/helpers.test.ts src/services/wixContentService.test.js`
Expected: FAIL — `resolveWixImageUrl` and `fetchFooterPages` are not exported yet.

- [ ] **Step 3: Implement `resolveWixImageUrl`, `fetchFooterPages`, and reuse in `AboutPage.jsx`**

Append to `src/utils/helpers.ts`:

```ts
/**
 * Converts a Wix media URI (wix:image://v1/<id>/...) or object to an HTTPS image URL.
 */
export function resolveWixImageUrl (raw: unknown): string | null {
  if (!raw) return null
  if (typeof raw === 'object') {
    const media = raw as { url?: unknown, src?: unknown }
    if (typeof media.url === 'string') return resolveWixImageUrl(media.url)
    if (typeof media.src === 'string') return resolveWixImageUrl(media.src)
    return null
  }
  if (typeof raw !== 'string') return null
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
  const match = /wix:image:\/\/v1\/([^/]+)/.exec(raw)
  return match ? `https://static.wixstatic.com/media/${match[1]}` : null
}
```

In `src/pages/AboutPage.jsx`, import `resolveWixImageUrl` from `../utils/helpers` and remove the local `function resolveWixImageUrl(raw)` definition (lines 65–72):

```jsx
import { resolveWixImageUrl } from '../utils/helpers'
```

Append to `src/services/wixContentService.js`:

```js
/**
 * Fetches the "FooterPages" CMS collection from the content site.
 * Returns an array of footer content page items (Terms and Conditions, Privacy, Returns Policy, etc.).
 */
export async function fetchFooterPages() {
  return fetchCollection('FooterPages')
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/utils/helpers.test.ts src/services/wixContentService.test.js`
Expected: PASS (all tests green).

- [ ] **Step 5: Commit**

```bash
git add src/utils/helpers.ts src/utils/helpers.test.ts src/pages/AboutPage.jsx src/services/wixContentService.js src/services/wixContentService.test.js
git commit -m "feat(cms): add fetchFooterPages service and shared resolveWixImageUrl helper"
```

---

### Task 2: Footer Navigation Links & Responsive Styling

**Files:**
- Modify: `src/App.jsx:145-156`
- Modify: `src/App.css:280-305`
- Modify: `src/App.test.jsx:325-339`

**Interfaces:**
- Consumes: React Router `<Link>` in `src/App.jsx`.
- Produces: `<nav className="footer-nav" aria-label="Footer navigation">` inside `<footer className="app-footer">` above the copyright `<p>`, linking to `/terms-and-conditions`, `/privacy`, `/returns-policy`, and `/contact`.

- [ ] **Step 1: Write failing tests for footer navigation in `src/App.test.jsx`**

Append to `src/App.test.jsx`:

```jsx
describe('Footer navigation', () => {
  it('renders the four footer menu links inside footer above the copyright text', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    const footer = document.querySelector('footer.app-footer')
    expect(footer).not.toBeNull()

    const footerNav = screen.getByRole('navigation', { name: 'Footer navigation' })
    expect(footer.contains(footerNav)).toBe(true)

    const expectedLinks = [
      ['Terms and Conditions', '/terms-and-conditions'],
      ['Privacy', '/privacy'],
      ['Returns Policy', '/returns-policy'],
      ['Contact Us', '/contact'],
    ]

    expectedLinks.forEach(([label, href]) => {
      const link = screen.getByRole('link', { name: label })
      expect(footerNav.contains(link)).toBe(true)
      expect(link.getAttribute('href')).toBe(href)
    })

    const copyright = footer.querySelector('p')
    expect(copyright).not.toBeNull()
    expect(
      footerNav.compareDocumentPosition(copyright) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/App.test.jsx`
Expected: FAIL — unable to find navigation with name `"Footer navigation"`.

- [ ] **Step 3: Implement footer navigation in `src/App.jsx` and styles in `src/App.css`**

In `src/App.jsx`, define the link list near the top of the file (or inside `App`) and render `<nav className="footer-nav" aria-label="Footer navigation">` above `<p>&copy; ...</p>`:

```jsx
const FOOTER_LINKS = [
  { to: '/terms-and-conditions', label: 'Terms and Conditions' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/returns-policy', label: 'Returns Policy' },
  { to: '/contact', label: 'Contact Us' },
]
```

```jsx
      <footer className="app-footer">
        <nav className="footer-nav" aria-label="Footer navigation">
          {FOOTER_LINKS.map((link, index) => (
            <span key={link.to} className="footer-nav-item">
              {index > 0 && (
                <span className="footer-nav-sep" aria-hidden="true">|</span>
              )}
              <Link to={link.to}>{link.label}</Link>
            </span>
          ))}
        </nav>
        <p>&copy; {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
      </footer>
```

In `src/App.css`, right after `.app-footer`, add:

```css
.footer-nav {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 0.4rem 0.6rem;
  margin-bottom: 1rem;
}

.footer-nav-item {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
}

.footer-nav-sep {
  color: rgb(255 255 255 / 35%);
  user-select: none;
}

.footer-nav a {
  font-family: var(--font-secondary);
  font-size: 0.9rem;
  color: rgb(255 255 255 / 80%);
  text-decoration: none;
  transition: color 0.2s ease;
}

.footer-nav a:hover,
.footer-nav a:focus-visible {
  color: var(--color-gold-light);
  text-decoration: underline;
  outline: none;
}

@media (prefers-color-scheme: light) {
  .app-footer {
    border-top-color: rgb(44 36 22 / 15%);
    color: rgb(44 36 22 / 70%);
  }

  .footer-nav-sep {
    color: rgb(44 36 22 / 35%);
  }

  .footer-nav a {
    color: #2c2416;
  }

  .footer-nav a:hover,
  .footer-nav a:focus-visible {
    color: var(--color-gold-hover);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/App.test.jsx`
Expected: PASS (all App tests green).

- [ ] **Step 5: Commit**

```bash
git add src/App.jsx src/App.css src/App.test.jsx
git commit -m "feat(footer): add common footer navigation links above copyright (#2)"
```

---

### Task 3: Reusable `FooterContentPage` Component & Styles

**Files:**
- Create: `src/pages/FooterContentPage.jsx`
- Create: `src/pages/FooterContentPage.css`
- Create: `src/pages/FooterContentPage.test.jsx`

**Interfaces:**
- Consumes: `useWixContent` from `src/hooks/useWixContent.js`, `fetchFooterPages` from `src/services/wixContentService.js`, `resolveWixImageUrl` from `src/utils/helpers.ts`, `SITE_NAME` from `src/utils/structuredData.ts`.
- Produces:
  - `findPublishedFooterPage(items, pageTitle)` named export (pure selector helper also reusable by `ContactPage`).
  - `default` export `<FooterContentPage pageTitle={string} canonicalPath={string} fallbackDescription?={string} />`.

- [ ] **Step 1: Write failing tests in `src/pages/FooterContentPage.test.jsx`**

```jsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import FooterContentPage, { findPublishedFooterPage } from './FooterContentPage'
import * as contentHook from '../hooks/useWixContent'

function renderPage(props = {}) {
  return render(
    <HelmetProvider>
      <FooterContentPage
        pageTitle="Privacy"
        canonicalPath="/privacy"
        fallbackDescription="Read our privacy policy."
        {...props}
      />
    </HelmetProvider>
  )
}

describe('findPublishedFooterPage', () => {
  it('matches published items case-insensitively and skips drafts', () => {
    const items = [
      { _id: '1', _publishStatus: 'DRAFT', title: 'Privacy', content: '<p>Draft</p>' },
      { _id: '2', _publishStatus: 'PUBLISHED', title: '  privacy  ', content: '<p>Live</p>' },
    ]
    const match = findPublishedFooterPage(items, 'Privacy')
    expect(match?._id).toBe('2')
  })

  it('allows items without _publishStatus field', () => {
    const items = [{ _id: '3', title: 'Returns Policy', content: '<p>Returns</p>' }]
    expect(findPublishedFooterPage(items, 'Returns Policy')?._id).toBe('3')
  })
})

describe('FooterContentPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders a loading skeleton while fetching', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [],
      loading: true,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(screen.getByLabelText('Loading content')).toBeDefined()
    expect(screen.getByRole('heading', { level: 2, name: 'Privacy' })).toBeDefined()
  })

  it('renders an alert when fetching fails', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [],
      loading: false,
      refreshing: false,
      error: 'CMS offline',
    })

    renderPage()

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Unable to load content')
  })

  it('renders empty state when no matching published item exists', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [{ _id: '1', _publishStatus: 'PUBLISHED', title: 'Returns Policy', content: 'Returns' }],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(screen.getByText('No content available yet.')).toBeDefined()
  })

  it('renders matched CMS title, resolved Wix image with alt text, description, and rich HTML content', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [
        {
          _id: 'fp-2',
          _publishStatus: 'PUBLISHED',
          title: 'Privacy',
          description: 'How we protect your personal information.',
          content: '<p>This is the <strong>privacy</strong> page.</p>',
          image: 'wix:image://v1/priv123~mv2.jpg/priv.jpg',
          imageAltText: 'Privacy illustration',
        },
      ],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(screen.getByRole('heading', { level: 2, name: 'Privacy' })).toBeDefined()
    expect(screen.getByText('How we protect your personal information.')).toBeDefined()
    expect(screen.getByText('privacy')).toBeDefined()

    const img = screen.getByRole('img', { name: 'Privacy illustration' })
    const expectedSrc = ['https:', '', 'static.wixstatic.com', 'media', 'priv123~mv2.jpg'].join('/')
    expect(img.getAttribute('src')).toBe(expectedSrc)
  })

  it('does not repeat description paragraph when description equals title', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [
        {
          _id: 'fp-2',
          _publishStatus: 'PUBLISHED',
          title: 'Privacy',
          description: 'Privacy',
          content: '<p>Body text</p>',
        },
      ],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(document.querySelector('.footer-page-description')).toBeNull()
    expect(screen.getByText('Body text')).toBeDefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/pages/FooterContentPage.test.jsx`
Expected: FAIL — `FooterContentPage` module does not exist.

- [ ] **Step 3: Implement `src/pages/FooterContentPage.jsx` and `src/pages/FooterContentPage.css`**

Create `src/pages/FooterContentPage.jsx`:

```jsx
import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import { useWixContent } from '../hooks/useWixContent'
import { fetchFooterPages } from '../services/wixContentService'
import { resolveWixImageUrl } from '../utils/helpers'
import { SITE_NAME } from '../utils/structuredData'
import './FooterContentPage.css'

const fetchFooterPagesStable = fetchFooterPages

export function findPublishedFooterPage(items, pageTitle) {
  if (!Array.isArray(items) || !pageTitle) return null
  const target = pageTitle.trim().toLowerCase()
  return (
    items.find((item) => {
      if (!item || typeof item.title !== 'string') return false
      const status = typeof item._publishStatus === 'string' ? item._publishStatus.toUpperCase() : null
      if (status && status !== 'PUBLISHED') return false
      return item.title.trim().toLowerCase() === target
    }) ?? null
  )
}

function extractRichContent(rawContent) {
  if (typeof rawContent === 'string') return rawContent
  if (rawContent && typeof rawContent === 'object') {
    return rawContent.html || rawContent.plainText || null
  }
  return null
}

function FooterContentPage({ pageTitle, canonicalPath, fallbackDescription = '' }) {
  const { data: items, loading, error, refreshing } = useWixContent(fetchFooterPagesStable)
  const item = findPublishedFooterPage(items, pageTitle)

  const displayTitle = item?.title?.trim() || pageTitle
  const description = typeof item?.description === 'string' ? item.description.trim() : ''
  const metaDescription = description || fallbackDescription || `${displayTitle} for ${SITE_NAME}.`
  const showDescription = Boolean(description) && description.toLowerCase() !== displayTitle.toLowerCase()
  const bodyHtml = extractRichContent(item?.content)
  const imageUrl = resolveWixImageUrl(item?.image)
  const imageAlt = (typeof item?.imageAltText === 'string' && item.imageAltText.trim()) || displayTitle

  return (
    <div className="footer-content-page">
      <Helmet>
        <title>{displayTitle} | {SITE_NAME}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalPath} />
      </Helmet>

      <h2 className="footer-page-heading">
        {displayTitle}
        {refreshing && <span className="footer-page-refreshing" aria-live="polite">Updating…</span>}
      </h2>

      {loading && (
        <div className="footer-page-loading" aria-label="Loading content">
          <div className="footer-skeleton footer-skeleton-title" />
          <div className="footer-skeleton footer-skeleton-text" />
          <div className="footer-skeleton footer-skeleton-text" />
          <div className="footer-skeleton footer-skeleton-text short" />
        </div>
      )}

      {!loading && error && (
        <div className="footer-page-error" role="alert">
          <h3>Unable to load content</h3>
          <p>We couldn&apos;t load this page right now. Please try again later.</p>
          {import.meta.env.DEV && (
            <details className="footer-page-debug">
              <summary>Debug: error details</summary>
              <pre>{error}</pre>
            </details>
          )}
        </div>
      )}

      {!loading && !error && !item && (
        <p className="footer-page-empty">No content available yet.</p>
      )}

      {!loading && !error && item && (
        <article className="footer-page-article">
          {imageUrl && (
            <img
              src={imageUrl}
              alt={imageAlt}
              className="footer-page-image"
            />
          )}

          {showDescription && (
            <p className="footer-page-description">{description}</p>
          )}

          {bodyHtml && (
            <div
              className="footer-page-body"
              dangerouslySetInnerHTML={{ __html: bodyHtml }}
            />
          )}
        </article>
      )}
    </div>
  )
}

FooterContentPage.propTypes = {
  pageTitle: PropTypes.string.isRequired,
  canonicalPath: PropTypes.string.isRequired,
  fallbackDescription: PropTypes.string,
}

export default FooterContentPage
```

Create `src/pages/FooterContentPage.css`:

```css
.footer-content-page {
  max-width: 860px;
  margin: 0 auto;
  padding: 2rem 0;
}

.footer-page-heading {
  font-size: 2.4rem;
  font-family: var(--font-primary);
  font-weight: 500;
  margin-bottom: 1.75rem;
  letter-spacing: 0.3px;
}

.footer-page-refreshing {
  font-size: 0.75rem;
  font-style: italic;
  opacity: 0.55;
  margin-left: 0.75rem;
  vertical-align: middle;
}

.footer-page-loading {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.5rem 0;
}

.footer-skeleton {
  background: linear-gradient(90deg, rgb(255 255 255 / 8%) 25%, rgb(255 255 255 / 16%) 50%, rgb(255 255 255 / 8%) 75%);
  background-size: 200% 100%;
  animation: footer-skeleton-shimmer 1.4s ease-in-out infinite;
  border-radius: 4px;
}

.footer-skeleton-title {
  height: 2.2rem;
  width: 45%;
}

.footer-skeleton-text {
  height: 1rem;
  width: 100%;
}

.footer-skeleton-text.short {
  width: 65%;
}

@keyframes footer-skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }

  100% {
    background-position: -200% 0;
  }
}

.footer-page-error {
  padding: 1.5rem;
  background: rgb(220 38 38 / 12%);
  border: 1px solid rgb(248 113 113 / 40%);
  border-radius: 8px;
  color: #fecaca;
}

.footer-page-error h3 {
  margin-bottom: 0.5rem;
}

.footer-page-debug {
  margin-top: 1rem;
  font-size: 0.85rem;
}

.footer-page-empty {
  text-align: center;
  padding: 3rem 1.5rem;
  opacity: 0.75;
  font-style: italic;
}

.footer-page-article {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.footer-page-image {
  width: 100%;
  max-height: 360px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid rgb(212 175 55 / 25%);
}

.footer-page-description {
  font-size: 1.15rem;
  font-style: italic;
  opacity: 0.88;
}

.footer-page-body {
  font-size: 1.05rem;
  line-height: 1.8;
}

.footer-page-body p:not(:last-child) {
  margin-bottom: 1rem;
}

@media (prefers-color-scheme: light) {
  .footer-skeleton {
    background: linear-gradient(90deg, #f0ece4 25%, #e8e0d4 50%, #f0ece4 75%);
    background-size: 200% 100%;
  }

  .footer-page-error {
    background: #fff8f8;
    border-color: #f5c6c6;
    color: #991b1b;
  }
}

@media (width <= 768px) {
  .footer-content-page {
    padding: 1rem 0;
  }

  .footer-page-heading {
    font-size: 1.9rem;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/pages/FooterContentPage.test.jsx`
Expected: PASS (all 7 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/pages/FooterContentPage.jsx src/pages/FooterContentPage.css src/pages/FooterContentPage.test.jsx
git commit -m "feat(pages): add reusable FooterContentPage backed by Wix FooterPages CMS (#2)"
```

---

### Task 4: Isolated `contactService` & `ContactPage` Form

**Files:**
- Create: `src/services/contactService.js`
- Create: `src/services/contactService.test.js`
- Create: `src/pages/ContactPage.jsx`
- Create: `src/pages/ContactPage.css`
- Create: `src/pages/ContactPage.test.jsx`

**Interfaces:**
- Consumes: `isValidEmail`, `resolveWixImageUrl` from `src/utils/helpers.ts`, `useWixContent` from `src/hooks/useWixContent.js`, `fetchFooterPages`, `fetchAboutUs` from `src/services/wixContentService.js`, `findPublishedFooterPage` from `src/pages/FooterContentPage.jsx`, `SITE_NAME` from `src/utils/structuredData.ts`.
- Produces:
  - `validateContactForm (values)` and `submitContactForm (payload)` from `src/services/contactService.js` (StandardJS formatted).
  - `default` export `<ContactPage onSubmit?={Function} />` from `src/pages/ContactPage.jsx`.

- [ ] **Step 1: Write failing tests in `src/services/contactService.test.js` and `src/pages/ContactPage.test.jsx`**

Create `src/services/contactService.test.js` (StandardJS style — no semicolons, space before function parens, single quotes, no trailing blank line):

```js
import { describe, it, expect } from 'vitest'
import { validateContactForm, submitContactForm } from './contactService'

describe('validateContactForm', () => {
  it('returns errors for empty required fields', () => {
    const errors = validateContactForm({ name: '', email: '', subject: '', message: '' })
    expect(errors.name).toBeDefined()
    expect(errors.email).toBeDefined()
    expect(errors.subject).toBeDefined()
    expect(errors.message).toBeDefined()
  })

  it('rejects invalid email and short messages', () => {
    const errors = validateContactForm({
      name: 'Alice',
      email: 'not-an-email',
      subject: 'Question',
      message: 'Hi'
    })
    expect(errors.name).toBeUndefined()
    expect(errors.subject).toBeUndefined()
    expect(errors.email).toMatch(/valid email/i)
    expect(errors.message).toMatch(/10 characters/i)
  })

  it('returns an empty object for valid input', () => {
    const errors = validateContactForm({
      name: 'Alice',
      email: 'alice@antiques.co.uk',
      subject: 'Clock enquiry',
      message: 'Is the Georgian bracket clock still available for viewing?'
    })
    expect(errors).toEqual({})
  })
})

describe('submitContactForm', () => {
  it('resolves with confirmation metadata for valid payloads', async () => {
    const result = await submitContactForm({
      name: 'Alice',
      email: 'alice@antiques.co.uk',
      subject: 'Clock enquiry',
      message: 'Is the Georgian bracket clock still available for viewing?'
    })
    expect(result.ok).toBe(true)
    expect(typeof result.submittedAt).toBe('string')
  })

  it('rejects invalid payloads', async () => {
    await expect(
      submitContactForm({ name: '', email: 'bad', subject: '', message: '' })
    ).rejects.toThrow(/invalid contact form/i)
  })
})
```

Create `src/pages/ContactPage.test.jsx`:

```jsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import ContactPage from './ContactPage'
import * as contentHook from '../hooks/useWixContent'

function renderContact(props = {}) {
  return render(
    <HelmetProvider>
      <ContactPage {...props} />
    </HelmetProvider>
  )
}

describe('ContactPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [],
      loading: false,
      refreshing: false,
      error: null,
    })
  })

  it('renders the Contact Us heading and accessible form fields', () => {
    renderContact()

    expect(screen.getByRole('heading', { level: 2, name: 'Contact Us' })).toBeDefined()
    expect(screen.getByLabelText(/name/i)).toBeDefined()
    expect(screen.getByLabelText(/email/i)).toBeDefined()
    expect(screen.getByLabelText(/subject/i)).toBeDefined()
    expect(screen.getByLabelText(/message/i)).toBeDefined()
    expect(screen.getByRole('button', { name: /send message/i })).toBeDefined()
  })

  it('shows inline validation errors on empty submit and focuses first invalid field', () => {
    renderContact()

    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    const nameInput = screen.getByLabelText(/name/i)
    expect(nameInput.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(nameInput)
    expect(screen.getByText(/please enter your name/i)).toBeDefined()
    expect(screen.getByText(/please enter a valid email/i)).toBeDefined()
  })

  it('submits valid form data, displays confirmation status, and allows reset', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ ok: true, submittedAt: '2026-12-22T20:00:00Z' })
    renderContact({ onSubmit })

    fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Jane Doe' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'jane@antiques.co.uk' } })
    fireEvent.change(screen.getByLabelText(/subject/i), { target: { value: 'Delivery query' } })
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: 'Could you confirm UK delivery options for antique furniture?' },
    })

    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Jane Doe',
        email: 'jane@antiques.co.uk',
        subject: 'Delivery query',
        message: 'Could you confirm UK delivery options for antique furniture?',
      })
      expect(screen.getByRole('status').textContent).toContain('Thank you, Jane Doe')
    })

    fireEvent.click(screen.getByRole('button', { name: /send another message/i }))
    expect(screen.getByLabelText(/name/i).value).toBe('')
  })

  it('displays an alert when submission throws an error', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Service unavailable'))
    renderContact({ onSubmit })

    fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Jane Doe' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'jane@antiques.co.uk' } })
    fireEvent.change(screen.getByLabelText(/subject/i), { target: { value: 'Delivery query' } })
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: 'Could you confirm UK delivery options for antique furniture?' },
    })

    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Service unavailable')
    })
  })

  it('renders mailto fallback when AboutUs CMS contains contactEmail', () => {
    vi.spyOn(contentHook, 'useWixContent').mockImplementation((fn) => {
      if (fn.name === 'fetchAboutUs') {
        return {
          data: [{ _id: 'about-1', contactEmail: 'hello@antiques.co.uk' }],
          loading: false,
          refreshing: false,
          error: null,
        }
      }
      return { data: [], loading: false, refreshing: false, error: null }
    })

    renderContact()

    const emailLink = screen.getByRole('link', { name: 'hello@antiques.co.uk' })
    expect(emailLink.getAttribute('href')).toBe('mailto:hello@antiques.co.uk')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/services/contactService.test.js src/pages/ContactPage.test.jsx`
Expected: FAIL — `contactService` and `ContactPage` do not exist yet.

- [ ] **Step 3: Implement `src/services/contactService.js`, `src/pages/ContactPage.jsx`, and `src/pages/ContactPage.css`**

Create `src/services/contactService.js` (StandardJS formatted):

```js
import { isValidEmail } from '../utils/helpers'

const MIN_MESSAGE_LENGTH = 10

export function validateContactForm (values) {
  const errors = {}
  const name = typeof values?.name === 'string' ? values.name.trim() : ''
  const email = typeof values?.email === 'string' ? values.email.trim() : ''
  const subject = typeof values?.subject === 'string' ? values.subject.trim() : ''
  const message = typeof values?.message === 'string' ? values.message.trim() : ''

  if (!name) {
    errors.name = 'Please enter your name.'
  }

  if (!email || !isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.'
  }

  if (!subject) {
    errors.subject = 'Please enter a subject.'
  }

  if (message.length < MIN_MESSAGE_LENGTH) {
    errors.message = `Please enter a message of at least ${MIN_MESSAGE_LENGTH} characters.`
  }

  return errors
}

/**
 * Isolated Contact Us submission boundary.
 * Currently validates and acknowledges client-side; replace the body with a
 * Wix Backend POST (e.g. /api/wix-contact or Wix Forms) without changing UI code.
 */
export async function submitContactForm (payload) {
  const errors = validateContactForm(payload)
  if (Object.keys(errors).length > 0) {
    throw new Error('Invalid contact form submission')
  }

  return {
    ok: true,
    submittedAt: new Date().toISOString()
  }
}
```

Create `src/pages/ContactPage.jsx`:

```jsx
import { useState, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import { useWixContent } from '../hooks/useWixContent'
import { fetchFooterPages, fetchAboutUs } from '../services/wixContentService'
import { validateContactForm, submitContactForm } from '../services/contactService'
import { resolveWixImageUrl } from '../utils/helpers'
import { SITE_NAME } from '../utils/structuredData'
import { findPublishedFooterPage } from './FooterContentPage'
import './ContactPage.css'

const INITIAL_FORM = {
  name: '',
  email: '',
  subject: '',
  message: '',
}

function ContactPage({ onSubmit = submitContactForm }) {
  const { data: footerItems } = useWixContent(fetchFooterPages)
  const { data: aboutItems } = useWixContent(fetchAboutUs)

  const cmsItem = findPublishedFooterPage(footerItems, 'Contact Us')
  const contactEmail = aboutItems.find((entry) => typeof entry?.contactEmail === 'string')?.contactEmail ?? null
  const cmsImageUrl = resolveWixImageUrl(cmsItem?.image)
  const cmsBody = typeof cmsItem?.content === 'string'
    ? cmsItem.content
    : cmsItem?.content?.html || cmsItem?.content?.plainText || null

  const [values, setValues] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [submittedName, setSubmittedName] = useState(null)

  const fieldRefs = {
    name: useRef(null),
    email: useRef(null),
    subject: useRef(null),
    message: useRef(null),
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitError(null)

    const validationErrors = validateContactForm(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      const firstInvalid = ['name', 'email', 'subject', 'message'].find((key) => validationErrors[key])
      if (firstInvalid && fieldRefs[firstInvalid]?.current) {
        fieldRefs[firstInvalid].current.focus()
      }
      return
    }

    const payload = {
      name: values.name.trim(),
      email: values.email.trim(),
      subject: values.subject.trim(),
      message: values.message.trim(),
    }

    setSubmitting(true)
    try {
      await onSubmit(payload)
      setSubmittedName(payload.name)
      setValues(INITIAL_FORM)
      setErrors({})
    } catch (err) {
      setSubmitError(err?.message || 'Unable to send your message right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = () => {
    setSubmittedName(null)
    setSubmitError(null)
    setErrors({})
    setValues(INITIAL_FORM)
  }

  return (
    <div className="contact-page">
      <Helmet>
        <title>Contact Us | {SITE_NAME}</title>
        <meta name="description" content={`Get in touch with ${SITE_NAME} about our antique pieces, orders, or enquiries.`} />
        <link rel="canonical" href="/contact" />
      </Helmet>

      <h2 className="contact-heading">Contact Us</h2>

      {cmsImageUrl && (
        <img
          src={cmsImageUrl}
          alt={cmsItem?.imageAltText || 'Contact Us'}
          className="contact-hero-image"
        />
      )}

      {cmsBody && (
        <div
          className="contact-intro"
          dangerouslySetInnerHTML={{ __html: cmsBody }}
        />
      )}

      {submittedName ? (
        <div className="contact-confirmation" role="status">
          <h3>Message Received</h3>
          <p>Thank you, {submittedName}. We have recorded your enquiry and will respond as soon as possible.</p>
          <button type="button" onClick={handleReset}>
            Send another message
          </button>
        </div>
      ) : (
        <form className="contact-form" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <div className="contact-submit-error" role="alert">
              {submitError}
            </div>
          )}

          <div className="contact-field">
            <label htmlFor="contact-name">Name</label>
            <input
              ref={fieldRefs.name}
              id="contact-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={values.name}
              onChange={handleChange}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'contact-name-error' : undefined}
            />
            {errors.name && (
              <span id="contact-name-error" className="contact-field-error">
                {errors.name}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-email">Email</label>
            <input
              ref={fieldRefs.email}
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={handleChange}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'contact-email-error' : undefined}
            />
            {errors.email && (
              <span id="contact-email-error" className="contact-field-error">
                {errors.email}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-subject">Subject</label>
            <input
              ref={fieldRefs.subject}
              id="contact-subject"
              name="subject"
              type="text"
              required
              value={values.subject}
              onChange={handleChange}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
            />
            {errors.subject && (
              <span id="contact-subject-error" className="contact-field-error">
                {errors.subject}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-message">Message</label>
            <textarea
              ref={fieldRefs.message}
              id="contact-message"
              name="message"
              rows={5}
              required
              value={values.message}
              onChange={handleChange}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? 'contact-message-error' : undefined}
            />
            {errors.message && (
              <span id="contact-message-error" className="contact-field-error">
                {errors.message}
              </span>
            )}
          </div>

          <button type="submit" className="contact-submit-btn" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      )}

      {contactEmail && (
        <p className="contact-fallback">
          Prefer email? Write directly to{' '}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      )}
    </div>
  )
}

ContactPage.propTypes = {
  onSubmit: PropTypes.func,
}

export default ContactPage
```

Create `src/pages/ContactPage.css`:

```css
.contact-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem 0;
}

.contact-heading {
  font-size: 2.4rem;
  font-family: var(--font-primary);
  font-weight: 500;
  margin-bottom: 1.5rem;
  letter-spacing: 0.3px;
}

.contact-hero-image {
  width: 100%;
  max-height: 300px;
  object-fit: cover;
  border-radius: 8px;
  margin-bottom: 1.5rem;
  border: 1px solid rgb(212 175 55 / 25%);
}

.contact-intro {
  margin-bottom: 1.75rem;
  font-size: 1.05rem;
  line-height: 1.7;
}

.contact-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.contact-field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.contact-field label {
  font-family: var(--font-secondary);
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.03em;
}

.contact-field input,
.contact-field textarea {
  width: 100%;
  padding: 0.7rem 0.85rem;
  border-radius: 4px;
  border: 1px solid rgb(255 255 255 / 25%);
  background: rgb(255 255 255 / 6%);
  color: inherit;
  font-family: var(--font-secondary);
  font-size: 1rem;
  line-height: 1.5;
}

.contact-field input:focus,
.contact-field textarea:focus {
  outline: 2px solid var(--color-gold-light);
  outline-offset: 1px;
  border-color: var(--color-gold);
}

.contact-field input[aria-invalid='true'],
.contact-field textarea[aria-invalid='true'] {
  border-color: #f87171;
}

.contact-field-error {
  font-family: var(--font-secondary);
  font-size: 0.85rem;
  color: #fca5a5;
}

.contact-submit-error {
  padding: 0.9rem 1rem;
  border-radius: 6px;
  background: rgb(220 38 38 / 15%);
  border: 1px solid rgb(248 113 113 / 45%);
  color: #fecaca;
  font-family: var(--font-secondary);
}

.contact-submit-btn {
  align-self: flex-start;
}

.contact-confirmation {
  padding: 1.75rem;
  border-radius: 8px;
  border: 1px solid var(--color-gold);
  background: rgb(212 175 55 / 10%);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
}

.contact-fallback {
  margin-top: 2rem;
  font-family: var(--font-secondary);
  font-size: 0.95rem;
  opacity: 0.85;
}

.contact-fallback a {
  color: var(--color-gold);
}

@media (prefers-color-scheme: light) {
  .contact-field input,
  .contact-field textarea {
    border-color: rgb(44 36 22 / 25%);
    background: #fff;
    color: #2c2416;
  }

  .contact-field-error {
    color: #991b1b;
  }

  .contact-submit-error {
    background: #fff8f8;
    border-color: #f5c6c6;
    color: #991b1b;
  }
}

@media (width <= 768px) {
  .contact-page {
    padding: 1rem 0;
  }

  .contact-heading {
    font-size: 1.9rem;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/services/contactService.test.js src/pages/ContactPage.test.jsx`
Expected: PASS (all 10 tests green).

- [ ] **Step 5: Commit**

```bash
git add src/services/contactService.js src/services/contactService.test.js src/pages/ContactPage.jsx src/pages/ContactPage.css src/pages/ContactPage.test.jsx
git commit -m "feat(contact): add ContactPage form and isolated contactService boundary (#2)"
```

---

### Task 5: Wire Routes in `main.jsx` & `entry-server.jsx` + SSR Verification

**Files:**
- Modify: `src/main.jsx:1-49`
- Modify: `src/entry-server.jsx:1-52`
- Create: `src/pages/footerRoutesSsr.test.jsx`

**Interfaces:**
- Consumes: `FooterContentPage` from `src/pages/FooterContentPage.jsx`, `ContactPage` from `src/pages/ContactPage.jsx`, `render` from `src/entry-server.jsx`.
- Produces: Active client and SSR routes `/terms-and-conditions`, `/privacy`, `/returns-policy`, `/contact`.

- [ ] **Step 1: Write failing SSR route tests in `src/pages/footerRoutesSsr.test.jsx`**

```jsx
import { describe, it, expect } from 'vitest'
import { render } from '../entry-server.jsx'

describe('Footer routes SSR rendering', () => {
  const routes = [
    ['/terms-and-conditions', 'Terms and Conditions'],
    ['/privacy', 'Privacy'],
    ['/returns-policy', 'Returns Policy'],
    ['/contact', 'Contact Us'],
  ]

  it.each(routes)('renders %s on the server without throwing', (url, expectedHeading) => {
    const { html, head } = render(url, { products: [] })

    expect(html).toContain(expectedHeading)
    expect(html).toContain('aria-label="Footer navigation"')
    expect(head.title.toString()).toContain(expectedHeading)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/pages/footerRoutesSsr.test.jsx`
Expected: FAIL — routes not registered in `src/entry-server.jsx`.

- [ ] **Step 3: Register the 4 routes in `src/main.jsx` and `src/entry-server.jsx`**

In both `src/main.jsx` and `src/entry-server.jsx`, add imports:

```jsx
import FooterContentPage from './pages/FooterContentPage.jsx'
import ContactPage from './pages/ContactPage.jsx'
```

And add these `<Route>` entries inside `<Route path="/" element={<App ... />}>`:

```jsx
            <Route
              path="terms-and-conditions"
              element={
                <FooterContentPage
                  pageTitle="Terms and Conditions"
                  canonicalPath="/terms-and-conditions"
                  fallbackDescription="Terms and conditions for shopping with Antiques Marketplace."
                />
              }
            />
            <Route
              path="privacy"
              element={
                <FooterContentPage
                  pageTitle="Privacy"
                  canonicalPath="/privacy"
                  fallbackDescription="How Antiques Marketplace collects and protects your privacy."
                />
              }
            />
            <Route
              path="returns-policy"
              element={
                <FooterContentPage
                  pageTitle="Returns Policy"
                  canonicalPath="/returns-policy"
                  fallbackDescription="Returns and refunds policy for Antiques Marketplace orders."
                />
              }
            />
            <Route path="contact" element={<ContactPage />} />
```

- [ ] **Step 4: Run SSR tests to verify they pass**

Run: `npx vitest run src/pages/footerRoutesSsr.test.jsx`
Expected: PASS (all 4 SSR route tests green).

- [ ] **Step 5: Commit**

```bash
git add src/main.jsx src/entry-server.jsx src/pages/footerRoutesSsr.test.jsx
git commit -m "feat(routes): wire footer CMS pages and Contact Us in SPA and SSR routers (#2)"
```

---

### Task 6: Playwright E2E Coverage & Full CI Gate Verification

**Files:**
- Create: `e2e/footer-pages.spec.ts`

**Interfaces:**
- Consumes: Running Vite app via Playwright `webServer` config (`playwright.config.cjs`) and helpers in `e2e/helpers.ts`.
- Produces: Automated E2E verification of footer links, all 4 pages, accessibility invariants, and Contact Us form validation/submission.

- [ ] **Step 1: Create `e2e/footer-pages.spec.ts`**

```ts
import { test, expect, type Page } from '@playwright/test'
import { waitForLoadingToFinish } from './helpers'

async function waitForFooterPageReady (page: Page): Promise<void> {
  await page.waitForFunction(
    () => !document.querySelector('[aria-label="Loading content"]'),
    { timeout: 15000 }
  )
}

test.describe('Footer navigation & CMS pages', () => {
  test('footer renders all four menu links above the copyright line on home page', async ({ page }) => {
    await page.goto('/')
    await waitForLoadingToFinish(page)

    const footerNav = page.locator('footer.app-footer nav[aria-label="Footer navigation"]')
    await expect(footerNav).toBeVisible()
    await expect(footerNav.locator('a[href="/terms-and-conditions"]')).toContainText('Terms and Conditions')
    await expect(footerNav.locator('a[href="/privacy"]')).toContainText('Privacy')
    await expect(footerNav.locator('a[href="/returns-policy"]')).toContainText('Returns Policy')
    await expect(footerNav.locator('a[href="/contact"]')).toContainText('Contact Us')
  })

  const cmsPages = [
    { path: '/terms-and-conditions', title: 'Terms and Conditions' },
    { path: '/privacy', title: 'Privacy' },
    { path: '/returns-policy', title: 'Returns Policy' }
  ]

  for (const { path, title } of cmsPages) {
    test(`navigates to ${title} (${path}) and renders heading plus content/empty/error state`, async ({ page }) => {
      await page.goto(path)
      await waitForFooterPageReady(page)

      await expect(page).toHaveTitle(new RegExp(title))
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('.footer-page-heading')).toContainText(title)

      const hasArticle = await page.locator('.footer-page-article').isVisible().catch(() => false)
      const hasEmpty = await page.locator('.footer-page-empty').isVisible().catch(() => false)
      const hasError = await page.locator('.footer-page-error').isVisible().catch(() => false)
      expect(hasArticle || hasEmpty || hasError).toBe(true)
    })
  }

  test('Contact Us page validates input and submits a valid enquiry', async ({ page }) => {
    await page.goto('/contact')

    await expect(page).toHaveTitle(/Contact Us/)
    await expect(page.locator('h1')).toHaveCount(1)

    await page.getByRole('button', { name: /send message/i }).click()
    await expect(page.locator('#contact-name')).toHaveAttribute('aria-invalid', 'true')

    await page.locator('#contact-name').fill('Jane Doe')
    await page.locator('#contact-email').fill('jane@antiques.co.uk')
    await page.locator('#contact-subject').fill('Antique mirror enquiry')
    await page.locator('#contact-message').fill('Could you provide dimensions and delivery details?')

    await page.getByRole('button', { name: /send message/i }).click()
    await expect(page.getByRole('status')).toContainText('Thank you, Jane Doe')
  })
})
```

- [ ] **Step 2: Run full project verification gates**

Run:
- `npm run lint`
- `npm run typecheck`
- `npx vitest run`
- `npm run build`

Expected: All commands exit 0 with zero lint, typecheck, unit test, or build failures.

- [ ] **Step 3: Commit**

```bash
git add e2e/footer-pages.spec.ts
git commit -m "test(e2e): add Playwright tests for footer links, CMS pages, and Contact Us form (#2)"
```
