import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createVercelResponse } from '../worker/vercelAdapter.js'
import stageRoomHandler, { signQuota, QUOTA_COOKIE_NAME } from '../api/stage-room.js'

const TEST_API_KEY = 'test-openrouter-api-key'
const OPENROUTER_URL = ['https:', '', 'openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/')
const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')
const VALID_PRODUCT_URL = `${WIX_MEDIA_BASE}/antique-lamp.jpg`
const UNTRUSTED_PRODUCT_URL = ['https:', '', 'evil.example', 'ssrf.jpg'].join('/')
const INSECURE_WIX_URL = ['http:', '', 'static.wixstatic.com', 'media', 'antique-lamp.jpg'].join('/')
const SITE_REFERER = ['https:', '', 'www.lecrinmaison.co.uk'].join('/')

function createValidBody (overrides = {}) {
  return {
    roomImage: {
      base64: 'cm9vbS1pbWFnZS1ieXRlcw==',
      mimeType: 'image/jpeg'
    },
    products: [
      {
        name: 'Gilded Brass Table Lamp',
        imageUrl: VALID_PRODUCT_URL
      }
    ],
    ...overrides
  }
}

describe('api/stage-room.js', () => {
  const originalApiKey = process.env.OPENROUTER_API_KEY
  const originalModel = process.env.OPENROUTER_IMAGE_MODEL

  beforeEach(() => {
    vi.clearAllMocks()
    delete process.env.OPENROUTER_API_KEY
    delete process.env.OPENROUTER_IMAGE_MODEL
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    if (originalApiKey === undefined) {
      delete process.env.OPENROUTER_API_KEY
    } else {
      process.env.OPENROUTER_API_KEY = originalApiKey
    }
    if (originalModel === undefined) {
      delete process.env.OPENROUTER_IMAGE_MODEL
    } else {
      process.env.OPENROUTER_IMAGE_MODEL = originalModel
    }
  })

  describe('GET /api/stage-room (quota check)', () => {
    it('returns used 0 and remaining 5 when no quota cookie is present', async () => {
      const req = {
        method: 'GET',
        headers: {},
        cookies: {},
        env: { OPENROUTER_API_KEY: TEST_API_KEY }
      }
      const res = createVercelResponse()

      await stageRoomHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        used: 0,
        limit: 5,
        remaining: 5
      })
    })

    it('returns the exact count for a valid HMAC-signed quota cookie', async () => {
      const signedValue = await signQuota(3, TEST_API_KEY)
      const req = {
        method: 'GET',
        headers: {},
        cookies: { [QUOTA_COOKIE_NAME]: signedValue },
        env: { OPENROUTER_API_KEY: TEST_API_KEY }
      }
      const res = createVercelResponse()

      await stageRoomHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        used: 3,
        limit: 5,
        remaining: 2
      })
    })

    it('ignores tampered or malformed quota cookies and treats used as 0', async () => {
      const validSigned = await signQuota(4, TEST_API_KEY)
      const [, validSig] = validSigned.split('.')
      const tamperedValues = [
        `1.${validSig}`,
        '4.deadbeef',
        'not-a-valid-cookie',
        '-1.' + validSig
      ]

      for (const badCookie of tamperedValues) {
        const req = {
          method: 'GET',
          headers: {},
          cookies: { [QUOTA_COOKIE_NAME]: badCookie },
          env: { OPENROUTER_API_KEY: TEST_API_KEY }
        }
        const res = createVercelResponse()

        await stageRoomHandler(req, res)
        const response = res.toResponse()

        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({
          used: 0,
          limit: 5,
          remaining: 5
        })
      }
    })
  })

  describe('HTTP method and POST validation', () => {
    it('returns 405 on unsupported methods such as PUT', async () => {
      const req = {
        method: 'PUT',
        headers: {},
        cookies: {},
        body: {},
        env: { OPENROUTER_API_KEY: TEST_API_KEY }
      }
      const res = createVercelResponse()

      await stageRoomHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(405)
      expect(await response.json()).toEqual({ error: 'Method not allowed' })
    })

    it('returns 500 when OPENROUTER_API_KEY is missing without leaking env-var names', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        const req = {
          method: 'POST',
          headers: {},
          cookies: {},
          body: createValidBody(),
          env: {}
        }
        const res = createVercelResponse()

        await stageRoomHandler(req, res)
        const response = res.toResponse()
        const payload = await response.json()

        expect(response.status).toBe(500)
        expect(JSON.stringify(payload)).not.toContain('OPENROUTER_API_KEY')
      } finally {
        errorSpy.mockRestore()
      }
    })

    it('returns 400 when roomImage is missing or has invalid mimeType', async () => {
      const cases = [
        createValidBody({ roomImage: undefined }),
        createValidBody({ roomImage: { base64: '', mimeType: 'image/jpeg' } }),
        createValidBody({ roomImage: { base64: 'cm9vbQ==', mimeType: 'image/gif' } })
      ]

      for (const body of cases) {
        const req = {
          method: 'POST',
          headers: {},
          cookies: {},
          body,
          env: { OPENROUTER_API_KEY: TEST_API_KEY }
        }
        const res = createVercelResponse()

        await stageRoomHandler(req, res)
        expect(res.toResponse().status).toBe(400)
      }
    })

    it('returns 400 with zero fetch calls for invalid or oversized roomImage.base64', async () => {
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)

      const invalidBase64Cases = [
        'not!valid@base64',
        'A'.repeat(6000001)
      ]

      for (const badBase64 of invalidBase64Cases) {
        const req = {
          method: 'POST',
          headers: {},
          cookies: {},
          body: createValidBody({
            roomImage: { base64: badBase64, mimeType: 'image/jpeg' }
          }),
          env: { OPENROUTER_API_KEY: TEST_API_KEY }
        }
        const res = createVercelResponse()

        await stageRoomHandler(req, res)
        expect(res.toResponse().status).toBe(400)
      }

      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('returns 400 when products array is empty or has more than 3 products', async () => {
      const tooMany = [1, 2, 3, 4].map((i) => ({
        name: `Antique Item ${i}`,
        imageUrl: `${WIX_MEDIA_BASE}/item-${i}.jpg`
      }))

      for (const products of [[], tooMany]) {
        const req = {
          method: 'POST',
          headers: {},
          cookies: {},
          body: createValidBody({ products }),
          env: { OPENROUTER_API_KEY: TEST_API_KEY }
        }
        const res = createVercelResponse()

        await stageRoomHandler(req, res)
        expect(res.toResponse().status).toBe(400)
      }
    })

    it('returns 400 and blocks SSRF for untrusted non-Wix or non-HTTPS product URLs', async () => {
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)

      for (const badUrl of [UNTRUSTED_PRODUCT_URL, INSECURE_WIX_URL, 'not-a-url']) {
        const req = {
          method: 'POST',
          headers: {},
          cookies: {},
          body: createValidBody({
            products: [{ name: 'Lamp', imageUrl: badUrl }]
          }),
          env: { OPENROUTER_API_KEY: TEST_API_KEY }
        }
        const res = createVercelResponse()

        await stageRoomHandler(req, res)
        expect(res.toResponse().status).toBe(400)
      }

      expect(fetchMock).not.toHaveBeenCalled()
    })
  })

  describe('POST /api/stage-room (quota enforcement & OpenRouter generation)', () => {
    it('returns 429 when signed quota cookie is already at 5/5', async () => {
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)

      const signedValue = await signQuota(5, TEST_API_KEY)
      const req = {
        method: 'POST',
        headers: {},
        cookies: { [QUOTA_COOKIE_NAME]: signedValue },
        body: createValidBody(),
        env: { OPENROUTER_API_KEY: TEST_API_KEY }
      }
      const res = createVercelResponse()

      await stageRoomHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(429)
      expect(await response.json()).toEqual({
        error: 'You have reached the limit of 5 room stagings.',
        used: 5,
        limit: 5,
        remaining: 0
      })
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('fetches product image, calls OpenRouter, increments signed HttpOnly cookie, and returns generated image', async () => {
      const generatedBase64 = 'Z2VuZXJhdGVkLXJvb20taW1hZ2U='
      const productBytes = new Uint8Array([137, 80, 78, 71]).buffer

      const fetchMock = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new globalThis.Headers({ 'content-type': 'image/png' }),
          arrayBuffer: async () => productBytes
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  images: [
                    {
                      type: 'image_url',
                      image_url: {
                        url: `data:image/png;base64,${generatedBase64}`
                      }
                    }
                  ]
                }
              }
            ]
          })
        })
      vi.stubGlobal('fetch', fetchMock)

      const req = {
        method: 'POST',
        headers: {
          host: 'www.lecrinmaison.co.uk',
          'x-forwarded-proto': 'https'
        },
        cookies: {},
        body: createValidBody(),
        env: { OPENROUTER_API_KEY: TEST_API_KEY }
      }
      const res = createVercelResponse()

      await stageRoomHandler(req, res)
      const response = res.toResponse()
      const payload = await response.json()

      expect(response.status).toBe(200)
      expect(payload).toEqual({
        imageBase64: generatedBase64,
        mimeType: 'image/png',
        used: 1,
        limit: 5,
        remaining: 4
      })

      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(fetchMock).toHaveBeenNthCalledWith(1, VALID_PRODUCT_URL, { redirect: 'error' })

      const [openRouterUrl, openRouterInit] = fetchMock.mock.calls[1]
      expect(openRouterUrl).toBe(OPENROUTER_URL)
      expect(openRouterInit.method).toBe('POST')
      expect(openRouterInit.headers).toEqual({
        Authorization: `Bearer ${TEST_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': SITE_REFERER,
        'X-Title': "L'Ecrin Maison"
      })
      const sentBody = JSON.parse(openRouterInit.body)
      expect(sentBody.model).toBe('google/gemini-2.5-flash-image')
      expect(sentBody.modalities).toEqual(['image', 'text'])
      expect(sentBody.messages[0].role).toBe('user')
      expect(sentBody.messages[0].content).toHaveLength(3)
      expect(sentBody.messages[0].content[1]).toEqual({
        type: 'image_url',
        image_url: { url: 'data:image/jpeg;base64,cm9vbS1pbWFnZS1ieXRlcw==' }
      })
      expect(sentBody.messages[0].content[2].type).toBe('image_url')
      expect(sentBody.messages[0].content[2].image_url.url).toMatch(/^data:image\/png;base64,/)

      const setCookie = response.headers.get('set-cookie')
      const expectedSigned = await signQuota(1, TEST_API_KEY)
      expect(setCookie).toContain(`${QUOTA_COOKIE_NAME}=${expectedSigned}`)
      expect(setCookie).toContain('HttpOnly')
      expect(setCookie).toContain('Path=/')
      expect(setCookie).toContain('SameSite=Lax')
      expect(setCookie).toContain('Max-Age=2592000')
      expect(setCookie).toContain('Secure')
    })

    it('supports fallback extraction from message.content image_url array item', async () => {
      const generatedBase64 = 'ZmFsbGJhY2staW1hZ2UtZGF0YQ=='
      const productBytes = new Uint8Array([255, 216, 255]).buffer

      const fetchMock = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new globalThis.Headers({ 'content-type': 'image/jpeg' }),
          arrayBuffer: async () => productBytes
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: [
                    { type: 'text', text: 'Here is your staged room.' },
                    {
                      type: 'image_url',
                      image_url: {
                        url: `data:image/webp;base64,${generatedBase64}`
                      }
                    }
                  ]
                }
              }
            ]
          })
        })
      vi.stubGlobal('fetch', fetchMock)

      const req = {
        method: 'POST',
        headers: { host: 'localhost:5173' },
        cookies: {},
        body: createValidBody(),
        env: { OPENROUTER_API_KEY: TEST_API_KEY }
      }
      const res = createVercelResponse()

      await stageRoomHandler(req, res)
      const response = res.toResponse()

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        imageBase64: generatedBase64,
        mimeType: 'image/webp',
        used: 1,
        limit: 5,
        remaining: 4
      })

      const setCookie = response.headers.get('set-cookie')
      expect(setCookie).toContain('HttpOnly')
      expect(setCookie).not.toContain('Secure')
    })
  })
})
