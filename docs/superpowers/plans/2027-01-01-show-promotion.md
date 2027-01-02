# Show Promotion Is Active Implementation Plan (#438)

**Goal:** Show a Wix CMS-driven promotion banner above the home product grid, a promotion note on product details pages, and a sale badge on product cards, without changing displayed prices.

**Design Spec:** `docs/superpowers/specs/2027-01-01-show-promotion-design.md`

**Prerequisite (Product Owner, in Wix):** Create the `SitePromotion` collection on the Content site (Read = Anyone) with the fields in spec section 3, and add one active row.

---

### Task 1: Data layer (TDD)
- [ ] `src/utils/sitePromotion.test.js` + `src/utils/sitePromotion.js` (`selectActivePromotion`).
- [ ] `fetchSitePromotion()` in `src/services/wixContentService.js` + test.
- [ ] `src/hooks/useSitePromotion.js` (errors resolve to `null`).

### Task 2: UI wiring & styling (TDD)
- [ ] `src/components/PromotionBanner.jsx` + `.css` + test; render at top of `HomePage.jsx`.
- [ ] Pass `promotion` via `Outlet` context in `App.jsx`; add note to `ProductPage.jsx` and badge to `ProductCard.jsx` (via `ProductList`, `HomePage`, `CategoryPage`, `ProductPageWrapper`).
- [ ] Update `App.test.jsx`, `ProductCard.test.jsx`, `ProductPage.test.jsx`, `tests/brand-theme.test.js`.

### Task 3: E2E & verification
- [ ] `e2e/promotion.spec.ts` (mocked Wix content response; active and inactive cases).
- [ ] Full Vitest, lint, typecheck, build, Playwright (`chromium-desktop`, `chromium-mobile-se`).
