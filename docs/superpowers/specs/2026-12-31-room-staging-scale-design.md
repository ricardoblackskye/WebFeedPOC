# Scale-Aware Gen AI Room Staging — Design Spec (#436 Enhancement)

**Date:** 2026-12-31
**Branch:** `feat/room-staging-436`
**Builds on:** `docs/superpowers/specs/2026-12-31-room-staging-design.md`

## 1. Problem & Goal

In v1 of `/stage-products`, Gemini receives the uploaded room photo and product photos with only product names — no physical dimensions and no room scale reference. As a result, generated objects occasionally render noticeably oversized or undersized relative to the room.

This enhancement adds two complementary mechanisms so staged objects match real-world proportions:
1. **Structured Product Dimension Extraction** from Wix product descriptions (with antique category/title fallback defaults), normalized to centimetres and cached on each saved product.
2. **Two-Step Anchor-Based Room Scale Pipeline** in `api/stage-room.js`: first detect visible physical anchors in the uploaded room photo (door frame, sofa, dining table, mantelpiece, ceiling), compute explicit object-to-anchor proportion ratios, and inject those ratios (plus optional user overrides) into the Gemini image generation prompt.

## 2. Detailed Design

### 2.1 Structured Dimension Parser (`src/utils/productDimensions.js`, StandardJS)
- Strips HTML tags and entities (`&nbsp;`, `&amp;`) from `product.description`.
- Extracts dimensions into normalized centimetres (`rounded to 1 decimal place`):
  - **Labeled dimensions** (observed directly in live Wix inventory):
    - `Height`, `H` (handles `Height: 102 cm`, `Height- 49cm`, `Height -72`, `Height: 63 cm (with handles)` — ignores secondary `Seat Height` / `Height Seat` if an overall `Height` is already found)
    - `Width`, `W`, `Length`, `L`
    - `Depth`, `D` (handles `Centre Depth- 38cm & End Depth - 44cm` by taking the larger overall footprint depth)
    - `Diameter`, `Dia`, `Ø`
  - **Compact triplets/pairs:** `102 x 57 x 43 cm`, `40 × 40 cm`, `H 96 × W 51 × D 47 cm`
  - **Unit conversion:** `cm` (×1), `mm` (×0.1), `m` (×100), `in`/`inch`/`inches`/`"` (×2.54), `ft`/`feet`/`'` (×30.48). Unitless numbers inside a `Dimensions` block (e.g. `Height- 102 Width 43cm Depth 41cm`) inherit the unit found in the same block (defaulting to `cm`).
- **Category / Title Fallback Defaults:** When a listing has no parsed dimensions (or is missing height/width), falls back to sensible antique defaults keyed by title/category keywords:
  - Floor lamp (~165 H × 40 W cm), Table lamp (~52 H × 30 W cm), Tallboy/Cabinet/Wardrobe (~140 H × 70 W × 45 D cm), Bureau/Desk (~98 H × 75 W × 45 D cm), Armchair/Chair (~92 H × 62 W × 60 D cm), Chaise/Sofa (~80 H × 175 W × 75 D cm), Coffee table (~46 H × 105 W × 55 D cm), Side/Trestle table (~58 H × 55 W × 45 D cm), Stool/Ottoman (~45 H × 48 W × 40 D cm), Mirror (~90 H × 65 W cm), Candelabra/Centrepiece/Urn/Vase (~35 H × 28 W cm), Box/Rack/Scuttle (~35 H × 42 W × 30 D cm).
- **Output shape:**
  ```js
  {
    heightCm: number | null,
    widthCm: number | null,
    depthCm: number | null,
    diameterCm: number | null,
    source: 'parsed' | 'mixed' | 'default',
    summary: string // e.g. "102 × 57 × 43 cm" or "Est. ~55 × 50 cm"
  }
  ```
- **Caching:** `normalizeSavedProduct(product)` in `src/utils/roomStaging.js` calls `extractProductDimensions(product)` once when saving an item and persists `dimensions` in `localStorage` (avoiding re-parsing on every render). Existing saved items without `dimensions` are upgraded gracefully on load if description/title is available.

