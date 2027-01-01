const ENTITY_MAP = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&times;': '×',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&oslash;': 'Ø',
  '&#216;': 'Ø',
  '&#248;': 'Ø',
  '&ndash;': '-',
  '&mdash;': '-'
}

const CATEGORY_DEFAULTS = [
  { pattern: /\b(floor\s+lamp|standard\s+lamp)\b/i, heightCm: 165, widthCm: 40, depthCm: null },
  { pattern: /\b(table\s+lamp|desk\s+lamp|lamp)\b/i, heightCm: 52, widthCm: 30, depthCm: null },
  { pattern: /\b(tallboy|wardrobe|armoire|bookcase|cabinet|cupboard|vitrine)\b/i, heightCm: 140, widthCm: 70, depthCm: 45 },
  { pattern: /\b(bureau|desk|secretaire|writing\s+table)\b/i, heightCm: 98, widthCm: 75, depthCm: 45 },
  { pattern: /\b(armchair|bergere|fauteuil|chair)\b/i, heightCm: 92, widthCm: 62, depthCm: 60 },
  { pattern: /\b(chaise|sofa|settee|couch|loveseat)\b/i, heightCm: 80, widthCm: 175, depthCm: 75 },
  { pattern: /\b(coffee\s+table|low\s+table)\b/i, heightCm: 46, widthCm: 105, depthCm: 55 },
  { pattern: /\b(side\s+table|trestle\s+table|lamp\s+table|occasional\s+table|console|table)\b/i, heightCm: 58, widthCm: 55, depthCm: 45 },
  { pattern: /\b(footstool|ottoman|pouffe|stool)\b/i, heightCm: 45, widthCm: 48, depthCm: 40 },
  { pattern: /\b(mirror|painting|frame|artwork)\b/i, heightCm: 90, widthCm: 65, depthCm: null },
  { pattern: /\b(candelabra|centrepiece|centerpiece|urn|vase|jardiniere|bowl|figurine|sculpture|clock)\b/i, heightCm: 35, widthCm: 28, depthCm: null },
  { pattern: /\b(box|rack|scuttle|caddy|chest|trunk|basket)\b/i, heightCm: 35, widthCm: 42, depthCm: 30 }
]

const GENERIC_DEFAULT = { heightCm: 60, widthCm: 50, depthCm: 40 }

function round1 (value) {
  return Math.round(value * 10) / 10
}

