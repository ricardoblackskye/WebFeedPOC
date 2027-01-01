# Gen AI Product Room Staging Implementation Plan (#436)

**Goal:** Add a `'Save item'` action on product cards and product details pages, a `'Stage a Room'` header link to `/stage-products`, a `/stage-products` room staging UI (instructions, saved product checkboxes max 3, single room upload + preview, `'Add products'` button, staged image result), and a Cloudflare Worker endpoint `POST /api/stage-room` calling Gemini (`gemini-2.5-flash-image`) with a 5-generation limit enforced via client state + HMAC-signed `HttpOnly` cookie.

**Design Spec:** `docs/superpowers/specs/2026-12-31-room-staging-design.md`

---

### Task 1: Saved Products Hook & Quota/Image Utilities (TDD)
- [ ] Create `src/utils/roomStaging.test.js` (StandardJS) and `src/utils/roomStaging.js` (StandardJS) covering saved-item normalization/persistence, max-3 selection helper, and quota state helpers.
- [ ] Create `src/hooks/useSavedProducts.js` and `src/utils/roomImage.js` (client-side image validation + canvas resize to JPEG base64).

### Task 2: Cloudflare Worker `api/stage-room.js` & Route Wiring (TDD)
- [ ] Create `tests/stageRoom.test.js` (StandardJS) covering `GET`/`POST /api/stage-room`, HMAC-signed `HttpOnly` cookie quota (5 max → `429`), SSRF host allowlist (`static.wixstatic.com`), 1–3 product validation, and mocked Gemini `generateContent` image response.
- [ ] Create `api/stage-room.js` (StandardJS) and wire `/api/stage-room` in `worker/index.js` + `tests/worker.test.js`.

### Task 3: `'Save item'` Buttons, Header Navigation & Routing (TDD)
- [ ] Update `src/App.jsx` to provide saved-products state via `Outlet` context and add `<Link to="/stage-products">Stage a Room</Link>` in `.app-nav-right`.
- [ ] Add `'Save item'` / `'Saved'` toggle button to `src/components/ProductCard.jsx`, `src/pages/HomePage.jsx` / `src/components/ProductList.jsx`, and `src/components/ProductPage.jsx` (plus `ProductPageWrapper.jsx`).
- [ ] Register `/stage-products` route in `src/main.jsx` and `src/entry-server.jsx`.
- [ ] Update `src/App.test.jsx`, `src/components/ProductCard.test.jsx`, and `src/components/ProductPage.test.jsx`.

### Task 4: `StageProductsPage`, Service & Warm Stone Styling (TDD)
- [ ] Create `src/services/roomStagingService.js` (`getRoomStagingQuota`, `stageRoomWithProducts`).
- [ ] Create `src/pages/StageProductsPage.test.jsx`, `src/pages/StageProductsPage.jsx`, and `src/pages/StageProductsPage.css` (Stylelint-compliant Warm Stone tiles).
- [ ] Add `#436` Warm Stone & navigation assertions to `tests/brand-theme.test.js`.

### Task 5: Playwright E2E & Full Verification
- [ ] Create `e2e/stage-products.spec.ts` (save item flow, `/stage-products` navigation, mocked `/api/stage-room` staging flow, single `<h1>`).
- [ ] Run full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright E2E (`chromium-desktop` + `chromium-mobile-se`).
