/**
 * Gen AI Product Room Staging API
 * GET  /api/stage-room - returns current HMAC-verified staging quota
 * POST /api/stage-room - stages 1..3 antique products into a user room photo via OpenRouter
 */

export const MAX_GENERATIONS = 5
export const QUOTA_COOKIE_NAME = 'lecrin_stage_quota'

const QUOTA_SALT = 'lecrin-stage-room-quota-v1'
const DEFAULT_MODEL = 'google/gemini-2.5-flash-image'
const DEFAULT_VISION_MODEL = 'google/gemini-2.5-flash'
const DEFAULT_CEILING_HEIGHT_CM = 250
const MIN_CEILING_HEIGHT_CM = 180
const MAX_CEILING_HEIGHT_CM = 500
const MAX_PRODUCT_DIMENSION_CM = 500
const MIN_ANCHOR_DIMENSION_CM = 20
const MAX_ANCHOR_DIMENSION_CM = 400
const MAX_ANCHORS = 4
const MAX_ROOM_BASE64_LENGTH = 6000000
const MAX_PRODUCTS = 3
const COOKIE_MAX_AGE_SECONDS = 2592000
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_SCALE_ADJUSTMENTS = new Set(['smaller', 'true', 'larger'])
const ALLOWED_DEPTH_PLANES = new Set(['foreground', 'midground', 'background'])
const SCALE_MULTIPLIERS = {
  smaller: 0.85,
  true: 1.0,
  larger: 1.15
}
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

function sanitizePositiveCm (value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null
  }
  if (value <= 0 || value > MAX_PRODUCT_DIMENSION_CM) {
    return null
  }
  return value
}

function sanitizeDimensions (dimensions) {
  if (!dimensions || typeof dimensions !== 'object' || Array.isArray(dimensions)) {
    return null
  }

  const heightCm = sanitizePositiveCm(dimensions.heightCm)
  const widthCm = sanitizePositiveCm(dimensions.widthCm)
  const depthCm = sanitizePositiveCm(dimensions.depthCm)
  const diameterCm = sanitizePositiveCm(dimensions.diameterCm)

  if (heightCm === null && widthCm === null && depthCm === null && diameterCm === null) {
    return null
  }

  return {
    heightCm,
    widthCm,
    depthCm,
    diameterCm,
    source: typeof dimensions.source === 'string' && dimensions.source.trim()
      ? dimensions.source.trim()
      : null,
    summary: typeof dimensions.summary === 'string' && dimensions.summary.trim()
      ? dimensions.summary.trim()
      : null
  }
}

function validatePostBody (body) {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid request body' }
  }

  const { roomImage, products, roomScale } = body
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

  const normalizedProducts = []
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
    normalizedProducts.push({
      name: product.name.trim(),
      imageUrl: product.imageUrl,
      dimensions: sanitizeDimensions(product.dimensions)
    })
  }

  let ceilingHeightCm = null
  let scaleAdjustment = 'true'

  if (roomScale !== undefined && roomScale !== null) {
    if (typeof roomScale !== 'object' || Array.isArray(roomScale)) {
      return { error: 'Invalid room scale configuration' }
    }

    if (
      roomScale.ceilingHeightCm !== undefined &&
      roomScale.ceilingHeightCm !== null &&
      roomScale.ceilingHeightCm !== ''
    ) {
      if (
        typeof roomScale.ceilingHeightCm !== 'number' ||
        !Number.isFinite(roomScale.ceilingHeightCm) ||
        roomScale.ceilingHeightCm < MIN_CEILING_HEIGHT_CM ||
        roomScale.ceilingHeightCm > MAX_CEILING_HEIGHT_CM
      ) {
        return { error: `Ceiling height must be between ${MIN_CEILING_HEIGHT_CM} and ${MAX_CEILING_HEIGHT_CM} cm` }
      }
      ceilingHeightCm = Math.round(roomScale.ceilingHeightCm)
    }

    if (roomScale.scaleAdjustment !== undefined && roomScale.scaleAdjustment !== null) {
      if (
        typeof roomScale.scaleAdjustment !== 'string' ||
        !ALLOWED_SCALE_ADJUSTMENTS.has(roomScale.scaleAdjustment)
      ) {
        return { error: 'Scale adjustment must be smaller, true, or larger' }
      }
      scaleAdjustment = roomScale.scaleAdjustment
    }
  }

  return {
    error: null,
    normalizedBase64,
    normalizedProducts,
    roomScale: {
      ceilingHeightCm,
      scaleAdjustment
    }
  }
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

