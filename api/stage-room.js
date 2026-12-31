/**
 * Gen AI Product Room Staging API
 * GET  /api/stage-room - returns current HMAC-verified staging quota
 * POST /api/stage-room - stages 1..3 antique products into a user room photo via OpenRouter
 */

export const MAX_GENERATIONS = 5
export const QUOTA_COOKIE_NAME = 'lecrin_stage_quota'

const QUOTA_SALT = 'lecrin-stage-room-quota-v1'
const DEFAULT_MODEL = 'google/gemini-2.5-flash-image'
const MAX_ROOM_BASE64_LENGTH = 6000000
const MAX_PRODUCTS = 3
const COOKIE_MAX_AGE_SECONDS = 2592000
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_PRODUCT_HOST = 'static.wixstatic.com'
const OPENROUTER_URL = ['https:', '', 'openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/')
const SITE_REFERER = ['https:', '', 'www.lecrinmaison.co.uk'].join('/')
const DATA_URL_PATTERN = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/
const HEX_SIG_PATTERN = /^[0-9a-f]{64}$/i
const COUNT_PATTERN = /^\d+$/
const LOCALHOST_PATTERN = /^(localhost|127\.0\.0\.1)(:\d+)?$/i

const textEncoder = new globalThis.TextEncoder()

function bytesToHex (bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function hexToBytes (hex) {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = Number.parseInt(hex.slice(i, i + 2), 16)
  }
  return bytes
}

function arrayBufferToBase64 (buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 8192
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return globalThis.btoa(binary)
}

async function importHmacKey (apiKey) {
  const keyMaterial = textEncoder.encode(`${apiKey}:${QUOTA_SALT}`)
  return globalThis.crypto.subtle.importKey(
    'raw',
    keyMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

export async function signQuota (count, apiKey) {
  const key = await importHmacKey(apiKey)
  const payload = String(count)
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    textEncoder.encode(payload)
  )
  return `${payload}.${bytesToHex(new Uint8Array(signature))}`
}

export async function verifyQuota (cookieValue, apiKey) {
  if (!apiKey || typeof cookieValue !== 'string' || !cookieValue) {
    return 0
  }

  const parts = cookieValue.split('.')
  if (parts.length !== 2) {
    return 0
  }

  const [countStr, hexSig] = parts
  if (!COUNT_PATTERN.test(countStr) || !HEX_SIG_PATTERN.test(hexSig)) {
    return 0
  }

  const count = Number.parseInt(countStr, 10)
  if (!Number.isInteger(count) || count < 0) {
    return 0
  }

  try {
    const key = await importHmacKey(apiKey)
    const isValid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      hexToBytes(hexSig),
      textEncoder.encode(countStr)
    )
    return isValid ? count : 0
  } catch {
    return 0
  }
}

function isAllowedProductUrl (imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl.trim()) {
    return false
  }
  try {
    const parsed = new globalThis.URL(imageUrl)
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === ALLOWED_PRODUCT_HOST &&
      parsed.port === '' &&
      !parsed.username &&
      !parsed.password
    )
  } catch {
    return false
  }
}

function validatePostBody (body) {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid request body' }
  }

  const { roomImage, products } = body
  if (!roomImage || typeof roomImage !== 'object') {
    return { error: 'Room image is required' }
  }

  if (typeof roomImage.base64 !== 'string') {
    return { error: 'Room image data is invalid or exceeds maximum size' }
  }

  const normalizedBase64 = roomImage.base64.replace(/\s+/g, '')
  if (
    normalizedBase64.length === 0 ||
    normalizedBase64.length > MAX_ROOM_BASE64_LENGTH ||
    normalizedBase64.length % 4 !== 0 ||
    !BASE64_PATTERN.test(normalizedBase64)
  ) {
    return { error: 'Room image data is invalid or exceeds maximum size' }
  }

  if (!ALLOWED_MIME_TYPES.has(roomImage.mimeType)) {
    return { error: 'Unsupported room image format' }
  }

  if (!Array.isArray(products) || products.length < 1 || products.length > MAX_PRODUCTS) {
    return { error: 'Please select between 1 and 3 products' }
  }

  for (const product of products) {
    if (!product || typeof product !== 'object') {
      return { error: 'Invalid product entry' }
    }
    if (typeof product.name !== 'string' || product.name.trim().length === 0) {
      return { error: 'Each product must have a name' }
    }
    if (!isAllowedProductUrl(product.imageUrl)) {
      return { error: 'Product image URL is not allowed' }
    }
  }

  return { error: null, normalizedBase64 }
}

async function fetchProductImageDataUrl (imageUrl) {
  const response = await globalThis.fetch(imageUrl, { redirect: 'error' })
  if (!response.ok) {
    throw new Error(`Failed to fetch product image (${response.status})`)
  }

  const rawContentType = response.headers?.get('content-type') || ''
  const mimeType = rawContentType.split(';')[0].trim().toLowerCase()
  if (!mimeType.startsWith('image/')) {
    throw new Error('Product image response was not an image')
  }

  const buffer = await response.arrayBuffer()
  const base64 = arrayBufferToBase64(buffer)
  return `data:${mimeType};base64,${base64}`
}

