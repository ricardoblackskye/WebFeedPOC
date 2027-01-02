# Google Site Analytics & SEO Improvements — Design Spec (#441)

**Date:** 2027-01-02
**Issue:** #441 — Add Google Site Analytics to the site (+ Check SEO)
**Branch:** `feat/analytics-seo-441`

## 1. Goal

1. Add Google Tag Manager (`GTM-K5XX7F7J`) to the site with SPA route-change `page_view` tracking so Google Analytics records individual product, journal, and page visits across client-side navigations.
2. Close the SEO gaps identified in the live Wix audit:
   - Pull Wix product `seoData.tags` (present on 10/10 probed live products) into `ProductPage` metadata instead of only slicing the first 155 characters of the raw description.
   - Emit full absolute HTTPS URLs (`https://www.lecrinmaison.co.uk/...`) for `rel="canonical"` and `og:url` across all routes.
   - Include `/about`, `/journal`, and `/stage-products` in `scripts/prerender.mjs` so `sitemap.xml` and static prerendered output stay up to date.

## 2. Design

### 2.1 Wix SEO Parser & Absolute URL Helper (`src/utils/wixSeo.js`, StandardJS)
- `extractWixSeo(seoData)`: reads `seoData.tags`, ignores `disabled: true` and blank entries, and extracts `{ title, description, keywords, robots, ogTitle, ogDescription, ogImage }` (or `null` when empty).
- `toAbsoluteUrl(path)`: resolves relative paths against `SITE_URL` (`https://www.lecrinmaison.co.uk`) while leaving already-absolute URLs untouched.
- Wired into `fetchWixProducts()` and `fetchWixProduct()` in `src/services/wixService.js` as `product.seo`.

### 2.2 Google Tag Manager (`index.html` & `src/App.jsx`)
- Standard GTM `<script>` in `<head>` and `<noscript>` iframe immediately after `<body>` in `index.html` for container `GTM-K5XX7F7J`.
- `useEffect` in `src/App.jsx` on `[location.pathname, location.search]` pushes `{ event: 'page_view', page_path, page_location, page_title }` to `window.dataLayer` (SSR-safe).

### 2.3 Product & Page SEO Metadata
- `ProductPage.jsx` uses `product.seo` (`title`, `description`, `ogTitle`, `ogDescription`, `ogImage`, optional `keywords` and `robots`) with graceful fallback to product name and 155-char description.
- `App.jsx`, `ProductPage.jsx`, `CategoryPage.jsx`, `AboutPage.jsx`, `JournalPage.jsx`, `JournalDetailPage.jsx`, and `StageProductsPage.jsx` emit absolute `canonical` (and `og:url`) URLs via `toAbsoluteUrl()`.
- `scripts/prerender.mjs` adds `/about`, `/journal`, and `/stage-products` to static routes for `sitemap.xml` and prerendering.

## 3. Verification
- Unit tests: `src/utils/wixSeo.test.js`, `src/services/wixService.test.js`, `src/App.test.jsx`, `src/components/ProductPage.test.jsx`, `tests/brand-theme.test.js`.
- Build & checks: `npm run lint`, `npm run typecheck`, `npm run build`, and Lychee/StandardJS compliance.