function createFallbackRoomAnalysis (ceilingHeightCm) {
  const fallbackCeiling = ceilingHeightCm || DEFAULT_CEILING_HEIGHT_CM
  return {
    anchors: [
      {
        name: 'room ceiling',
        estimatedHeightCm: fallbackCeiling,
        estimatedWidthCm: null,
        location: 'room height',
        depthPlane: 'midground'
      }
    ],
    estimatedCeilingCm: fallbackCeiling,
    placementZones: [],
    fallback: true
  }
}

function clampAnchorCm (value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null
  }
  return Math.round(Math.min(MAX_ANCHOR_DIMENSION_CM, Math.max(MIN_ANCHOR_DIMENSION_CM, value)))
}

function extractMessageText (data) {
  const content = data?.choices?.[0]?.message?.content
  if (typeof content === 'string') {
    return content
  }
  if (Array.isArray(content)) {
    return content
      .filter((item) => item?.type === 'text' && typeof item?.text === 'string')
      .map((item) => item.text)
      .join('\n')
  }
  return ''
}

function parseAnchorJson (rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return null
  }

  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    return JSON.parse(stripped)
  } catch {
    const start = stripped.indexOf('{')
    const end = stripped.lastIndexOf('}')
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

function buildAnchorAnalysisPrompt (ceilingHeightCm) {
  const ceilingNote = ceilingHeightCm
    ? `The user specifies the room ceiling height is ${ceilingHeightCm} cm.`
    : 'Estimate the ceiling height in centimetres (typically 240-300 cm).'
  return [
    'Analyze this room photograph for physical scale reference anchors.',
    ceilingNote,
    'Return ONLY a concise JSON object with no markdown or commentary using this exact shape:',
    '{"anchors":[{"name":"door frame","estimatedHeightCm":205,"estimatedWidthCm":85,"location":"back wall","depthPlane":"background"}],"estimatedCeilingCm":250,"placementZones":["floor left of sofa"]}',
    'Include up to 4 clearly visible physical reference objects (e.g. door frame, sofa, dining table, mantelpiece, window, bed) with depthPlane in ["foreground","midground","background"].'
  ].join(' ')
}

export async function analyzeRoomAnchors ({ roomDataUrl, apiKey, visionModel, ceilingHeightCm } = {}) {
  try {
    const response = await globalThis.fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': SITE_REFERER,
        'X-Title': "L'Ecrin Maison"
      },
      body: JSON.stringify({
        model: visionModel || DEFAULT_VISION_MODEL,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: buildAnchorAnalysisPrompt(ceilingHeightCm) },
              { type: 'image_url', image_url: { url: roomDataUrl } }
            ]
          }
        ]
      })
    })

    if (!response.ok) {
      return createFallbackRoomAnalysis(ceilingHeightCm)
    }

    const data = await response.json().catch(() => null)
    const parsed = parseAnchorJson(extractMessageText(data))
    if (!parsed || typeof parsed !== 'object') {
      return createFallbackRoomAnalysis(ceilingHeightCm)
    }

    const rawAnchors = Array.isArray(parsed.anchors) ? parsed.anchors : []
    const anchors = []
    for (const item of rawAnchors) {
      if (anchors.length >= MAX_ANCHORS) {
        break
      }
      if (!item || typeof item !== 'object') {
        continue
      }
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 60) : ''
      if (!name) {
        continue
      }
      const estimatedHeightCm = clampAnchorCm(item.estimatedHeightCm)
      const estimatedWidthCm = clampAnchorCm(item.estimatedWidthCm)
      if (estimatedHeightCm === null && estimatedWidthCm === null) {
        continue
      }
      const location = typeof item.location === 'string' && item.location.trim()
        ? item.location.trim().slice(0, 60)
        : 'in room'
      const depthPlane = typeof item.depthPlane === 'string' && ALLOWED_DEPTH_PLANES.has(item.depthPlane)
        ? item.depthPlane
        : 'midground'

      anchors.push({
        name,
        estimatedHeightCm,
        estimatedWidthCm,
        location,
        depthPlane
      })
    }

    if (anchors.length === 0) {
      return createFallbackRoomAnalysis(ceilingHeightCm)
    }

    let estimatedCeilingCm = DEFAULT_CEILING_HEIGHT_CM
    if (ceilingHeightCm) {
      estimatedCeilingCm = ceilingHeightCm
    } else if (typeof parsed.estimatedCeilingCm === 'number' && Number.isFinite(parsed.estimatedCeilingCm)) {
      estimatedCeilingCm = Math.round(
        Math.min(MAX_CEILING_HEIGHT_CM, Math.max(MIN_CEILING_HEIGHT_CM, parsed.estimatedCeilingCm))
      )
    }

    const placementZones = Array.isArray(parsed.placementZones)
      ? parsed.placementZones
        .filter((zone) => typeof zone === 'string' && zone.trim().length > 0)
        .map((zone) => zone.trim().slice(0, 80))
        .slice(0, 4)
      : []

    return {
      anchors,
      estimatedCeilingCm,
      placementZones,
      fallback: false
    }
  } catch {
    return createFallbackRoomAnalysis(ceilingHeightCm)
  }
}

