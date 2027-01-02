# Google Site Analytics & SEO Implementation Plan (#441)

**Goal:** Install Google Tag Manager (`GTM-K5XX7F7J`) with SPA `page_view` tracking, pull Wix product `seoData` meta tags into `ProductPage`, emit absolute canonical/OG URLs across routes, and include new pages in `scripts/prerender.mjs`.

**Design Spec:** `docs/superpowers/specs/2027-01-02-analytics-seo-design.md`

---

### Task 1: Wix `seoData` Parser & Absolute URL Helper (TDD)
- [x] Create `src/utils/wixSeo.test.js` & `src/utils/wixSeo.js` (`extractWixSeo`, `toAbsoluteUrl`).
- [x] Wire `seo: extractWixSeo(product.seoData)` in `src/services/wixService.js` + tests in `src/services/wixService.test.js`.

### Task 2: GTM, SPA Tracking, Product SEO & Prerender Routes (TDD)
- [ ] Add GTM (`GTM-K5XX7F7J`) head script + `<noscript>` iframe to `index.html`.
- [ ] Add `window.dataLayer` `page_view` effect and absolute canonical URL in `src/App.jsx` + test in `src/App.test.jsx`.
- [ ] Wire `product.seo` tags and absolute canonical/OG URLs in `src/components/ProductPage.jsx` + test in `src/components/ProductPage.test.jsx`.
- [ ] Update canonical URLs to `toAbsoluteUrl(...)` in `CategoryPage.jsx`, `AboutPage.jsx`, `JournalPage.jsx`, `JournalDetailPage.jsx`, `StageProductsPage.jsx` and add static routes to `scripts/prerender.mjs`.
- [ ] Add `#441` GTM assertion in `tests/brand-theme.test.js`.

### Task 3: Full Verification
- [ ] Run Vitest, `npm run lint`, `npm run typecheck`, and `npm run build`.
