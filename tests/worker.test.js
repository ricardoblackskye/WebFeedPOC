import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parseCookies, createVercelResponse, invokeVercelHandler } from '../worker/vercelAdapter.js'
import worker from '../worker/index.js'
import wixAuthHandler from '../api/wix-auth.js'
import wixCartHandler from '../api/wix-cart.js'
import wixCheckoutHandler from '../api/wix-checkout.js'

const wixMocks = vi.hoisted(() => {
  const generateVisitorTokens = vi.fn()
  const getCurrentCart = vi.fn()
  const addToCurrentCart = vi.fn()
  const updateCurrentCartLineItemQuantity = vi.fn()
  const removeLineItemsFromCurrentCart = vi.fn()
  const deleteCurrentCart = vi.fn()
  const createCheckoutFromCurrentCart = vi.fn()
  const createRedirectSession = vi.fn()
  const getCheckout = vi.fn()
  const getOrder = vi.fn()
  const searchOrders = vi.fn()
  const OAuthStrategy = vi.fn((config) => ({ type: 'oauth', ...config }))
  const createClient = vi.fn(() => ({
    auth: { generateVisitorTokens },
    currentCart: {
      getCurrentCart,
      addToCurrentCart,
      updateCurrentCartLineItemQuantity,
      removeLineItemsFromCurrentCart,
      deleteCurrentCart,
      createCheckoutFromCurrentCart
    },
    checkout: { getCheckout },
    orders: { getOrder, searchOrders },
    redirects: { createRedirectSession }
  }))

  return {
    generateVisitorTokens,
    getCurrentCart,
    addToCurrentCart,
    updateCurrentCartLineItemQuantity,
    removeLineItemsFromCurrentCart,
    deleteCurrentCart,
    createCheckoutFromCurrentCart,
    createRedirectSession,
    getCheckout,
    getOrder,
    searchOrders,
    OAuthStrategy,
    createClient
  }
})

vi.mock('@wix/sdk', () => ({
  createClient: wixMocks.createClient,
  OAuthStrategy: wixMocks.OAuthStrategy
}))

vi.mock('@wix/ecom', () => ({
  currentCart: { name: 'currentCart' },
  checkout: { name: 'checkout' },
  orders: { name: 'orders' }
}))

vi.mock('@wix/stores', () => ({
  products: { name: 'products' }
}))

vi.mock('@wix/redirects', () => ({
  redirects: { name: 'redirects' }
}))

function loadWranglerConfig () {
  const raw = readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8')
  const withoutComments = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,\s*([}\]])/g, '$1')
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
      run_worker_first: ['/api/*', '/stage-products', '/stage-products/*']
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

  it('sets the non-secret content-site client id in vars for the contact form', () => {
    const config = loadWranglerConfig()
    expect(config.vars?.WIX_CONTENT_CLIENT_ID).toBe('99689b25-cbea-4bdd-88b9-75ebfd5dc710')
  })
})

describe('parseCookies', () => {
  it('parses multiple cookies and preserves "=" inside JWT/base64 values', () => {
    const cookieHeader = 'wix_visitor_token=eyJhbGciOi==; wix_refresh_token=abc=def==; theme=dark'
    expect(parseCookies(cookieHeader)).toEqual({
      wix_visitor_token: 'eyJhbGciOi==',
      wix_refresh_token: 'abc=def==',
      theme: 'dark'
    })
  })

  it('URI-decodes values safely and falls back gracefully on malformed percent sequences', () => {
    const cookieHeader = 'encoded=hello%20world%3D1; broken=%E0%A4%A; malformed_no_eq; =missing_name'
    expect(parseCookies(cookieHeader)).toEqual({
      encoded: 'hello world=1',
      broken: '%E0%A4%A'
    })
  })

  it('returns an empty object for missing or empty cookie headers', () => {
    expect(parseCookies(undefined)).toEqual({})
    expect(parseCookies(null)).toEqual({})
    expect(parseCookies('')).toEqual({})
    expect(parseCookies('   ;  ')).toEqual({})
  })
})