function formatCm (value) {
  return Math.round(value * 10) / 10
}

function formatRatio (numerator, denominator) {
  return (Math.round(((numerator / denominator) + Number.EPSILON) * 100) / 100).toFixed(2)
}

export function buildScaleGuidance ({ products = [], roomAnalysis, scaleAdjustment = 'true' } = {}) {
  const multiplier = SCALE_MULTIPLIERS[scaleAdjustment] ?? 1.0
  const anchors = Array.isArray(roomAnalysis?.anchors) ? roomAnalysis.anchors : []
  const ceilingCm = roomAnalysis?.estimatedCeilingCm || DEFAULT_CEILING_HEIGHT_CM
  const placementZones = Array.isArray(roomAnalysis?.placementZones) ? roomAnalysis.placementZones : []

  const heightAnchor = anchors.find((a) => typeof a.estimatedHeightCm === 'number' && a.estimatedHeightCm > 0) || {
    name: 'room ceiling',
    estimatedHeightCm: ceilingCm
  }
  const widthAnchor = anchors.find((a) => typeof a.estimatedWidthCm === 'number' && a.estimatedWidthCm > 0) || null

  const lines = []
  if (anchors.length > 0) {
    const anchorDescriptions = anchors.map((anchor) => {
      const dims = []
      if (anchor.estimatedHeightCm) {
        dims.push(`~${anchor.estimatedHeightCm} cm H`)
      }
      if (anchor.estimatedWidthCm) {
        dims.push(`~${anchor.estimatedWidthCm} cm W`)
      }
      return `${anchor.name} (${dims.join(' x ')}, ${anchor.location})`
    })
    lines.push(`Room scale references (ceiling ~${ceilingCm} cm): ${anchorDescriptions.join('; ')}.`)
  } else {
    lines.push(`Room scale reference: estimated ceiling height ~${ceilingCm} cm.`)
  }

  if (scaleAdjustment === 'smaller') {
    lines.push('User requested a slightly smaller visual presence (0.85x scale multiplier applied below).')
  } else if (scaleAdjustment === 'larger') {
    lines.push('User requested a slightly larger visual presence (1.15x scale multiplier applied below).')
  }

  for (const product of products) {
    const dims = product.dimensions
    if (!dims) {
      lines.push(`- ${product.name}: render at realistic real-world antique proportions relative to the room anchors.`)
      continue
    }

    const scaledH = dims.heightCm ? formatCm(dims.heightCm * multiplier) : null
    const scaledW = dims.widthCm ? formatCm(dims.widthCm * multiplier) : null
    const scaledD = dims.depthCm ? formatCm(dims.depthCm * multiplier) : null
    const scaledDia = dims.diameterCm ? formatCm(dims.diameterCm * multiplier) : null

    const dimSummaryParts = []
    if (scaledH) dimSummaryParts.push(`${scaledH} cm H`)
    if (scaledW) dimSummaryParts.push(`${scaledW} cm W`)
    if (scaledD) dimSummaryParts.push(`${scaledD} cm D`)
    if (scaledDia) dimSummaryParts.push(`${scaledDia} cm dia`)

    const ratioParts = []
    if (scaledH && heightAnchor?.estimatedHeightCm) {
      const ratio = formatRatio(scaledH, heightAnchor.estimatedHeightCm)
      ratioParts.push(`height ~${ratio}x the height of the ${heightAnchor.name} (~${heightAnchor.estimatedHeightCm} cm)`)
    }
    const horizontalCm = scaledW || scaledDia
    if (horizontalCm && widthAnchor?.estimatedWidthCm) {
      const ratio = formatRatio(horizontalCm, widthAnchor.estimatedWidthCm)
      const label = scaledW ? 'width' : 'diameter'
      ratioParts.push(`${label} ~${ratio}x the width of the ${widthAnchor.name} (~${widthAnchor.estimatedWidthCm} cm)`)
    }
    if (scaledD) {
      ratioParts.push(`depth ~${scaledD} cm`)
    }

    const dimLabel = dimSummaryParts.length > 0 ? ` (${dimSummaryParts.join(' x ')})` : ''
    const ratioText = ratioParts.length > 0
      ? ratioParts.join(', ')
      : 'match realistic antique proportions relative to the room anchors'
    lines.push(`- ${product.name}${dimLabel}: ${ratioText}.`)
  }

  if (placementZones.length > 0) {
    lines.push(`Suggested natural placement zones: ${placementZones.join(', ')}.`)
  }

  return lines.join('\n')
}

