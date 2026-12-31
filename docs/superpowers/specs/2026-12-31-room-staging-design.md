# Gen AI Product Room Staging — Design Spec (#436)

**Date:** 2026-12-31
**Issue:** #436 — Gen AI Product Room Staging
**Branch:** `feat/room-staging-436`

## 1. Goal

Allow site visitors to save up to any number of products while browsing, then open `/stage-products` (**"Stage a Room"** in the top menu), upload a photo of one of their own rooms, select up to **3** saved products, and click **"Add products"** to composite those antiques naturally into their room photo using **Gemini (`gemini-2.5-flash-image`)**. Each visitor is limited to **5** generated room stagings, laying the groundwork for a future user membership feature.

## 2. User-Approved Decisions

1. **5-generation quota enforcement:** Dual enforcement — client-side `localStorage` counter for instant UX feedback + server-side HMAC-signed `HttpOnly` cookie (`lecrin_stage_quota`) in the Cloudflare Worker so clearing `localStorage` cannot trivially bypass the limit (and requires no extra KV namespace setup).
2. **`'Save item'` button placement:** Present on both product grid cards (`ProductCard.jsx`) and the product detail page (`ProductPage.jsx`).
3. **Top navigation link:** **`Stage a Room`** linking to `/stage-products` in `.app-nav-right` alongside `Our Story` and `The Journal`.

## 3. Architecture & Data Flow

### 3.1 Saved Products State (`src/hooks/useSavedProducts.js`)
- Persists saved product snapshots (`{ id, name, slug, price, image, category }`) in `localStorage` under key `lecrin_saved_products`.
- Exposed via React context / `Outlet` context from `App.jsx` so `ProductCard`, `ProductPage`, and `StageProductsPage` stay in sync automatically across routes.
- API: `savedProducts`, `isSaved(id)`, `toggleSaved(product)`, `removeSaved(id)`, `clearSaved()`.

### 3.2 Room Image Preparation (`src/utils/roomImage.js`)
- Client-side validation: accepts JPEG, PNG, WebP (up to 10 MB raw file).
- Client-side canvas resize/compression: downscales to max 1280px longest edge as JPEG (`quality: 0.85`), returning `{ base64, mimeType, previewUrl }` so uploads stay fast and well within Cloudflare Worker request size limits.
- Strictly 1 room image at a time (uploading a new image replaces the current room preview and clears the previous staged result).

### 3.3 Cloudflare Worker Endpoint (`api/stage-room.js`, routed in `worker/index.js`)
- **Route:** `POST /api/stage-room` (plus `GET /api/stage-room` returning `{ used, limit: 5, remaining }` from the signed cookie so the UI stays synced with the server quota).
- **Secrets:** Reads `OPENROUTER_API_KEY` from `req.env.OPENROUTER_API_KEY ?? process.env.OPENROUTER_API_KEY` (and optional `OPENROUTER_IMAGE_MODEL`, defaulting to `google/gemini-2.5-flash-image`). Never exposed to the browser.
- **Quota cookie (`lecrin_stage_quota`):**
  - Payload: `<count>.<hmacHex>` signed with HMAC-SHA256 using Web Crypto (`crypto.subtle`) keyed from `OPENROUTER_API_KEY` (namespaced with a constant domain salt).
  - Tampered/invalid cookies are rejected or treated conservatively; when `count >= 5`, responds `429 Too Many Requests` with `{ error: 'You have reached the limit of 5 room stagings.', used: 5, limit: 5, remaining: 0 }`.
  - On successful generation, increments `count` and returns `Set-Cookie: lecrin_stage_quota=<next>.<sig>; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000` (+ `Secure` on HTTPS).
- **Validation & Security:**
  - Validates `roomImage.base64` (non-empty, max ~6 MB base64) and `roomImage.mimeType` (`image/jpeg`, `image/png`, `image/webp`).
  - Validates `products` array: 1 to 3 items, each with `name` and an `imageUrl` whose origin is strictly `static.wixstatic.com` (prevents SSRF).
  - Fetches each product image server-side, converts to base64 data URLs, and sends a multimodal chat completion request to OpenRouter (`openrouter.ai/api/v1/chat/completions`) targeting `google/gemini-2.5-flash-image` with `modalities: ['image', 'text']`.
  - Prompt instructs Gemini to place the 1–3 antique items naturally into the uploaded room photo with realistic scale, perspective, lighting, and shadows while preserving the room's architecture and existing decor.
  - Returns `{ imageBase64, mimeType, used, limit: 5, remaining }`.

### 3.4 UI & Styling (`src/pages/StageProductsPage.jsx` & `src/pages/StageProductsPage.css`)
- Follows the exact issue #436 top-to-bottom layout in Warm Stone (`--color-surface`) editorial cards with invariant dark tile ink (`--color-tile-*`) and gold top borders:
  1. **Page heading** (`<h2>Stage a Room</h2>` — preserving single `<h1>` in header) + remaining generations badge (`X of 5 generations remaining`).
  2. **Instructions card:** Clear 3-step guide explaining how to save products, select up to 3, upload 1 room photo, and click `"Add products"` (with membership preview note when 5/5 used).
  3. **Saved Products selector:** List/grid of saved items with thumbnail, title, price, checkbox (disabled once 3 are checked unless already selected), and remove button. Empty state links back to Shop collection (`/#products`).
  4. **Upload Room Photo section:** Single-file image input (`image/jpeg,image/png,image/webp`) with clear replace/remove controls.
  5. **Room Image Preview & `'Add products'` CTA:** Displays the uploaded room image; once loaded (and 1–3 products checked and quota remaining), enables the **`Add products`** button (shows loading spinner/message while Gemini generates).
  6. **Staged Result section:** Displays the Gemini-generated staged room image below, with a toggle/comparison against the original room and a `"Download staged room"` button.

## 4. Verification Plan
- **Unit tests:** `src/utils/roomStaging.test.js` (saved-item storage, max-3 selection, quota clamping), `tests/stageRoom.test.js` (HMAC cookie signing/verification, SSRF host allowlist, max-3 validation, 429 at 5/5, mocked Gemini image response), `tests/worker.test.js` (route dispatch for `/api/stage-room`).
- **Component tests:** `src/pages/StageProductsPage.test.jsx` (instructions, saved products max-3 checkbox cap, room upload preview, `'Add products'` call + rendered staged image, 5-generation limit lockout), `src/components/ProductCard.test.jsx` & `src/components/ProductPage.test.jsx` (`'Save item'` toggle), `src/App.test.jsx` (`Stage a Room` link → `/stage-products`), `tests/brand-theme.test.js` (Warm Stone tokens).
- **E2E tests:** `e2e/stage-products.spec.ts` (save item from product page → navigate via `'Stage a Room'` → verify saved item appears, max-3 enforcement, mocked `/api/stage-room` response renders staged image, single `<h1>`).
- **CI Gates:** Full Vitest, `npm run lint`, `npm run typecheck`, `npm run build`, MegaLinter rules (StandardJS, Stylelint, Lychee).