describe('invokeVercelHandler', () => {
  it('lowercases req.headers, parses cookies/query/url, merges extraQuery, and attaches req.env', async () => {
    let capturedReq = null
    const handler = async (req, res) => {
      capturedReq = req
      res.status(200).json({ ok: true })
    }

    const request = new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart?action=update&foo=bar', {
      method: 'GET',
      headers: {
        'X-Wix-Tokens': '{"accessToken":{"value":"tok"}}',
        Cookie: 'wix_visitor_token=abc==; pref=en%20GB'
      }
    })
    const env = {
      WIX_CLIENT_ID: 'test-wix-client-id',
      WIX_SITE_URL: 'https://www.lecrinmaison.co.uk'
    }

    const response = await invokeVercelHandler(
      handler,
      request,
      env,
      { action: 'add', fallback: 'yes' }
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
    expect(capturedReq.method).toBe('GET')
    expect(capturedReq.url).toBe('/api/wix-cart?action=update&foo=bar')
    expect(capturedReq.headers['x-wix-tokens']).toBe('{"accessToken":{"value":"tok"}}')
    expect(capturedReq.cookies).toEqual({
      wix_visitor_token: 'abc==',
      pref: 'en GB'
    })
    expect(capturedReq.query).toEqual({
      action: 'update',
      fallback: 'yes',
      foo: 'bar'
    })
    expect(capturedReq.env).toBe(env)
    expect(capturedReq.body).toEqual({})
  })

  it('parses valid JSON bodies on POST, PUT, and DELETE and defaults empty bodies to {}', async () => {
    const received = []
    const handler = async (req, res) => {
      received.push({ method: req.method, body: req.body })
      res.status(200).json({ received: req.body })
    }

    for (const method of ['POST', 'PUT', 'DELETE']) {
      const req = new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, quantity: 2 })
      })
      const res = await invokeVercelHandler(handler, req)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ received: { method, quantity: 2 } })
    }

    const emptyPost = new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '   '
    })
    const emptyRes = await invokeVercelHandler(handler, emptyPost)
    expect(emptyRes.status).toBe(200)
    expect(await emptyRes.json()).toEqual({ received: {} })

    expect(received).toEqual([
      { method: 'POST', body: { method: 'POST', quantity: 2 } },
      { method: 'PUT', body: { method: 'PUT', quantity: 2 } },
      { method: 'DELETE', body: { method: 'DELETE', quantity: 2 } },
      { method: 'POST', body: {} }
    ])
  })

  it('returns 400 JSON on malformed JSON request body instead of 500', async () => {
    const handler = vi.fn()
    const request = new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken":'
    })

    const response = await invokeVercelHandler(handler, request)

    expect(handler).not.toHaveBeenCalled()
    expect(response.status).toBe(400)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({ error: 'Invalid JSON request body' })
  })

  it('preserves array Set-Cookie headers as separate entries without comma-joining', async () => {
    const cookies = [
      'wix_visitor_token=abc==; Path=/; HttpOnly; SameSite=Lax; Expires=Wed, 21 Oct 2026 07:28:00 GMT',
      'wix_refresh_token=def==; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 22 Oct 2026 07:28:00 GMT'
    ]
    const handler = async (req, res) => {
      expect(req.method).toBe('POST')
      res.setHeader('Set-Cookie', cookies)
      res.status(200).json({ success: true })
    }

    const request = new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-auth', {
      method: 'POST'
    })
    const response = await invokeVercelHandler(handler, request)

    expect(response.status).toBe(200)
    expect(response.headers.getSetCookie()).toEqual(cookies)
  })

  it('catches unexpected handler errors, logs structured JSON without secrets, and returns 500', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const handler = async () => {
        throw new Error('Upstream failure')
      }

      const request = new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-checkout?token=secret-query', {
        method: 'POST',
        headers: {
          'X-Wix-Tokens': 'super-secret-header-token',
          Cookie: 'wix_visitor_token=super-secret-cookie'
        }
      })
      const env = { WIX_CLIENT_ID: 'super-secret-client-id' }

      const response = await invokeVercelHandler(handler, request, env)

      expect(response.status).toBe(500)
      expect(response.headers.get('content-type')).toContain('application/json')
      expect(await response.json()).toEqual({ error: 'Internal server error' })

      expect(errorSpy).toHaveBeenCalledTimes(1)
      const loggedRaw = errorSpy.mock.calls[0][0]
      const logged = JSON.parse(loggedRaw)
      expect(logged).toEqual({
        event: 'api_unhandled_error',
        method: 'POST',
        path: '/api/wix-checkout',
        error: 'Upstream failure'
      })
      expect(loggedRaw).not.toContain('super-secret-client-id')
      expect(loggedRaw).not.toContain('super-secret-header-token')
      expect(loggedRaw).not.toContain('super-secret-cookie')
      expect(loggedRaw).not.toContain('secret-query')
    } finally {
      errorSpy.mockRestore()
    }
  })
})

