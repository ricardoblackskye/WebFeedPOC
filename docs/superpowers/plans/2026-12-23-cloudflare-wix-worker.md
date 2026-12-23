# Cloudflare Worker Entrypoint & Wix Cart/Checkout API Implementation Plan (#414)

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` (recommended) or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Cloudflare Module Worker entrypoint (`worker/index.js` + `worker/vercelAdapter.js`) and update `wrangler.jsonc` so `/api/wix-auth`, `/api/wix-cart`, `/api/wix-checkout`, and `/api/testapi` run on Cloudflare Workers while keeping 100% Vercel compatibility intact and unlocking Cloudflare Runtime Secrets (`has_modules: true`).

**Architecture:** Use a thin, stateless Fetch ↔ Vercel `(req, res)` adapter (`worker/vercelAdapter.js`) invoked by `worker/index.js` for `/api/*` routes (routed ahead of SPA static assets via `assets.run_worker_first: ["/api/*"]`). Attach Cloudflare's request-scoped `env` onto `req.env` and add minimal `req.env?.VAR ?? process.env.VAR` fallbacks in `api/wix-auth.js`, `api/wix-cart.js`, and `api/wix-checkout.js` so zero global state is mutated and Vercel behavior is unchanged.

**Tech Stack:** Cloudflare Workers (Module Worker, `nodejs_compat`), Wrangler (`wrangler.jsonc`), existing `@wix/sdk` / `@wix/ecom` / `@wix/stores` / `@wix/redirects` handlers in `api/*.js`, Vitest, ESLint, TypeScript (`tsc --noEmit`), MegaLinter (`standard`, `lychee`).

**Design Spec:** `docs/superpowers/specs/2026-12-23-cloudflare-wix-worker-design.md`

---

### Repo Guardrails (Read Before Every Task)
- **Windows shell:** PowerShell 5.1 — use `;` and `if ($LASTEXITCODE -eq 0)` (never `&&`/`||`).
- **Git & full Vitest sandbox:** Run `git`, full `npx vitest run`, and `npx wrangler deploy --dry-run` with `BypassSandbox: true` (`git` is not on sandbox PATH; `tests/yamlLinting.test.ts` times out in sandbox; `wrangler` needs npm/esbuild access).
- **StandardJS (`standard`) & ESLint (`eslint .`) on `worker/index.js`, `worker/vercelAdapter.js`, `tests/worker.test.js`:**
  - These files are NOT excluded from StandardJS or ESLint!
  - Strictly use: 2-space indent, single quotes (double only if string contains `'`), NO semicolons, space before function parens (`function foo ()`, `async fetch (request, env)`), NO unused vars, single trailing LF with 0 trailing blank lines at EOF.
- **No secrets in git:** Never put real `WIX_CLIENT_ID` values in `wrangler.jsonc`, source files, or tests (use dummy placeholders like `'test-wix-client-id'` in tests).
- **No module-level mutable request state:** Keep `worker/index.js` and `worker/vercelAdapter.js` 100% stateless across requests (Cloudflare Workers reuse isolates across requests).
- **No new npm packages:** Keep `package.json` and `package-lock.json` untouched to avoid transitive OSV/Grype findings.
- **Husky pre-commit:** Every `git commit` runs `npm run lint` (`eslint .`) and `npm run typecheck` (`tsc --noEmit`).

---

## Task 1: Wrangler Configuration (`wrangler.jsonc`) & Config Contract Tests (`tests/worker.test.js`)

**Files:**
- Modify: `wrangler.jsonc`
- Create: `tests/worker.test.js`

- [ ] **Step 1: Write failing Wrangler config tests in `tests/worker.test.js`**

Create `tests/worker.test.js` (strict StandardJS style — 2 spaces, single quotes, no semicolons, space before function parens, 0 trailing blank lines at EOF):

```js
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

function loadWranglerConfig () {
  const raw = readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8')
  const withoutComments = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
  return JSON.parse(withoutComments)
}

describe('Cloudflare Wrangler configuration (#414)', () => {
  it('configures Module Worker entrypoint with nodejs_compat and ASSETS binding', () => {
    const config = loadWranglerConfig()
    expect(config.name).toBe('webfeedpoc')
    expect(config.main).toBe('worker/index.js')
    expect(config.compatibility_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(config.compatibility_flags).toContain('nodejs_compat')
    expect(config.assets).toEqual(expect.objectContaining({
      directory: './dist',
      binding: 'ASSETS',
      not_found_handling: 'single-page-application',
      run_worker_first: ['/api/*']
    }))
  })

  it('enables both Workers logs and traces observability', () => {
    const config = loadWranglerConfig()
    expect(config.observability?.enabled).toBe(true)
    expect(config.observability?.logs?.enabled).toBe(true)
    expect(config.observability?.traces?.enabled).toBe(true)
  })

  it('sets non-secret WIX_SITE_URL in vars and never stores WIX_CLIENT_ID in config', () => {
    const config = loadWranglerConfig()
    expect(config.vars?.WIX_SITE_URL).toBe('https://www.lecrinmaison.co.uk')
    expect(config.vars?.WIX_CLIENT_ID).toBeUndefined()
  })
})
```

- [ ] **Step 2: Run test to verify it fails (TDD RED)**

Run: `npx vitest run tests/worker.test.js`
Expected: FAIL — `wrangler.jsonc` has no `main`, no `compatibility_flags`, no `assets.binding`, no `run_worker_first`, no `vars.WIX_SITE_URL`, and trailing commas break strict JSON parse if not cleaned.

- [ ] **Step 3: Update `wrangler.jsonc`**

Write valid JSONC (also valid strict JSON, zero trailing commas) to `wrangler.jsonc`:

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

- [ ] **Step 4: Run test to verify it passes (TDD GREEN)**

Run: `npx vitest run tests/worker.test.js`
Expected: PASS (3/3 tests).

- [ ] **Step 5: Commit Task 1**

Run (`BypassSandbox: true`):
```powershell
git add wrangler.jsonc tests/worker.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "chore(cloudflare): configure Worker main, nodejs_compat, and /api/* routing (#414)" }
```

---

## Task 2: Fetch ↔ Vercel Adapter (`worker/vercelAdapter.js`) & Unit Tests

**Files:**
- Create: `worker/vercelAdapter.js`
- Modify: `tests/worker.test.js`

- [ ] **Step 1: Add failing adapter tests to `tests/worker.test.js` (TDD RED)**

Add tests covering:
- `parseCookies`: parses multiple cookies, preserves `=` inside JWT/base64 values, URI-decodes values safely, handles missing/empty header.
- `invokeVercelHandler`:
  - Lowercases `req.headers` (e.g. `X-Wix-Tokens` → `req.headers['x-wix-tokens']`).
  - Parses `req.cookies`, `req.query` (merged with `extraQuery` where explicit query string wins), `req.url` (`pathname + search`), and attaches `req.env`.
  - Parses valid JSON body on POST/PUT/DELETE; defaults `req.body` to `{}` when body is empty or method is GET.
  - Returns `400` JSON `{ error: 'Invalid JSON request body' }` when request body contains invalid JSON (does not crash with 500).
  - Preserves array `Set-Cookie` headers as separate `Set-Cookie` entries via `headers.getSetCookie()` (never comma-joined).
  - Catches unexpected synchronous/async handler errors and returns `500` JSON `{ error: 'Internal server error' }` while logging structured JSON via `console.error`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/worker.test.js`
Expected: FAIL — `worker/vercelAdapter.js` does not exist yet.

- [ ] **Step 3: Implement `worker/vercelAdapter.js`**

Create `worker/vercelAdapter.js` in strict StandardJS style:

```js
class InvalidJsonError extends Error {
  constructor (message) {
    super(message)
    this.name = 'InvalidJsonError'
  }
}

export function parseCookies (cookieHeader) {
  const cookies = {}
  if (!cookieHeader) {
    return cookies
  }

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue

    const name = trimmed.slice(0, eqIndex).trim()
    const rawValue = trimmed.slice(eqIndex + 1).trim()
    if (!name) continue

    try {
      cookies[name] = decodeURIComponent(rawValue)
    } catch {
      cookies[name] = rawValue
    }
  }

  return cookies
}

async function parseBody (request) {
  const method = request.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD') {
    return {}
  }

  const rawText = await request.text()
  if (!rawText || !rawText.trim()) {
    return {}
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase()
  if (contentType.includes('application/json') || rawText.trim().startsWith('{') || rawText.trim().startsWith('[')) {
    try {
      return JSON.parse(rawText)
    } catch {
      throw new InvalidJsonError('Invalid JSON request body')
    }
  }

  return rawText
}

export async function createVercelRequest (request, env = {}, extraQuery = {}) {
  const url = new URL(request.url)
  const headers = {}
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value
  })

  const query = { ...extraQuery }
  for (const [key, value] of url.searchParams.entries()) {
    query[key] = value
  }

  const body = await parseBody(request)

  return {
    method: request.method.toUpperCase(),
    url: `${url.pathname}${url.search}`,
    headers,
    cookies: parseCookies(headers.cookie),
    query,
    body,
    env
  }
}

export function createVercelResponse () {
  let statusCode = 200
  const headers = new Headers()
  let responseBody = null

  const res = {
    status (code) {
      statusCode = code
      return res
    },
    setHeader (name, value) {
      if (Array.isArray(value)) {
        headers.delete(name)
        for (const item of value) {
          headers.append(name, String(item))
        }
      } else {
        headers.set(name, String(value))
      }
      return res
    },
    getHeader (name) {
      return headers.get(name)
    },
    json (payload) {
      if (!headers.has('content-type')) {
        headers.set('content-type', 'application/json; charset=utf-8')
      }
      responseBody = JSON.stringify(payload)
      return res
    },
    send (payload) {
      if (payload === null || payload === undefined) {
        responseBody = null
      } else if (typeof payload === 'object') {
        return res.json(payload)
      } else {
        responseBody = String(payload)
      }
      return res
    },
    end (payload) {
      if (payload !== undefined) {
        responseBody = typeof payload === 'string' ? payload : String(payload)
      }
      return res
    },
    toResponse () {
      return new Response(responseBody, {
        status: statusCode,
        headers
      })
    }
  }

  return res
}

export async function invokeVercelHandler (handler, request, env = {}, extraQuery = {}) {
  try {
    const req = await createVercelRequest(request, env, extraQuery)
    const res = createVercelResponse()
    await handler(req, res)
    return res.toResponse()
  } catch (error) {
    if (error instanceof InvalidJsonError) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8' }
      })
    }

    const url = new URL(request.url)
    console.error(JSON.stringify({
      event: 'api_unhandled_error',
      method: request.method,
      path: url.pathname,
      error: error instanceof Error ? error.message : String(error)
    }))

    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' }
    })
  }
}
```

- [ ] **Step 4: Run test to verify it passes (TDD GREEN)**

Run: `npx vitest run tests/worker.test.js`
Expected: ALL PASS.

- [ ] **Step 5: Commit Task 2**

Run (`BypassSandbox: true`):
```powershell
git add worker/vercelAdapter.js tests/worker.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(worker): add stateless Fetch-to-Vercel request/response adapter (#414)" }
```

---

## Task 3: Request-Scoped `req.env` Fallback & Safe Body Access in Wix API Handlers

**Files:**
- Modify: `api/wix-auth.js`
- Modify: `api/wix-cart.js`
- Modify: `api/wix-checkout.js`
- Modify: `tests/worker.test.js`

- [ ] **Step 1: Add failing handler tests in `tests/worker.test.js` (TDD RED)**

Mock `@wix/sdk`, `@wix/ecom`, `@wix/stores`, and `@wix/redirects` with `vi.mock(...)` and verify:
- `api/wix-auth.js`:
  - Uses `req.env.WIX_CLIENT_ID` when `process.env.WIX_CLIENT_ID` is unset (Cloudflare path).
  - Handles empty `req.body` (`undefined` or `{}`) without throwing `TypeError`.
  - Sets two separate `Set-Cookie` headers (`wix_visitor_token` and `wix_refresh_token`) and returns `200` JSON with `{ success: true, tokens, expiresAt }`.
  - Falls back to `process.env.WIX_CLIENT_ID` when `req.env` is absent (Vercel compatibility preserved).
- `api/wix-cart.js`:
  - Uses `req.env.WIX_CLIENT_ID` and `req.env.VITE_WIX_STORES_APP_ID` when provided.
  - Handles missing `req.body` cleanly (`400` validation error instead of `500 TypeError`).
- `api/wix-checkout.js`:
  - Uses `req.env.WIX_CLIENT_ID` and `req.env.WIX_SITE_URL` for `createRedirectSession` callbacks (`thankYouPageUrl: 'https://www.lecrinmaison.co.uk/order-confirmation'`, etc.).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/worker.test.js`
Expected: FAIL — `api/wix-*.js` only read `process.env`, not `req.env`, and `api/wix-auth.js` throws if `req.body` is undefined.

- [ ] **Step 3: Apply minimal Vercel-safe updates to `api/wix-auth.js`, `api/wix-cart.js`, `api/wix-checkout.js`**

1. **`api/wix-auth.js`:**
   - `const clientId = req.env?.WIX_CLIENT_ID ?? process.env.WIX_CLIENT_ID`
   - Update missing-config `details`: `'WIX_CLIENT_ID environment variable not set. Set WIX_CLIENT_ID in your deployment runtime environment (without VITE_ prefix)'`
   - `tokens: req.body?.tokens`
2. **`api/wix-cart.js`:**
   - Update `createWixClient(tokens, env)` to read `const clientId = env?.WIX_CLIENT_ID ?? process.env.WIX_CLIENT_ID` and update error text similarly.
   - Pass `req.env` into `createWixClient(tokens, req.env)`.
   - Guard `const body = req.body || {}` in `'add'`/`'POST'`, `'update'`/`'PUT'`, and `'remove'`/`'DELETE'` branches.
   - Use `appId: req.env?.VITE_WIX_STORES_APP_ID ?? process.env.VITE_WIX_STORES_APP_ID ?? '1380b703-ce81-ff05-f115-39571d94dfcd'`.
3. **`api/wix-checkout.js`:**
   - Update `createWixClient(tokens, env)` to read `const clientId = env?.WIX_CLIENT_ID ?? process.env.WIX_CLIENT_ID` and update error text similarly.
   - Pass `req.env` into `createWixClient(tokens, req.env)`.
   - In `handlePost`: `const siteUrl = req.env?.WIX_SITE_URL ?? process.env.WIX_SITE_URL ?? ''`.

- [ ] **Step 4: Run test to verify it passes (TDD GREEN)**

Run: `npx vitest run tests/worker.test.js`
Expected: ALL PASS.

- [ ] **Step 5: Commit Task 3**

Run (`BypassSandbox: true`):
```powershell
git add api/wix-auth.js api/wix-cart.js api/wix-checkout.js tests/worker.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(api): support request-scoped env alongside process.env in Wix handlers (#414)" }
```

---

## Task 4: Cloudflare Worker Entrypoint (`worker/index.js`), Routing Tests & Full Verification

**Files:**
- Create: `worker/index.js`
- Modify: `tests/worker.test.js`

- [ ] **Step 1: Add failing Worker routing tests to `tests/worker.test.js` (TDD RED)**

Add tests importing `worker` from `../worker/index.js` and testing `worker.fetch(request, env)`:
- `GET /api/testapi` → `200` JSON `{ success: true, message: 'TestAPI is working', ... }`; `POST /api/testapi` → `405`
- `POST /api/wix-auth` → `200` JSON with tokens and 2 `Set-Cookie` headers; missing `WIX_CLIENT_ID` → `500` JSON
- `GET /api/wix-cart?action=get` → `200` JSON with cart (passes `X-Wix-Tokens` header or `Cookie` header)
- `POST /api/wix-cart/add` → maps sub-path to `action: 'add'` and calls `addToCurrentCart`
- `DELETE /api/wix-cart/clear` → maps sub-path to `action: 'remove', clear: 'true'` and calls `deleteCurrentCart`
- `POST /api/wix-checkout` → returns `200` JSON `{ success: true, checkout, checkoutUrl }` with `WIX_SITE_URL` callbacks
- `GET /api/wix-checkout/orders` → maps sub-path to `action: 'orders'` and calls `searchOrders`
- `GET /api/unknown` → `404` JSON `{ error: 'Not found' }` (never calls `env.ASSETS.fetch`)
- `GET /about` → delegates to `env.ASSETS.fetch(request)` and returns its response
- Structured JSON observability log emitted on `/api/*` requests with `{ event: 'api_request', method, path, status, durationMs }` and does NOT log `WIX_CLIENT_ID`, cookies, or `X-Wix-Tokens`!

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/worker.test.js`
Expected: FAIL — `worker/index.js` does not exist yet.

- [ ] **Step 3: Implement `worker/index.js`**

Create `worker/index.js` in strict StandardJS style:

```js
import wixAuthHandler from '../api/wix-auth.js'
import wixCartHandler from '../api/wix-cart.js'
import wixCheckoutHandler from '../api/wix-checkout.js'
import testApiHandler from '../api/testapi.js'
import { invokeVercelHandler } from './vercelAdapter.js'

function normalizePath (pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }
  return pathname
}

function matchApiRoute (pathname) {
  const path = normalizePath(pathname)

  if (path === '/api/wix-auth') {
    return { handler: wixAuthHandler, extraQuery: {} }
  }

  if (path === '/api/wix-cart') {
    return { handler: wixCartHandler, extraQuery: {} }
  }

  if (path === '/api/wix-cart/add') {
    return { handler: wixCartHandler, extraQuery: { action: 'add' } }
  }

  if (path === '/api/wix-cart/update') {
    return { handler: wixCartHandler, extraQuery: { action: 'update' } }
  }

  if (path === '/api/wix-cart/remove') {
    return { handler: wixCartHandler, extraQuery: { action: 'remove' } }
  }

  if (path === '/api/wix-cart/clear') {
    return { handler: wixCartHandler, extraQuery: { action: 'remove', clear: 'true' } }
  }

  if (path === '/api/wix-checkout' || path === '/api/wix-checkout/order') {
    return { handler: wixCheckoutHandler, extraQuery: {} }
  }

  if (path === '/api/wix-checkout/orders') {
    return { handler: wixCheckoutHandler, extraQuery: { action: 'orders' } }
  }

  if (path === '/api/testapi') {
    return { handler: testApiHandler, extraQuery: {} }
  }

  return null
}

export default {
  async fetch (request, env) {
    const url = new URL(request.url)
    const normalizedPath = normalizePath(url.pathname)

    if (normalizedPath === '/api' || normalizedPath.startsWith('/api/')) {
      const startedAt = Date.now()
      const route = matchApiRoute(normalizedPath)

      const response = route
        ? await invokeVercelHandler(route.handler, request, env, route.extraQuery)
        : new Response(JSON.stringify({ error: 'Not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json; charset=utf-8' }
        })

      console.log(JSON.stringify({
        event: 'api_request',
        method: request.method,
        path: normalizedPath,
        status: response.status,
        durationMs: Date.now() - startedAt
      }))

      return response
    }

    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request)
    }

    return new Response('Not Found', { status: 404 })
  }
}
```

- [ ] **Step 4: Run tests and full verification suite (TDD GREEN)**

Run:
1. `npx vitest run tests/worker.test.js`
2. Full `npx vitest run` (`BypassSandbox: true`) — all 36 test files pass
3. `npm run lint` (`eslint .`) & `npm run typecheck` (`tsc --noEmit`) — 0 errors/warnings
4. `npm run build` — builds `dist/` cleanly
5. `npx wrangler deploy --dry-run` (`BypassSandbox: true`) — confirms Wrangler parses `wrangler.jsonc` and bundles `worker/index.js` + `@wix/sdk` cleanly with zero errors!
6. StandardJS check on `worker/index.js`, `worker/vercelAdapter.js`, and `tests/worker.test.js` (2 spaces, single quotes, no semicolons, space before function parens, 0 trailing blank lines at EOF).

- [ ] **Step 5: Commit Task 4**

Run (`BypassSandbox: true`):
```powershell
git add worker/index.js tests/worker.test.js; if ($LASTEXITCODE -eq 0) { git commit -m "feat(worker): add Cloudflare Worker entrypoint routing /api/* to Wix handlers (#414)" }
```