function extractGeneratedImageDataUrl (data) {
  const message = data?.choices?.[0]?.message
  const primaryUrl = message?.images?.[0]?.image_url?.url
  if (typeof primaryUrl === 'string' && primaryUrl) {
    return primaryUrl
  }

  if (Array.isArray(message?.content)) {
    const imageItem = message.content.find(
      (item) => item?.type === 'image_url' && typeof item?.image_url?.url === 'string'
    )
    if (imageItem) {
      return imageItem.image_url.url
    }
  }

  return null
}

function buildStagingPrompt (products) {
  const names = products.map((p) => p.name.trim()).join(', ')
  return [
    `Place the following antique piece(s) naturally into the room shown in the first image: ${names}.`,
    'Preserve the room architecture, natural lighting, shadows, and perspective so each piece looks authentically staged in the space.',
    'Do not add unrelated objects or alter the room layout.'
  ].join(' ')
}

function isSecureRequest (req) {
  if (req.headers?.['x-forwarded-proto'] === 'https') {
    return true
  }
  const host = req.headers?.host
  if (typeof host === 'string' && host.trim() && !LOCALHOST_PATTERN.test(host.trim())) {
    return true
  }
  return false
}

function buildQuotaSetCookie (signedValue, req) {
  const parts = [
    `${QUOTA_COOKIE_NAME}=${signedValue}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${COOKIE_MAX_AGE_SECONDS}`
  ]
  if (isSecureRequest(req)) {
    parts.push('Secure')
  }
  return parts.join('; ')
}

export default async function handler (req, res) {
  const env = req.env ?? {}
  const apiKey = env.OPENROUTER_API_KEY ?? process.env.OPENROUTER_API_KEY
  const model = env.OPENROUTER_IMAGE_MODEL ?? process.env.OPENROUTER_IMAGE_MODEL ?? DEFAULT_MODEL

  if (req.method === 'GET') {
    const used = await verifyQuota(req.cookies?.[QUOTA_COOKIE_NAME], apiKey)
    return res.status(200).json({
      used,
      limit: MAX_GENERATIONS,
      remaining: Math.max(0, MAX_GENERATIONS - used)
    })
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (!apiKey) {
    console.error('OPENROUTER_API_KEY environment variable not set')
    return res.status(500).json({ error: 'Room staging service not configured' })
  }

  const used = await verifyQuota(req.cookies?.[QUOTA_COOKIE_NAME], apiKey)
  if (used >= MAX_GENERATIONS) {
    return res.status(429).json({
      error: `You have reached the limit of ${MAX_GENERATIONS} room stagings.`,
      used: MAX_GENERATIONS,
      limit: MAX_GENERATIONS,
      remaining: 0
    })
  }

  const { error: validationError, normalizedBase64 } = validatePostBody(req.body)
  if (validationError) {
    return res.status(400).json({ error: validationError })
  }

  const { roomImage, products } = req.body

  try {
    const productDataUrls = await Promise.all(
      products.map((product) => fetchProductImageDataUrl(product.imageUrl))
    )

    const roomDataUrl = `data:${roomImage.mimeType};base64,${normalizedBase64}`
    const productImageParts = productDataUrls.map((url) => ({
      type: 'image_url',
      image_url: { url }
    }))

    const openRouterResponse = await globalThis.fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': SITE_REFERER,
        'X-Title': "L'Ecrin Maison"
      },
      body: JSON.stringify({
        model,
        modalities: ['image', 'text'],
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: buildStagingPrompt(products) },
              { type: 'image_url', image_url: { url: roomDataUrl } },
              ...productImageParts
            ]
          }
        ]
      })
    })

    if (!openRouterResponse.ok) {
      console.error('OpenRouter room staging request failed', openRouterResponse.status)
      return res.status(502).json({ error: 'Unable to generate staged room right now. Please try again.' })
    }

    const data = await openRouterResponse.json().catch(() => null)
    const generatedUrl = extractGeneratedImageDataUrl(data)
    const match = typeof generatedUrl === 'string' ? generatedUrl.match(DATA_URL_PATTERN) : null
    if (!match) {
      console.error('OpenRouter response did not include a valid image data URL')
      return res.status(502).json({ error: 'Unable to generate staged room right now. Please try again.' })
    }

    const mimeType = match[1]
    const imageBase64 = match[2].replace(/\s+/g, '')
    const nextUsed = used + 1
    const signedCookie = await signQuota(nextUsed, apiKey)

    res.setHeader('Set-Cookie', buildQuotaSetCookie(signedCookie, req))
    return res.status(200).json({
      imageBase64,
      mimeType,
      used: nextUsed,
      limit: MAX_GENERATIONS,
      remaining: Math.max(0, MAX_GENERATIONS - nextUsed)
    })
  } catch (error) {
    console.error('Room staging error:', error?.message || error)
    return res.status(502).json({ error: 'Unable to generate staged room right now. Please try again.' })
  }
}