describe('Wix API handlers — request-scoped req.env & safe body access (#414)', () => {
  const originalEnv = {}
  const envKeys = ['WIX_CLIENT_ID', 'VITE_WIX_STORES_APP_ID', 'WIX_SITE_URL', 'WIX_CONTENT_CLIENT_ID']

  beforeEach(() => {
    vi.clearAllMocks()
    for (const key of envKeys) {
      originalEnv[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of envKeys) {
      if (originalEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = originalEnv[key]
      }
    }
  })

  describe('api/wix-auth.js', () => {
    it('reads req.env.WIX_CLIENT_ID when process.env is unset, tolerates empty/missing req.body, and sets two Set-Cookie headers', async () => {
      const mockTokens = {
        accessToken: { value: 'visitor-access-token', expiresAt: 1999999999 },
        refreshToken: { value: 'visitor-refresh-token', role: 'visitor' }
      }
      wixMocks.generateVisitorTokens.mockResolvedValue(mockTokens)

      for (const body of [undefined, {}]) {
        const req = {
          method: 'POST',
          headers: {},
          body,
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }
        const res = createVercelResponse()

        await wixAuthHandler(req, res)
        const response = res.toResponse()
        const payload = await response.json()

        expect(response.status).toBe(200)
        expect(wixMocks.OAuthStrategy).toHaveBeenCalledWith({
          clientId: 'test-wix-client-id',
          tokens: undefined
        })
        expect(payload).toEqual({
          success: true,
          tokens: mockTokens,
          expiresAt: expect.any(Number)
        })

        const setCookies = response.headers.getSetCookie()
        expect(setCookies).toHaveLength(2)
        expect(setCookies[0]).toContain('wix_visitor_token=visitor-access-token')
        expect(setCookies[1]).toContain('wix_refresh_token=visitor-refresh-token')
      }
    })

    it('falls back to process.env.WIX_CLIENT_ID when req.env is absent (Vercel compatibility)', async () => {
      process.env.WIX_CLIENT_ID = 'vercel-process-client-id'
      const mockTokens = {
        accessToken: { value: 'vercel-access-token', expiresAt: 1999999999 },
        refreshToken: { value: 'vercel-refresh-token', role: 'visitor' }
      }
      wixMocks.generateVisitorTokens.mockResolvedValue(mockTokens)

      const req = {
        method: 'POST',
        headers: {},
        body: undefined
      }
      const res = createVercelResponse()

      await wixAuthHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(200)
      expect(wixMocks.OAuthStrategy).toHaveBeenCalledWith({
        clientId: 'vercel-process-client-id',
        tokens: undefined
      })
      expect(await response.json()).toEqual({
        success: true,
        tokens: mockTokens,
        expiresAt: expect.any(Number)
      })
    })
    it('returns generic 500 JSON without leaking env-var names when WIX_CLIENT_ID is missing', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        const authRes = createVercelResponse()
        await wixAuthHandler({ method: 'POST', headers: {}, body: {}, env: {} }, authRes)
        const authResponse = authRes.toResponse()
        const authBody = JSON.stringify(await authResponse.json())
        expect(authResponse.status).toBe(500)
        expect(authBody).toContain('not configured')
        expect(authBody).not.toContain('WIX_CLIENT_ID')
        expect(authBody).not.toContain('VITE_')

        const cartRes = createVercelResponse()
        await wixCartHandler({ method: 'GET', headers: {}, cookies: {}, query: { action: 'get' }, body: {}, env: {} }, cartRes)
        const cartResponse = cartRes.toResponse()
        const cartBody = JSON.stringify(await cartResponse.json())
        expect(cartResponse.status).toBe(500)
        expect(cartBody).toContain('not configured')
        expect(cartBody).not.toContain('WIX_CLIENT_ID')
        expect(cartBody).not.toContain('VITE_')

        const checkoutRes = createVercelResponse()
        await wixCheckoutHandler({ method: 'POST', url: '/api/wix-checkout', headers: {}, cookies: {}, query: {}, body: {}, env: {} }, checkoutRes)
        const checkoutResponse = checkoutRes.toResponse()
        const checkoutBody = JSON.stringify(await checkoutResponse.json())
        expect(checkoutResponse.status).toBe(500)
        expect(checkoutBody).toContain('not configured')
        expect(checkoutBody).not.toContain('WIX_CLIENT_ID')
        expect(checkoutBody).not.toContain('VITE_')
      } finally {
        errorSpy.mockRestore()
      }
    })
  })

  describe('api/wix-cart.js', () => {
    it('uses req.env.WIX_CLIENT_ID and req.env.VITE_WIX_STORES_APP_ID when provided', async () => {
      const updatedCart = { lineItems: [{ _id: 'li-1', quantity: 2 }] }
      wixMocks.addToCurrentCart.mockResolvedValue({ cart: updatedCart })

      const req = {
        method: 'POST',
        headers: {},
        cookies: {},
        query: { action: 'add' },
        body: { productId: 'prod-123', quantity: 2 },
        env: {
          WIX_CLIENT_ID: 'test-wix-client-id',
          VITE_WIX_STORES_APP_ID: 'test-stores-app-id'
        }
      }
      const res = createVercelResponse()

      await wixCartHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(200)
      expect(wixMocks.OAuthStrategy).toHaveBeenCalledWith({
        clientId: 'test-wix-client-id',
        tokens: undefined
      })
      expect(wixMocks.addToCurrentCart).toHaveBeenCalledWith({
        lineItems: [{
          catalogReference: {
            catalogItemId: 'prod-123',
            appId: 'test-stores-app-id',
            options: {}
          },
          quantity: 2
        }]
      })
      expect(await response.json()).toEqual({
        success: true,
        cart: updatedCart
      })
    })

    it('returns 400 validation JSON when req.body is undefined on POST, PUT, and DELETE', async () => {
      const cases = [
        { method: 'POST', action: 'add', expectedError: 'Product ID required' },
        { method: 'PUT', action: 'update', expectedError: 'Line item ID and quantity required' },
        { method: 'DELETE', action: 'remove', expectedError: 'Line item ID required' }
      ]

      for (const { method, action, expectedError } of cases) {
        const req = {
          method,
          headers: {},
          cookies: {},
          query: { action },
          body: undefined,
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }
        const res = createVercelResponse()

        await wixCartHandler(req, res)
        const response = res.toResponse()

        expect(response.status).toBe(400)
        expect(await response.json()).toEqual({ error: expectedError })
      }
    })
    it('validates positive integer quantities, non-empty string IDs, and plain object options', async () => {
      const invalidQuantities = [0, -1, 1.5, 'abc', '2.5', '', null]
      for (const badQty of invalidQuantities) {
        const addRes = createVercelResponse()
        await wixCartHandler({
          method: 'POST',
          headers: {},
          cookies: {},
          query: { action: 'add' },
          body: { productId: 'prod-1', quantity: badQty },
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }, addRes)
        expect(addRes.toResponse().status).toBe(400)
        expect(await addRes.toResponse().json()).toEqual({ error: 'Quantity must be a positive integer' })

        const updateRes = createVercelResponse()
        await wixCartHandler({
          method: 'PUT',
          headers: {},
          cookies: {},
          query: { action: 'update' },
          body: { lineItemId: 'li-1', newQuantity: badQty },
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }, updateRes)
        expect(updateRes.toResponse().status).toBe(400)
        expect(await updateRes.toResponse().json()).toEqual({ error: 'Quantity must be a positive integer' })
      }

      for (const badId of ['   ', 123, { id: 'x' }]) {
        const addRes = createVercelResponse()
        await wixCartHandler({
          method: 'POST',
          headers: {},
          cookies: {},
          query: { action: 'add' },
          body: { productId: badId, quantity: 1 },
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }, addRes)
        expect(addRes.toResponse().status).toBe(400)

        const removeRes = createVercelResponse()
        await wixCartHandler({
          method: 'DELETE',
          headers: {},
          cookies: {},
          query: { action: 'remove' },
          body: { lineItemId: badId },
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }, removeRes)
        expect(removeRes.toResponse().status).toBe(400)
      }

      for (const badOptions of [['arr'], 'str', null]) {
        const addRes = createVercelResponse()
        await wixCartHandler({
          method: 'POST',
          headers: {},
          cookies: {},
          query: { action: 'add' },
          body: { productId: 'prod-1', quantity: 1, options: badOptions },
          env: { WIX_CLIENT_ID: 'test-wix-client-id' }
        }, addRes)
        expect(addRes.toResponse().status).toBe(400)
        expect(await addRes.toResponse().json()).toEqual({ error: 'Options must be an object' })
      }

      expect(wixMocks.addToCurrentCart).not.toHaveBeenCalled()
      expect(wixMocks.updateCurrentCartLineItemQuantity).not.toHaveBeenCalled()
      expect(wixMocks.removeLineItemsFromCurrentCart).not.toHaveBeenCalled()
    })
  })

  describe('api/wix-checkout.js', () => {
    it('uses req.env.WIX_CLIENT_ID and req.env.WIX_SITE_URL for createRedirectSession callbacks', async () => {
      wixMocks.createCheckoutFromCurrentCart.mockResolvedValue({ checkoutId: 'chk-123' })
      wixMocks.createRedirectSession.mockResolvedValue({
        redirectSession: { fullUrl: 'https://checkout.wix.com/session/chk-123' }
      })

      const req = {
        method: 'POST',
        url: '/api/wix-checkout',
        headers: {},
        cookies: {},
        query: {},
        body: {},
        env: {
          WIX_CLIENT_ID: 'test-wix-client-id',
          WIX_SITE_URL: 'https://www.lecrinmaison.co.uk'
        }
      }
      const res = createVercelResponse()

      await wixCheckoutHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(200)
      expect(wixMocks.OAuthStrategy).toHaveBeenCalledWith({
        clientId: 'test-wix-client-id',
        tokens: undefined
      })
      expect(wixMocks.createRedirectSession).toHaveBeenCalledWith({
        ecomCheckout: { checkoutId: 'chk-123' },
        callbacks: {
          thankYouPageUrl: 'https://www.lecrinmaison.co.uk/order-confirmation',
          postFlowUrl: 'https://www.lecrinmaison.co.uk',
          cartPageUrl: 'https://www.lecrinmaison.co.uk',
          checkoutPageUrl: 'https://www.lecrinmaison.co.uk/'
        }
      })
      expect(await response.json()).toEqual({
        success: true,
        checkout: { _id: 'chk-123' },
        checkoutUrl: 'https://checkout.wix.com/session/chk-123'
      })
    })
  })
})