### 2.2 Two-Step Anchor-Based Scale Pipeline (`api/stage-room.js`)
- **Step 1 — Visual Anchor Analysis (`OPENROUTER_VISION_MODEL`, default `google/gemini-2.5-flash`):**
  - Sends the uploaded room image with a concise JSON-only prompt asking for:
    - `anchors`: up to 4 visible physical reference objects in frame (e.g. `door frame`, `sofa`, `dining table`, `fireplace mantelpiece`, `window`, `bed`, `ceiling`) with `{ name, estimatedHeightCm, estimatedWidthCm, location, depthPlane }` (`foreground` | `midground` | `background`).
    - `estimatedCeilingCm`: estimated ceiling height in cm (overridden if the user supplied `roomScale.ceilingHeightCm`).
    - `placementZones`: brief list of natural surfaces/floor areas suitable for placing antiques.
  - Strictly bounded timeout/fallback: if Step 1 fails, returns invalid JSON, or finds no anchors, the pipeline seamlessly falls back to a synthetic `ceiling` anchor (`roomScale.ceilingHeightCm || 250` cm) so staging never breaks.
- **Step 2 — Deterministic Ratio Calculation (`buildScaleGuidance`):**
  - Applies optional user scale multiplier (`smaller`: `0.85`, `true`: `1.0`, `larger`: `1.15`).
  - For each product (1–3 items), selects the best matching anchor (e.g. floor-standing furniture compared against door frame / sofa / ceiling; tabletop decor compared against table / mantelpiece / ceiling) and computes explicit numeric ratios:
    - Example: *"Vintage Green Leather Chesterfield Armchair (102 cm H × 57 cm W × 43 cm D): place on the floor; its height should be ~0.50× the height of the visible door frame (~205 cm) and ~1.20× the sofa backrest (~85 cm), with width ~0.27× the sofa width (~210 cm)."*
- **Step 3 — Proportion-Guided Image Generation (`google/gemini-2.5-flash-image`):**
  - Injects the structured anchor list and per-product relative proportion instructions into the image generation prompt alongside the room photo and product images.
  - Returns `{ imageBase64, mimeType, used, limit, remaining, scaleContext: { anchors, ceilingHeightCm, scaleAdjustment } }` so the UI can show which room anchor(s) were used for scaling.

### 2.3 UI Enhancements (`StageProductsPage.jsx` & `StageProductsPage.css`)
- **Saved Products list:** Displays each item's `dimensions.summary` subtly beneath its name/price (e.g. `102 × 57 × 43 cm` or `Est. ~58 × 55 cm`).
- **Optional Room Scale Controls** (inside the Room Preview card above `'Add products'`):
  - Optional numeric input: **Ceiling height (cm)** (placeholder `Auto (~250)`, accepted range `180–500 cm`).
  - Quick **Scale tweak** segmented buttons: `Smaller` / `True to scale` (default) / `Larger`.
- **Staged Result metadata:** Shows a subtle caption when `scaleContext.anchors` is returned (e.g. `Scaled using: door frame (~205 cm), sofa (~85 cm)`).

## 3. Verification Plan
- Unit tests in `src/utils/productDimensions.test.js` covering all live Wix formats, unit conversions, unitless inheritance, decimals, and category fallbacks.
- Updated `src/utils/roomStaging.test.js` verifying `dimensions` caching on `normalizeSavedProduct`.
- Updated `tests/stageRoom.test.js` verifying Step 1 anchor analysis, deterministic ratio computation (`buildScaleGuidance`), graceful fallback on Step 1 failure, optional `roomScale` validation (`ceilingHeightCm`, `scaleAdjustment`), and `scaleContext` in the response.
- Updated `src/pages/StageProductsPage.test.jsx` verifying dimension display, optional ceiling/scale controls passed to `stageRoomWithProducts`, and `scaleContext` caption rendering.
- Full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`, and Playwright E2E verification.