function buildStagingPrompt (products, roomAnalysis, scaleAdjustment) {
  const names = products.map((p) => p.name.trim()).join(', ')
  const scaleGuidance = buildScaleGuidance({ products, roomAnalysis, scaleAdjustment })
  return [
    `Place the following antique piece(s) naturally into the room shown in the first image: ${names}.`,
    'Strictly follow these real-world physical scale and proportion instructions:',
    scaleGuidance,
    'Preserve the room architecture, natural lighting, shadows, and perspective so each piece looks authentically staged in the space.',
    'Do not add unrelated objects or alter the room layout.'
  ].join('\n')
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
  const visionModel = env.OPENROUTER_VISION_MODEL ?? process.env.OPENROUTER_VISION_MODEL ?? DEFAULT_VISION_MODEL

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

  const {
    error: validationError,
    normalizedBase64,
    normalizedProducts,
    roomScale
  } = validatePostBody(req.body)
  if (validationError) {
    return res.status(400).json({ error: validationError })
  }

  const { roomImage } = req.body

  try {
    const productDataUrls = await Promise.all(
      normalizedProducts.map((product) => fetchProductImageDataUrl(product.imageUrl))
    )

    const roomDataUrl = `data:${roomImage.mimeType};base64,${normalizedBase64}`
    const roomAnalysis = await analyzeRoomAnchors({
      roomDataUrl,
      apiKey,
      visionModel,
      ceilingHeightCm: roomScale.ceilingHeightCm
    })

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
              {
                type: 'text',
                text: buildStagingPrompt(normalizedProducts, roomAnalysis, roomScale.scaleAdjustment)
              },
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
      remaining: Math.max(0, MAX_GENERATIONS - nextUsed),
      scaleContext: {
        anchors: roomAnalysis.anchors,
        ceilingHeightCm: roomAnalysis.estimatedCeilingCm,
        scaleAdjustment: roomScale.scaleAdjustment
      }
    })
  } catch (error) {
    console.error('Room staging error:', error?.message || error)
    return res.status(502).json({ error: 'Unable to generate staged room right now. Please try again.' })
  }
}