describe('Cloudflare Worker entrypoint (worker/index.js) (#414)', () => {
  const originalEnv = {}
  const envKeys = ['WIX_CLIENT_ID', 'VITE_WIX_STORES_APP_ID', 'WIX_SITE_URL', 'WIX_CONTENT_CLIENT_ID']

  beforeEach(() => {
    vi.clearAllMocks()
    for (const key of envKeys) {
      originalEnv[key] = process.env[key]
      delete process.env[key]
    }
  })

  afterEach(() => {
    for (const key of envKeys) {
      if (originalEnv[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = originalEnv[key]
      }
    }
  })

  it('routes GET /api/testapi (including trailing slash) to 200 JSON and POST /api/testapi to 405', async () => {
    const getRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/testapi', { method: 'GET' }),
      {}
    )
    expect(getRes.status).toBe(200)
    expect(await getRes.json()).toEqual(expect.objectContaining({
      success: true,
      message: 'TestAPI is working',
      version: '1.0.0'
    }))

    const trailingRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/testapi/', { method: 'GET' }),
      {}
    )
    expect(trailingRes.status).toBe(200)
    expect(await trailingRes.json()).toEqual(expect.objectContaining({
      success: true,
      message: 'TestAPI is working'
    }))

    const postRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/testapi', { method: 'POST' }),
      {}
    )
    expect(postRes.status).toBe(405)
    expect(await postRes.json()).toEqual({ error: 'Method not allowed' })
  })

  it('routes POST /api/wix-auth to 200 JSON with 2 separate Set-Cookie headers, and 500 when WIX_CLIENT_ID is missing', async () => {
    const mockTokens = {
      accessToken: { value: 'worker-access-token', expiresAt: 1999999999 },
      refreshToken: { value: 'worker-refresh-token', role: 'visitor' }
    }
    wixMocks.generateVisitorTokens.mockResolvedValue(mockTokens)

    const okRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-auth', { method: 'POST' }),
      { WIX_CLIENT_ID: 'test-wix-client-id' }
    )
    expect(okRes.status).toBe(200)
    expect(await okRes.json()).toEqual({
      success: true,
      tokens: mockTokens,
      expiresAt: expect.any(Number)
    })
    const setCookies = okRes.headers.getSetCookie()
    expect(setCookies).toHaveLength(2)
    expect(setCookies[0]).toContain('wix_visitor_token=worker-access-token')
    expect(setCookies[1]).toContain('wix_refresh_token=worker-refresh-token')

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const missingRes = await worker.fetch(
        new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-auth', { method: 'POST' }),
        {}
      )
      expect(missingRes.status).toBe(500)
      expect(await missingRes.json()).toEqual({
        error: 'Wix backend not configured'
      })
    } finally {
      errorSpy.mockRestore()
    }
  })

  it('routes POST /api/wix-contact to the contact handler and answers GET with 405', async () => {
    wixMocks.generateVisitorTokens.mockResolvedValue({ accessToken: { value: 'visitor-token' } })
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ submission: { id: 'sub-worker', status: 'CONFIRMED' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const postRes = await worker.fetch(
        new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-contact', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            firstName: 'Jane',
            lastName: 'Doe',
            phone: '+44 7700 900123',
            email: 'jane@antiques.co.uk',
            subject: 'Mirror enquiry',
            message: 'Could you send more photographs of the mirror please?'
          })
        }),
        { WIX_CONTENT_CLIENT_ID: 'content-client-id' }
      )
      expect(postRes.status).toBe(200)
      expect(await postRes.json()).toEqual(expect.objectContaining({ ok: true, submissionId: 'sub-worker' }))
      expect(fetchMock).toHaveBeenCalledTimes(1)

      const getRes = await worker.fetch(
        new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-contact', { method: 'GET' }),
        { WIX_CONTENT_CLIENT_ID: 'content-client-id' }
      )
      expect(getRes.status).toBe(405)
      expect(await getRes.json()).toEqual({ error: 'Method not allowed' })
    } finally {
      vi.unstubAllGlobals()
      errorSpy.mockRestore()
    }
  })

  it('routes GET /api/stage-room to the room staging handler and answers PUT with 405', async () => {
    const getRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/stage-room', { method: 'GET' }),
      { OPENROUTER_API_KEY: 'test-openrouter-key' }
    )
    expect(getRes.status).toBe(200)
    expect(await getRes.json()).toEqual({ used: 0, limit: 5, remaining: 5 })

    const putRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/stage-room', { method: 'PUT' }),
      { OPENROUTER_API_KEY: 'test-openrouter-key' }
    )
    expect(putRes.status).toBe(405)
    expect(await putRes.json()).toEqual({ error: 'Method not allowed' })
  })

  it('routes GET /api/wix-cart?action=get and forwards X-Wix-Tokens header or Cookie header', async () => {
    const cart = { lineItems: [{ _id: 'li-1', quantity: 1 }] }
    wixMocks.getCurrentCart.mockResolvedValue(cart)
    const headerTokens = {
      accessToken: { value: 'hdr-access', expiresAt: 1999999999 },
      refreshToken: { value: 'hdr-refresh', role: 'visitor' }
    }

    const headerRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart?action=get', {
        method: 'GET',
        headers: { 'X-Wix-Tokens': JSON.stringify(headerTokens) }
      }),
      { WIX_CLIENT_ID: 'test-wix-client-id' }
    )
    expect(headerRes.status).toBe(200)
    expect(await headerRes.json()).toEqual({ success: true, cart })
    expect(wixMocks.OAuthStrategy).toHaveBeenLastCalledWith({
      clientId: 'test-wix-client-id',
      tokens: headerTokens
    })

    const cookieRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart?action=get', {
        method: 'GET',
        headers: { Cookie: 'wix_visitor_token=ck-access; wix_refresh_token=ck-refresh' }
      }),
      { WIX_CLIENT_ID: 'test-wix-client-id' }
    )
    expect(cookieRes.status).toBe(200)
    expect(await cookieRes.json()).toEqual({ success: true, cart })
    expect(wixMocks.OAuthStrategy).toHaveBeenLastCalledWith({
      clientId: 'test-wix-client-id',
      tokens: {
        accessToken: { value: 'ck-access', expiresAt: 0 },
        refreshToken: { value: 'ck-refresh', role: 'visitor' }
      }
    })
  })

  it('maps /api/wix-cart/add, /update, /remove, and /clear sub-paths to cart actions', async () => {
    const updatedCart = { lineItems: [{ _id: 'li-2', quantity: 3 }] }
    wixMocks.addToCurrentCart.mockResolvedValue({ cart: updatedCart })
    wixMocks.updateCurrentCartLineItemQuantity.mockResolvedValue({ cart: updatedCart })
    wixMocks.removeLineItemsFromCurrentCart.mockResolvedValue({ cart: { lineItems: [] } })
    wixMocks.deleteCurrentCart.mockResolvedValue({})

    const env = {
      WIX_CLIENT_ID: 'test-wix-client-id',
      VITE_WIX_STORES_APP_ID: 'test-stores-app-id'
    }

    const addRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 'prod-42', quantity: 3 })
      }),
      env
    )
    expect(addRes.status).toBe(200)
    expect(wixMocks.addToCurrentCart).toHaveBeenCalledWith({
      lineItems: [{
        catalogReference: {
          catalogItemId: 'prod-42',
          appId: 'test-stores-app-id',
          options: {}
        },
        quantity: 3
      }]
    })
    expect(await addRes.json()).toEqual({ success: true, cart: updatedCart })

    const updateRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lineItemId: 'li-2', newQuantity: 5 })
      }),
      env
    )
    expect(updateRes.status).toBe(200)
    expect(wixMocks.updateCurrentCartLineItemQuantity).toHaveBeenCalledWith([
      { _id: 'li-2', quantity: 5 }
    ])

    const removeRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart/remove', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lineItemId: 'li-2' })
      }),
      env
    )
    expect(removeRes.status).toBe(200)
    expect(wixMocks.removeLineItemsFromCurrentCart).toHaveBeenCalledWith(['li-2'])

    const clearRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-cart/clear', {
        method: 'DELETE'
      }),
      env
    )
    expect(clearRes.status).toBe(200)
    expect(wixMocks.deleteCurrentCart).toHaveBeenCalledTimes(1)
    expect(await clearRes.json()).toEqual({ success: true, message: 'Cart cleared' })
  })

  it('routes POST /api/wix-checkout, GET /api/wix-checkout/order, and GET /api/wix-checkout/orders', async () => {
    wixMocks.createCheckoutFromCurrentCart.mockResolvedValue({ checkoutId: 'chk-999' })
    wixMocks.createRedirectSession.mockResolvedValue({
      redirectSession: { fullUrl: 'https://checkout.wix.com/session/chk-999' }
    })
    // Real SDK shape: getOrder/getCheckout resolve to the entity itself, not a wrapper
    wixMocks.getOrder.mockResolvedValue({ _id: 'ord-1' })
    wixMocks.getCheckout.mockResolvedValue({ _id: 'chk-999', lineItems: [] })
    wixMocks.searchOrders.mockResolvedValue({
      orders: [{ _id: 'ord-1' }],
      totalCount: 1
    })

    const env = {
      WIX_CLIENT_ID: 'test-wix-client-id',
      WIX_SITE_URL: 'https://www.lecrinmaison.co.uk'
    }

    const checkoutRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      }),
      env
    )
    expect(checkoutRes.status).toBe(200)
    expect(wixMocks.createRedirectSession).toHaveBeenCalledWith({
      ecomCheckout: { checkoutId: 'chk-999' },
      callbacks: {
        thankYouPageUrl: 'https://www.lecrinmaison.co.uk/order-confirmation',
        postFlowUrl: 'https://www.lecrinmaison.co.uk',
        cartPageUrl: 'https://www.lecrinmaison.co.uk',
        checkoutPageUrl: 'https://www.lecrinmaison.co.uk/'
      }
    })
    expect(await checkoutRes.json()).toEqual({
      success: true,
      checkout: { _id: 'chk-999' },
      checkoutUrl: 'https://checkout.wix.com/session/chk-999'
    })

    const orderRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-checkout/order?orderId=ord-1', {
        method: 'GET'
      }),
      env
    )
    expect(orderRes.status).toBe(200)
    expect(wixMocks.getOrder).toHaveBeenCalledWith('ord-1')
    expect(await orderRes.json()).toEqual({ success: true, order: { _id: 'ord-1' } })

    const checkoutGetRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-checkout?id=chk-999', {
        method: 'GET'
      }),
      env
    )
    expect(checkoutGetRes.status).toBe(200)
    expect(wixMocks.getCheckout).toHaveBeenCalledWith('chk-999')
    expect(await checkoutGetRes.json()).toEqual({ success: true, checkout: { _id: 'chk-999', lineItems: [] } })

    const ordersRes = await worker.fetch(
      new globalThis.Request('https://www.lecrinmaison.co.uk/api/wix-checkout/orders?limit=5&offset=2', {
        method: 'GET'
      }),
      env
    )
    expect(ordersRes.status).toBe(200)
    expect(wixMocks.searchOrders).toHaveBeenCalledWith({
      search: {
        paging: { limit: 5, offset: 2 },
        sort: [{ fieldName: '_createdDate', order: 'DESC' }]
      }
    })
    expect(await ordersRes.json()).toEqual({
      success: true,
      orders: [{ _id: 'ord-1' }],
      totalCount: 1
    })
  })

  it('returns 404 JSON for unknown /api routes and never invokes env.ASSETS.fetch', async () => {
    const assetsFetch = vi.fn()
    const env = { ASSETS: { fetch: assetsFetch } }

    for (const pathname of ['/api/unknown', '/api']) {
      const response = await worker.fetch(
        new globalThis.Request(`https://www.lecrinmaison.co.uk${pathname}`, { method: 'GET' }),
        env
      )
      expect(response.status).toBe(404)
      expect(response.headers.get('content-type')).toContain('application/json')
      expect(await response.json()).toEqual({ error: 'Not found' })
    }

    expect(assetsFetch).not.toHaveBeenCalled()
  })

  it('delegates non-/api/* requests to env.ASSETS.fetch and returns 404 when ASSETS is absent', async () => {
    const assetResponse = new globalThis.Response('<html>About</html>', {
      status: 200,
      headers: { 'content-type': 'text/html' }
    })
    const assetsFetch = vi.fn().mockResolvedValue(assetResponse)
    const request = new globalThis.Request('https://www.lecrinmaison.co.uk/about', { method: 'GET' })

    const response = await worker.fetch(request, { ASSETS: { fetch: assetsFetch } })
    expect(assetsFetch).toHaveBeenCalledTimes(1)
    expect(assetsFetch).toHaveBeenCalledWith(request)
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('<html>About</html>')

    const noAssetsResponse = await worker.fetch(request, {})
    expect(noAssetsResponse.status).toBe(404)
  })

  it('redirects GET /stage-products and /stage-products/ with 302 to / by default and passes through when ENABLE_ROOM_STAGING is true (#444)', async () => {
    const assetResponse = new globalThis.Response('<html>Stage a Room</html>', {
      status: 200,
      headers: { 'content-type': 'text/html' }
    })
    const assetsFetch = vi.fn().mockResolvedValue(assetResponse)

    for (const pathname of ['/stage-products', '/stage-products/']) {
      const response = await worker.fetch(
        new globalThis.Request(`https://www.lecrinmaison.co.uk${pathname}`, { method: 'GET' }),
        { ASSETS: { fetch: assetsFetch } }
      )
      expect(response.status).toBe(302)
      expect(response.headers.get('location')).toBe('/')
      expect(response.headers.get('cache-control')).toBe('no-store')
    }

    expect(assetsFetch).not.toHaveBeenCalled()

    const enabledReq = new globalThis.Request('https://www.lecrinmaison.co.uk/stage-products', { method: 'GET' })
    const enabledRes = await worker.fetch(enabledReq, {
      ENABLE_ROOM_STAGING: 'true',
      ASSETS: { fetch: assetsFetch }
    })
    expect(assetsFetch).toHaveBeenCalledTimes(1)
    expect(assetsFetch).toHaveBeenCalledWith(enabledReq)
    expect(enabledRes.status).toBe(200)
    expect(await enabledRes.text()).toBe('<html>Stage a Room</html>')
  })

  it('emits structured JSON observability log on /api/* requests without logging secrets, cookies, or tokens', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      const request = new globalThis.Request('https://www.lecrinmaison.co.uk/api/testapi?token=secret-query-token', {
        method: 'GET',
        headers: {
          'X-Wix-Tokens': 'secret-header-tokens',
          Cookie: 'wix_visitor_token=secret-cookie-value'
        }
      })
      const env = { WIX_CLIENT_ID: 'secret-client-id-value' }

      const response = await worker.fetch(request, env)
      expect(response.status).toBe(200)

      expect(logSpy).toHaveBeenCalledTimes(1)
      const loggedRaw = logSpy.mock.calls[0][0]
      const logged = JSON.parse(loggedRaw)
      expect(logged).toEqual({
        event: 'api_request',
        method: 'GET',
        path: '/api/testapi',
        status: 200,
        durationMs: expect.any(Number)
      })
      expect(logged.durationMs).toBeGreaterThanOrEqual(0)
      expect(loggedRaw).not.toContain('secret-client-id-value')
      expect(loggedRaw).not.toContain('secret-header-tokens')
      expect(loggedRaw).not.toContain('secret-cookie-value')
      expect(loggedRaw).not.toContain('secret-query-token')
    } finally {
      logSpy.mockRestore()
    }
  })
})
