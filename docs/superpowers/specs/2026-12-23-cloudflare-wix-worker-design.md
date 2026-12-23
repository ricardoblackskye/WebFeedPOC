# Issue #414 Design Spec: Cloudflare Worker Entrypoint & Wix Cart/Checkout API

**Issue:** `ricardoblackskye/WebFeedPOC#414` — *Add Wix Cart & Checkout (for CloudFlare deployment)*
**Branch:** `feat/cloudflare-wix-api-414` (branched from `origin/main` @ `e638f0e`)
**Date:** 2026-12-23

## 1. Problem & Goal

Currently, `wrangler.jsonc` deploys `webfeedpoc` to Cloudflare Workers as a **static-assets-only** deployment (no `"main"` script). As a result:
1. Requests to `/api/wix-auth`, `/api/wix-cart`, and `/api/wix-checkout` fall through to `index.html` via `not_found_handling: "single-page-application"`, forcing the cart into local-storage fallback mode (`"Note: Your cart is stored locally. Wix checkout requires backend configuration."`).
2. Cloudflare blocks adding Runtime Variables & Secrets until the Worker has a script (`has_modules: true`).

### Goal & Confirmed Requirements
Replicate the existing Vercel production `/api/*` functionality on Cloudflare Workers using a **Thin Fetch ↔ Vercel Adapter** (`worker/index.js` + `worker/vercelAdapter.js`) that wraps the existing `api/*.js` handlers without duplicating Wix SDK logic or breaking Vercel compatibility:
- Route `/api/wix-auth`, `/api/wix-cart` (+ sub-paths), `/api/wix-checkout` (+ sub-paths), and `/api/testapi` through the Cloudflare Worker.
- Serve static assets and SPA routes at zero Worker invocation cost using `assets.run_worker_first: ["/api/*"]` and `assets.binding: "ASSETS"`.
- Store non-secret `WIX_SITE_URL: "https://www.lecrinmaison.co.uk"` in `wrangler.jsonc` `"vars"`, while keeping `WIX_CLIENT_ID` strictly as a Cloudflare Runtime Secret (never in version control).
- Enable full Cloudflare Workers observability (structured JSON logs + traces) and `nodejs_compat`.

---

## 2. Architecture

```text
Browser Request
  │
  ├─ Non-/api/* (static files + SPA routes)
  │    └─ Cloudflare Static Assets (./dist, SPA fallback → index.html, zero Worker cost)
  │
  └─ /api/*  (matched by assets.run_worker_first: ["/api/*"])
       └─ Cloudflare Worker (worker/index.js)
            ├─ /api/wix-auth            ──▶ vercelAdapter ──▶ api/wix-auth.js
            ├─ /api/wix-cart(/*)        ──▶ vercelAdapter ──▶ api/wix-cart.js
            ├─ /api/wix-checkout(/*)    ──▶ vercelAdapter ──▶ api/wix-checkout.js
            ├─ /api/testapi             ──▶ vercelAdapter ──▶ api/testapi.js
            └─ unknown /api/*           ──▶ 404 JSON { error: "Not found" }
```

### 2.1 Wrangler Configuration (`wrangler.jsonc`)
```jsonc
{
  "name": "webfeedpoc",
  "main": "worker/index.js",
  "compatibility_date": "2026-12-23",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "vars": {
    "WIX_SITE_URL": "https://www.lecrinmaison.co.uk"
  },
  "observability": {
    "enabled": true,
    "logs": {
      "enabled": true,
      "head_sampling_rate": 1
    },
    "traces": {
      "enabled": true,
      "head_sampling_rate": 0.1
    }
  },
  "previews": {}
}
```
Key configuration choices verified against Cloudflare documentation:
- `"main": "worker/index.js"`: converts the deployment from static-assets-only to a Module Worker (`has_modules: true`), unlocking Cloudflare Runtime Secrets (`WIX_CLIENT_ID`).
- `"compatibility_flags": ["nodejs_compat"]`: provides Node built-ins for `@wix/sdk` and auto-populates `process.env` (enabled by default for `compatibility_date >= 2025-04-01`).
- `"run_worker_first": ["/api/*"]`: guarantees `/api/*` requests invoke the Worker rather than being intercepted by `not_found_handling: "single-page-application"`.
- `"binding": "ASSETS"`: lets the Worker delegate any non-API request to `env.ASSETS.fetch(request)`.
- `"vars"` holds ONLY non-secret `WIX_SITE_URL`; `WIX_CLIENT_ID` is never stored in `wrangler.jsonc` or source code.
- `"observability"` explicitly enables both `logs` (`head_sampling_rate: 1`) and `traces` (`head_sampling_rate: 0.1`).

