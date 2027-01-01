import { extractProductDimensions, formatDimensionsSummary } from './productDimensions'

export const MAX_STAGED_PRODUCTS = 3
export const MAX_ROOM_GENERATIONS = 5
export const SAVED_PRODUCTS_STORAGE_KEY = 'lecrin_saved_products'
export const STAGE_QUOTA_STORAGE_KEY = 'lecrin_stage_quota_used'

const VALID_DIMENSION_SOURCES = new Set(['parsed', 'mixed', 'default'])

function normalizeDimensions (dimensions) {
  if (!dimensions || typeof dimensions !== 'object') return null
  if (!VALID_DIMENSION_SOURCES.has(dimensions.source)) return null

  const toNullableCm = (val) => (typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : null)
  const normalized = {
    heightCm: toNullableCm(dimensions.heightCm),
    widthCm: toNullableCm(dimensions.widthCm),
    depthCm: toNullableCm(dimensions.depthCm),
    diameterCm: toNullableCm(dimensions.diameterCm),
    source: dimensions.source
  }

  const hasAny = normalized.heightCm !== null ||
    normalized.widthCm !== null ||
    normalized.depthCm !== null ||
    normalized.diameterCm !== null
  if (!hasAny) return null

  const summary = typeof dimensions.summary === 'string' && dimensions.summary.trim()
    ? dimensions.summary.trim()
    : formatDimensionsSummary(normalized)

  return {
    ...normalized,
    summary
  }
}

export function normalizeSavedProduct (product) {
  if (!product || typeof product !== 'object') return null

  const rawId = product.id !== undefined && product.id !== null ? String(product.id).trim() : ''
  const rawName = typeof product.name === 'string' ? product.name.trim() : ''

  if (!rawId || !rawName) return null

  const fallbackImage = Array.isArray(product.images) && typeof product.images[0] === 'string'
    ? product.images[0]
    : ''
  const image = typeof product.image === 'string' && product.image.trim()
    ? product.image.trim()
    : fallbackImage

  const price = typeof product.price === 'number' && Number.isFinite(product.price)
    ? product.price
    : null

  const dimensions = normalizeDimensions(product.dimensions) || extractProductDimensions(product)

  return {
    id: rawId,
    name: rawName,
    slug: typeof product.slug === 'string' ? product.slug.trim() : '',
    price,
    image,
    category: typeof product.category === 'string' ? product.category.trim() : '',
    dimensions
  }
}

function normalizeProductList (items) {
  if (!Array.isArray(items)) return []

  const seen = new Set()
  const result = []

  for (const item of items) {
    const normalized = normalizeSavedProduct(item)
    if (normalized && !seen.has(normalized.id)) {
      seen.add(normalized.id)
      result.push(normalized)
    }
  }

  return result
}

export function loadSavedProducts (storage) {
  if (!storage || typeof storage.getItem !== 'function') return []

  try {
    const raw = storage.getItem(SAVED_PRODUCTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return normalizeProductList(parsed)
  } catch {
    return []
  }
}

export function saveSavedProducts (storage, items) {
  const normalized = normalizeProductList(items)

  if (storage && typeof storage.setItem === 'function') {
    try {
      storage.setItem(SAVED_PRODUCTS_STORAGE_KEY, JSON.stringify(normalized))
    } catch {
      // Ignore storage write failures (e.g., private mode or quota exceeded)
    }
  }

  return normalized
}

export function toggleProductSelection (selectedIds, id, max = MAX_STAGED_PRODUCTS) {
  const current = Array.isArray(selectedIds) ? selectedIds : []
  const targetId = id !== undefined && id !== null ? String(id).trim() : ''

  if (!targetId) return [...current]

  if (current.includes(targetId)) {
    return current.filter((itemId) => itemId !== targetId)
  }

  const limit = typeof max === 'number' && Number.isFinite(max) && max > 0
    ? Math.floor(max)
    : MAX_STAGED_PRODUCTS

  if (current.length >= limit) {
    return [...current]
  }

  return [...current, targetId]
}

function clampQuota (value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return 0
  const floored = Math.floor(parsed)
  if (floored < 0) return 0
  if (floored > MAX_ROOM_GENERATIONS) return MAX_ROOM_GENERATIONS
  return floored
}

export function loadLocalQuotaUsed (storage) {
  if (!storage || typeof storage.getItem !== 'function') return 0

  try {
    const raw = storage.getItem(STAGE_QUOTA_STORAGE_KEY)
    if (raw === null || raw === undefined || raw === '') return 0
    return clampQuota(raw)
  } catch {
    return 0
  }
}

export function saveLocalQuotaUsed (storage, count) {
  const clamped = clampQuota(count)

  if (storage && typeof storage.setItem === 'function') {
    try {
      storage.setItem(STAGE_QUOTA_STORAGE_KEY, String(clamped))
    } catch {
      // Ignore storage write failures
    }
  }

  return clamped
}