function isPositiveFinite (value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function stripHtmlAndDecode (text) {
  if (typeof text !== 'string' || !text) return ''

  let cleaned = text.replace(/<[^>]*>/g, ' ')
  cleaned = cleaned.replace(
    /&(?:nbsp|amp|times|quot|#39|apos|oslash|#216|#248|ndash|mdash);/gi,
    (match) => ENTITY_MAP[match.toLowerCase()] || ' '
  )
  return cleaned.replace(/\s+/g, ' ').trim()
}

function convertToCm (rawValue, rawUnit) {
  const num = Number(rawValue)
  if (!Number.isFinite(num) || num <= 0) return null

  const unit = typeof rawUnit === 'string' ? rawUnit.trim().toLowerCase() : ''
  let cm
  if (unit === 'mm') {
    cm = round1(num * 0.1)
  } else if (unit === 'm') {
    cm = round1(num * 100)
  } else if (unit === 'in' || unit === 'inch' || unit === 'inches' || unit === '"') {
    cm = round1(num * 2.54)
  } else if (unit === 'ft' || unit === 'feet' || unit === 'foot' || unit === "'") {
    cm = round1(num * 30.48)
  } else {
    cm = round1(num)
  }

  return cm > 0 && cm <= 600 ? cm : null
}

function detectBlockUnit (text) {
  const cueMatch = /\b(?:dimensions?|measurements?|height|width|length|depth|diameter|dia\.?)\b|ø/i.exec(text)
  const scope = cueMatch ? text.slice(cueMatch.index) : text
  const unitRegex = /\b\d+(?:\.\d+)?\s*(mm|cm|m|inches|inch|in|feet|foot|ft)(?![a-z])|\b\d+(?:\.\d+)?\s*("|'(?!s\b))/gi
  const match = unitRegex.exec(scope)
  if (!match) return 'cm'
  return (match[1] || match[2] || 'cm').toLowerCase()
}

function pickCategoryDefault (product) {
  const haystack = `${product?.name || ''} ${product?.category || ''}`.trim()
  if (haystack) {
    for (const entry of CATEGORY_DEFAULTS) {
      if (entry.pattern.test(haystack)) {
        return {
          heightCm: entry.heightCm,
          widthCm: entry.widthCm,
          depthCm: entry.depthCm
        }
      }
    }
  }
  return { ...GENERIC_DEFAULT }
}

function parseLabeledDimensions (text, fallbackUnit) {
  const heightTokens = []
  const widthTokens = []
  const depthTokens = []
  const diaTokens = []

  const unitPattern = '(?:\\s*(mm|cm|m|inches|inch|in|feet|foot|ft)(?![a-z])|\\s*("|\\\'(?!s\\b)))?'

  const heightRegex = new RegExp(
    `(?:^|[\\s,;(&/×x])(?:(seat|arm|back|leg|inner|internal|drawer)\\s+)?height(?:\\s+(seat|arm|back|leg|inner|internal|drawer))?(?:\\s*[:=-]\\s*|\\s+)(\\d+(?:\\.\\d+)?)${unitPattern}`,
    'gi'
  )
  let match
  while ((match = heightRegex.exec(text)) !== null) {
    heightTokens.push({
      qualifier: match[1] || match[2] || null,
      value: match[3],
      unit: match[4] || match[5] || null
    })
  }

  const widthRegex = new RegExp(
    `(?:^|[\\s,;(&/×x])(?:(?:overall|total|max)\\s+)?(?:width|length)(?:\\s*[:=-]\\s*|\\s+)(\\d+(?:\\.\\d+)?)${unitPattern}`,
    'gi'
  )
  while ((match = widthRegex.exec(text)) !== null) {
    widthTokens.push({
      value: match[1],
      unit: match[2] || match[3] || null
    })
  }

  const depthRegex = new RegExp(
    `(?:^|[\\s,;(&/×x])(?:(?:centre|center|end|max|overall|total|seat)\\s+)?depth(?:\\s*[:=-]\\s*|\\s+)(\\d+(?:\\.\\d+)?)${unitPattern}`,
    'gi'
  )
  while ((match = depthRegex.exec(text)) !== null) {
    depthTokens.push({
      value: match[1],
      unit: match[2] || match[3] || null
    })
  }

  const diaRegex = new RegExp(
    `(?:^|[\\s,;(&/×x])(?:(?:diameter|dia\\.?)(?:\\s*[:=-]\\s*|\\s+)|ø\\s*[:=-]?\\s*)(\\d+(?:\\.\\d+)?)${unitPattern}`,
    'gi'
  )
  while ((match = diaRegex.exec(text)) !== null) {
    diaTokens.push({
      value: match[1],
      unit: match[2] || match[3] || null
    })
  }

  const allTokens = [...heightTokens, ...widthTokens, ...depthTokens, ...diaTokens]
  const tokenUnit = allTokens.find((t) => t.unit)?.unit
  const defaultUnit = tokenUnit ? tokenUnit.toLowerCase() : fallbackUnit

  const result = {
    heightCm: null,
    widthCm: null,
    depthCm: null,
    diameterCm: null
  }

  const secondaryHeights = []
  for (const token of heightTokens) {
    const cm = convertToCm(token.value, token.unit || defaultUnit)
    if (cm === null) continue
    if (token.qualifier) {
      secondaryHeights.push(cm)
    } else if (result.heightCm === null) {
      result.heightCm = cm
    }
  }
  if (result.heightCm === null && secondaryHeights.length > 0) {
    result.heightCm = Math.max(...secondaryHeights)
  }

  for (const token of widthTokens) {
    const cm = convertToCm(token.value, token.unit || defaultUnit)
    if (cm !== null && result.widthCm === null) {
      result.widthCm = cm
    }
  }

  const depths = []
  for (const token of depthTokens) {
    const cm = convertToCm(token.value, token.unit || defaultUnit)
    if (cm !== null) depths.push(cm)
  }
  if (depths.length > 0) {
    result.depthCm = Math.max(...depths)
  }

  for (const token of diaTokens) {
    const cm = convertToCm(token.value, token.unit || defaultUnit)
    if (cm !== null && result.diameterCm === null) {
      result.diameterCm = cm
    }
  }

  return result
}

function parseCompactDimensions (text, defaultUnit) {
  const unitGroup = '((?:mm|cm|m|inches|inch|in|feet|foot|ft)(?![a-z])|"|\'(?!s\\b))'
  const tripletRegex = new RegExp(
    `(?:^|[\\s,:;-])(?:h\\s*[:=-]?\\s*)?(\\d+(?:\\.\\d+)?)\\s*${unitGroup}?\\s*[x×]\\s*(?:w\\s*[:=-]?\\s*)?(\\d+(?:\\.\\d+)?)\\s*${unitGroup}?\\s*[x×]\\s*(?:d\\s*[:=-]?\\s*)?(\\d+(?:\\.\\d+)?)\\s*${unitGroup}?`,
    'i'
  )
  const triplet = tripletRegex.exec(text)
  if (triplet) {
    const explicitUnit = triplet[6] || triplet[4] || triplet[2]
    const hasDimensionCue = /\b(?:dimensions?|size|measurements?)\b/i.test(text) || /\bh\b/i.test(triplet[0])
    if (explicitUnit || hasDimensionCue) {
      const unit = explicitUnit || defaultUnit
      return {
        heightCm: convertToCm(triplet[1], triplet[2] || unit),
        widthCm: convertToCm(triplet[3], triplet[4] || unit),
        depthCm: convertToCm(triplet[5], triplet[6] || unit),
        diameterCm: null
      }
    }
  }

  const pairRegex = new RegExp(
    `(?:^|[\\s,:;-])(\\d+(?:\\.\\d+)?)\\s*${unitGroup}?\\s*[x×]\\s*(\\d+(?:\\.\\d+)?)\\s*${unitGroup}`,
    'i'
  )
  const pair = pairRegex.exec(text)
  if (pair) {
    const unit = pair[4] || pair[2] || defaultUnit
    return {
      heightCm: convertToCm(pair[1], pair[2] || unit),
      widthCm: convertToCm(pair[3], pair[4] || unit),
      depthCm: null,
      diameterCm: null
    }
  }

  return null
}

export function formatDimensionsSummary (dims) {
  if (!dims || typeof dims !== 'object') return ''

  const parts = []
  if (isPositiveFinite(dims.heightCm)) parts.push(String(round1(dims.heightCm)))
  if (isPositiveFinite(dims.widthCm)) parts.push(String(round1(dims.widthCm)))
  if (isPositiveFinite(dims.depthCm)) parts.push(String(round1(dims.depthCm)))
  if (isPositiveFinite(dims.diameterCm)) parts.push(`Ø${round1(dims.diameterCm)}`)

  if (parts.length === 0) return ''

  const body = `${parts.join(' × ')} cm`
  if (dims.source === 'default' || dims.source === 'mixed') {
    return `Est. ~${body}`
  }
  return body
}

export function extractProductDimensions (product) {
  const safeProduct = product && typeof product === 'object' ? product : {}
  const cleaned = stripHtmlAndDecode(safeProduct.description)
  const defaultUnit = detectBlockUnit(cleaned)

  let parsed = parseLabeledDimensions(cleaned, defaultUnit)
  const parsedCount = [parsed.heightCm, parsed.widthCm, parsed.depthCm, parsed.diameterCm]
    .filter((v) => v !== null).length

  if (parsedCount === 0) {
    const compact = parseCompactDimensions(cleaned, defaultUnit)
    if (compact) {
      parsed = compact
    }
  }

  const hasAnyParsed = [parsed.heightCm, parsed.widthCm, parsed.depthCm, parsed.diameterCm]
    .some((v) => v !== null)

  const fallback = pickCategoryDefault(safeProduct)

  let heightCm = parsed.heightCm
  let widthCm = parsed.widthCm
  let depthCm = parsed.depthCm
  const diameterCm = parsed.diameterCm
  let source = 'parsed'

  if (!hasAnyParsed) {
    heightCm = fallback.heightCm
    widthCm = fallback.widthCm
    depthCm = fallback.depthCm
    source = 'default'
  } else if (diameterCm === null && (heightCm === null || widthCm === null)) {
    if (heightCm === null) heightCm = fallback.heightCm
    if (widthCm === null) widthCm = fallback.widthCm
    if (depthCm === null && fallback.depthCm !== null) depthCm = fallback.depthCm
    source = 'mixed'
  }

  const result = {
    heightCm,
    widthCm,
    depthCm,
    diameterCm,
    source
  }

  return {
    ...result,
    summary: formatDimensionsSummary(result)
  }
}