### 2.2 Fetch ↔ Vercel Adapter (`worker/vercelAdapter.js`)
Pure, stateless request/response adapter (zero module-level mutable state, StandardJS compliant):
1. **Request conversion (`createVercelRequest(request, env, extraQuery)`):**
   - `method`: `request.method`
   - `url`: `url.pathname + url.search` (preserves `req.url.includes('/orders')` in `api/wix-checkout.js`)
   - `headers`: lowercased plain object from `request.headers` (preserves `req.headers['x-wix-tokens']`)
   - `cookies`: parsed from `request.headers.get('cookie')` via `parseCookies()` — splits on `;`, splits first `=` only (preserving `=` padding in JWT/base64 tokens), safely `decodeURIComponent`s values, ignores malformed pairs
   - `query`: plain object from `url.searchParams` merged with optional `extraQuery` (explicit query params take precedence over sub-path fallbacks)
   - `body`:
     - For `GET` and `HEAD`: `{}`
     - For `POST` / `PUT` / `PATCH` / `DELETE`: read text only when body is non-empty; if empty/whitespace, `{}`; if `content-type` includes `application/json` (or looks like JSON), `JSON.parse()` inside `try/catch` — invalid JSON throws a typed `InvalidJsonError` so the adapter returns `400 { error: 'Invalid JSON request body' }` instead of crashing with `500`
   - `env`: attaches Cloudflare's request-scoped `env` directly on `req.env` (avoids mutating global `process.env` across concurrent Worker requests)
2. **Response capture (`createVercelResponse()`):**
   - Tracks `statusCode` (default `200`), Web `Headers` instance, response `body`, and `ended` flag
   - `res.status(code)` — sets `statusCode` and returns `res` (chainable)
   - `res.setHeader(name, value)` — if `Array.isArray(value)` (critical for `Set-Cookie` in `api/wix-auth.js`), clears any existing header of that name and calls `headers.append(name, String(item))` for each entry so multiple cookies are never comma-joined; otherwise calls `headers.set(name, String(value))`; returns `res`
   - `res.getHeader(name)` — returns `headers.get(name)`
   - `res.json(payload)` — sets `Content-Type: application/json; charset=utf-8` (unless already set), serializes `JSON.stringify(payload)`, marks `ended = true`, returns `res`
   - `res.send(payload)` — handles string, object (as JSON), `null`/`undefined` (empty), marks `ended = true`, returns `res`
   - `res.end(payload)` — optional final payload, marks `ended = true`, returns `res`
   - `toResponse()` — returns `new Response(body, { status: statusCode, headers })`
3. **`invokeVercelHandler(handler, request, env, extraQuery)`:**
   - Wraps request parsing, `await handler(req, res)`, and response conversion.
   - Catches `InvalidJsonError` → `400` JSON response.
   - Catches unexpected uncaught exceptions → logs structured error JSON (`event: 'api_unhandled_error'`, never logging headers/cookies/tokens/secrets) and returns `500` JSON `{ error: 'Internal server error' }`.

### 2.3 Worker Entrypoint (`worker/index.js`)
Module Worker (`export default { async fetch (request, env) { ... } }`, StandardJS compliant):
- Parses `new URL(request.url)`.
- Matches routes (normalizing trailing slashes on API routes):
  - `/api/wix-auth` → `wixAuthHandler`
  - `/api/wix-cart` → `wixCartHandler`
  - `/api/wix-cart/add` | `/api/wix-cart/update` | `/api/wix-cart/remove` → `wixCartHandler` with fallback `extraQuery: { action }`
  - `/api/wix-cart/clear` → `wixCartHandler` with fallback `extraQuery: { action: 'remove', clear: 'true' }`
  - `/api/wix-checkout` | `/api/wix-checkout/order` → `wixCheckoutHandler`
  - `/api/wix-checkout/orders` → `wixCheckoutHandler` with fallback `extraQuery: { action: 'orders' }`
  - `/api/testapi` → `testApiHandler`
  - Any other `/api` or `/api/*` → `404` JSON `{ error: 'Not found' }`
- Emits structured JSON log for every `/api/*` request:
  `console.log(JSON.stringify({ event: 'api_request', method: request.method, path: url.pathname, status: response.status, durationMs }))`
  (strictly omits query tokens, headers, cookies, request bodies, and secret values).
- For any non-`/api/*` request: if `env?.ASSETS?.fetch`, returns `await env.ASSETS.fetch(request)`; otherwise returns `new Response('Not Found', { status: 404 })`.

### 2.4 Minimal Vercel-Safe Updates to `api/*.js`
Keep `api/wix-auth.js`, `api/wix-cart.js`, and `api/wix-checkout.js` 100% compatible with Vercel while supporting request-scoped `req.env`:
- **`api/wix-auth.js`:**
  - `const clientId = req.env?.WIX_CLIENT_ID ?? process.env.WIX_CLIENT_ID`
  - Safe body access: `tokens: req.body?.tokens` (prevents `TypeError` on empty POST bodies)
  - Update missing-config details message to reference both Vercel and Cloudflare (`'WIX_CLIENT_ID environment variable not set. Set WIX_CLIENT_ID in your deployment runtime environment (without VITE_ prefix)'`).
