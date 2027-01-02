# Show Promotion Is Active — Design Spec (#438)

**Date:** 2027-01-01
**Issue:** #438 — Show promotion is active
**Branch:** `feat/show-promotion-438`

## 1. Goal

The 25% off promotion is configured in Wix as an automatic discount, so shoppers only see it at checkout. Wix does not expose automatic-discount rules to anonymous visitors (`discountRules.queryDiscountRules()` returns `403`) and catalog prices stay unchanged (`discountedPrice === price`, `discount.type === 'NONE'`).

Tell shoppers a promotion is running, without showing a discounted price, in three places:
1. A **promotion banner** on the home page, directly above the product grid.
2. A **promotion note** under the price on every **product details page**.
3. A small **sale badge** on every **product card**.

Prices shown on the site stay the full catalog price. The discount is still applied only by Wix at checkout.

## 2. User-Approved Decisions

1. **Source of truth:** A Wix CMS collection on the **Content site** (`VITE_WIX_CONTENT_CLIENT_ID`), so the Product Owner can start, change or end a promotion in Wix without a redeploy.
2. **Product-level placement:** A note on the product details page (under the price) plus a small badge on product cards.

## 3. Wix CMS Collection (created by the Product Owner in Wix)

Live probe on 2027-01-01: no promotion collection exists yet (`SitePromotion`, `SitePromotions`, `Promotion`, `Promotions` all return `WDE0025`). The Product Owner creates it:

- **Collection ID:** `SitePromotion`
- **Permissions:** Read = **Anyone** (required for the headless visitor client)
- **Fields:**

| Field key | Type | Purpose | Example |
|---|---|---|---|
| `title` | Text | Internal name | `New Year Sale` |
| `active` | Boolean | Master on/off switch | `true` |
| `bannerText` | Text | Home page banner | `Limited time: 25% off all pieces, applied automatically at checkout.` |
| `productNote` | Text | Product details note | `25% off applied automatically at checkout.` |
| `badgeLabel` | Text | Product card badge | `25% off` |
| `startDate` | Date and Time (optional) | Auto-start | — |
| `endDate` | Date and Time (optional) | Auto-end | — |

If the collection is missing, empty, or has no active row, the site renders exactly as it does today (no banner, note, or badge) and logs no user-facing error.

## 4. Architecture

### 4.1 Service (`src/services/wixContentService.js`)
- Add `fetchSitePromotion()` calling the existing `fetchCollection('SitePromotion')`.

### 4.2 Normalizer (`src/utils/sitePromotion.js`, StandardJS)
- `selectActivePromotion(rows, now = new Date())` returns the first row that:
  - is published (`_publishStatus` missing or `PUBLISHED`),
  - has `active === true`,
  - falls within optional `startDate` / `endDate`.
- Returns `{ id, title, bannerText, productNote, badgeLabel }` with trimmed strings and sensible fallbacks (`badgeLabel` → `Sale`; `productNote` → `bannerText`), or `null`.

### 4.3 Hook (`src/hooks/useSitePromotion.js`)
- Wraps `useWixContent(fetchSitePromotion)` (TanStack Query, 10-minute stale time) and returns `{ promotion, loading }`.
- Any fetch error (including `WDE0025`) resolves to `promotion: null`.

### 4.4 Wiring
- `App.jsx` calls `useSitePromotion()` once and passes `promotion` through the existing `Outlet` context.
- **Home banner:** new `src/components/PromotionBanner.jsx` rendered at the top of `HomePage.jsx`, above the product list (`role="status"`, one line, Warm Stone tile with gold border).
- **Product details:** `ProductPage.jsx` renders `promotion.productNote` directly under the price (`.product-page-promo-note`).
- **Product cards:** `ProductCard.jsx` renders `promotion.badgeLabel` as a small badge over the image (`.product-card-promo-badge`), passed via `ProductList` from `HomePage` / `CategoryPage`.
- Optional props everywhere: when `promotion` is absent, nothing renders.

### 4.5 Styling
- Warm Stone tiles (`--color-surface`) with invariant dark tile ink (`--color-tile-*`) and a gold accent, following the #417 rules; Stylelint-compliant (range media queries, no descending specificity, explicit `color` on any `:hover` to beat the global `button:hover`).

## 5. Verification
- Unit: `src/utils/sitePromotion.test.js` (active flag, publish status, date window, fallbacks, empty/missing input); `wixContentService.test.js` (`fetchSitePromotion` queries `SitePromotion`).
- Component: `PromotionBanner.test.jsx`; updates to `HomePage`/`App.test.jsx`, `ProductCard.test.jsx`, `ProductPage.test.jsx` (renders when active, absent when `null`).
- Theme: `#438` assertions in `tests/brand-theme.test.js`.
- E2E: `e2e/promotion.spec.ts` with the Wix content request mocked (banner above products, note on product page, badge on cards; nothing shown when inactive).
- Full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`, Playwright.
