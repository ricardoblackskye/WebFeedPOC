import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parseCookies, invokeVercelHandler } from '../worker/vercelAdapter.js'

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

    const request = new Request('https://www.lecrinmaison.co.uk/api/wix-cart?action=update&foo=bar', {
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
      const req = new Request('https://www.lecrinmaison.co.uk/api/wix-cart', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, quantity: 2 })
      })
      const res = await invokeVercelHandler(handler, req)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ received: { method, quantity: 2 } })
    }

    const emptyPost = new Request('https://www.lecrinmaison.co.uk/api/wix-auth', {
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
    const request = new Request('https://www.lecrinmaison.co.uk/api/wix-cart', {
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

    const request = new Request('https://www.lecrinmaison.co.uk/api/wix-auth', {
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

      const request = new Request('https://www.lecrinmaison.co.uk/api/wix-checkout?token=secret-query', {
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