- **`api/wix-cart.js`:**
  - `createWixClient(tokens, env)` reads `env?.WIX_CLIENT_ID ?? process.env.WIX_CLIENT_ID`
  - `appId: req.env?.VITE_WIX_STORES_APP_ID ?? process.env.VITE_WIX_STORES_APP_ID ?? '1380b703-ce81-ff05-f115-39571d94dfcd'`
  - Safe body access (`req.body || {}`) so missing body on POST/PUT/DELETE returns `400` validation error cleanly instead of `500 TypeError`.
- **`api/wix-checkout.js`:**
  - `createWixClient(tokens, env)` reads `env?.WIX_CLIENT_ID ?? process.env.WIX_CLIENT_ID`
  - `const siteUrl = req.env?.WIX_SITE_URL ?? process.env.WIX_SITE_URL ?? ''`
- **`api/testapi.js`:** No changes needed — already pure `(req, res)`.
- **`api/wix-webhook.js`:** Intentionally NOT routed in the Cloudflare Worker (Vercel deploy-hook specific with module-level rate limiting).

---

## 3. Linting, Types & CI Compatibility

- **`worker/index.js`, `worker/vercelAdapter.js`, `tests/worker.test.js`:** Written in strict StandardJS (2 spaces, single quotes, no semicolons, space before function parens, 0 trailing blank lines at EOF) and ESLint-clean (no unused vars, standard Web globals only).
- **No new npm dependencies:** Avoids bloating `package-lock.json` or introducing transitive `osv-scanner` / `grype` vulnerabilities. Wrangler bundling is validated with `npx wrangler deploy --dry-run`.
- **No secrets in repo:** `WIX_CLIENT_ID` is never added to `wrangler.jsonc` or tests (tests use dummy values like `'test-wix-client-id'`).

---

## 4. Testing & Verification Plan

1. **Unit tests (`tests/worker.test.js`):**
   - `wrangler.jsonc` config contract assertions (main, `nodejs_compat`, `assets` binding/directory/SPA/`run_worker_first`, `vars.WIX_SITE_URL`, `observability.logs` & `traces`, zero secrets).
   - `parseCookies` and `vercelAdapter` unit tests (lowercased headers, multi-cookie `Set-Cookie` array via `headers.getSetCookie()`, JSON parsing, empty body, malformed JSON `400`, query params, unhandled error `500`).
   - Worker routing tests with mocked `@wix/sdk` / `@wix/ecom` / `@wix/stores` / `@wix/redirects`:
     - `GET /api/testapi` → `200` JSON; `POST /api/testapi` → `405`
     - `POST /api/wix-auth` → `200` JSON + two separate `Set-Cookie` headers; missing `WIX_CLIENT_ID` → `500` JSON; `GET /api/wix-auth` → `405`
     - `GET /api/wix-cart?action=get`, `POST /api/wix-cart?action=add`, `POST /api/wix-cart/add`, `PUT /api/wix-cart?action=update`, `DELETE /api/wix-cart/clear` → expected Wix SDK calls and responses, forwarding `X-Wix-Tokens` header or `Cookie` tokens
     - `POST /api/wix-checkout` (including `WIX_SITE_URL` callbacks), `GET /api/wix-checkout?id=...`, `GET /api/wix-checkout?orderId=...`, `GET /api/wix-checkout/orders` → expected Wix SDK calls and responses
     - `GET /api/does-not-exist` → `404` JSON `{ error: 'Not found' }`
     - `GET /about` → delegates to `env.ASSETS.fetch(request)`
2. **Full repo checks:**
   - `npx vitest run` (all 36 test files passing)
   - `npm run lint` (`eslint .`) & `npm run typecheck` (`tsc --noEmit`)
   - `npm run build`
   - `npx wrangler deploy --dry-run` (verifies Wrangler parses `wrangler.jsonc` and bundles `worker/index.js` + `@wix/sdk` cleanly with zero errors!)

---

## 5. Post-Merge Deployment Checklist (Manual / Follow-Up)

Once merged to `main` and deployed by Cloudflare Workers Builds:
1. Verify `webfeedpoc` now shows Runtime Variables & Secrets unlocked (`has_modules: true`).
2. Add `WIX_CLIENT_ID` as an encrypted Runtime Secret on `webfeedpoc` (production + previews as needed).
3. Smoke-test `GET /api/testapi` (`200`) on `https://www.lecrinmaison.co.uk` and verify the live Add to Cart + Checkout flow (confirming the local-mode banner disappears and Wix hosted checkout opens).
