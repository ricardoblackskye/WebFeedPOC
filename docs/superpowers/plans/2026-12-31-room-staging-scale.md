# Scale-Aware Room Staging Implementation Plan (#436 Enhancement)

**Goal:** Extract and cache structured centimetre dimensions from Wix product descriptions (with antique category fallbacks), analyze uploaded room photos for visible physical anchors via OpenRouter vision, compute explicit object-to-anchor ratios, and inject them into the Gemini image generation prompt alongside optional user ceiling-height and scale-tweak controls.

**Design Spec:** `docs/superpowers/specs/2026-12-31-room-staging-scale-design.md`

---

### Task 1: Structured Dimension Parser & Saved-Product Caching (TDD)
- [ ] Create `src/utils/productDimensions.test.js` (StandardJS) covering live Wix formats (`Height- 49cm Width- 101cm, Depth- 47cm`, `Height: 130 cm Width: 61 cm Depth: 59.5 cm`, unitless `Height- 102 Width 43cm`, `Diameter`/`Ø`, `mm`/`m`/`in`/`ft` conversions, compact `H x W x D`, and antique category fallbacks).
- [ ] Create `src/utils/productDimensions.js` (StandardJS).
- [ ] Update `src/utils/roomStaging.js` & `src/utils/roomStaging.test.js` to extract and cache `dimensions` inside `normalizeSavedProduct(product)`.

### Task 2: Two-Step Anchor-Based Room Scale Pipeline in `api/stage-room.js` (TDD)
- [ ] Add unit tests in `tests/stageRoom.test.js` covering `buildScaleGuidance`, optional `roomScale` (`ceilingHeightCm`, `scaleAdjustment`) validation, two-step OpenRouter vision anchor call + image generation call, graceful fallback when anchor call fails, and `scaleContext` response field.
- [ ] Update `api/stage-room.js` with `analyzeRoomAnchors`, `buildScaleGuidance`, `roomScale` validation, and enhanced proportion-guided generation prompt.

### Task 3: UI Controls, Dimension Badges & Verification (TDD)
- [ ] Update `src/services/roomStagingService.js` to pass `dimensions` per product and optional `roomScale` (`ceilingHeightCm`, `scaleAdjustment`).
- [ ] Update `src/pages/StageProductsPage.jsx`, `src/pages/StageProductsPage.css` (Stylelint-compliant), and `src/pages/StageProductsPage.test.jsx` to show cached dimensions per saved item, optional ceiling height & scale tweak controls, and the detected anchor summary on staged results.
- [ ] Run full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright `e2e/stage-products.spec.ts`.
