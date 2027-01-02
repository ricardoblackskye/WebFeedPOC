import { stripHtml } from './helpers'

function extractPlainText (value) {
  if (typeof value === 'string') return stripHtml(value)
  if (value && typeof value === 'object') {
    if (typeof value.plainText === 'string') {
      const plain = stripHtml(value.plainText)
      if (plain) return plain
    }
    if (typeof value.html === 'string') {
      return stripHtml(value.html)
    }
  }
  return ''
}

function isPublished (row) {
  const status = typeof row._publishStatus === 'string'
    ? row._publishStatus.trim().toUpperCase()
    : ''
  return !status || status === 'PUBLISHED'
}

function isWithinWindow (row, nowMs) {
  if (row.startDate != null && row.startDate !== '') {
    const startMs = new Date(row.startDate).getTime()
    if (Number.isNaN(startMs) || nowMs < startMs) return false
  }
  if (row.endDate != null && row.endDate !== '') {
    const endMs = new Date(row.endDate).getTime()
    if (Number.isNaN(endMs) || nowMs > endMs) return false
  }
  return true
}

function deriveBadgeLabel (row, title) {
  const explicit = extractPlainText(row.badgeLabel)
  if (explicit) return explicit

  const match = /(\d+)%\s*off/i.exec(title)
  if (match) return `${match[1]}% Off`

  return 'Sale'
}

/**
 * Selects the first active, published promotion row within [startDate, endDate]
 * and normalizes its fields for UI display.
 */
export function selectActivePromotion (rows, now = new Date()) {
  if (!Array.isArray(rows) || rows.length === 0) return null

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  if (Number.isNaN(nowMs)) return null

  const row = rows.find((item) => {
    if (!item || typeof item !== 'object') return false
    if (!isPublished(item)) return false
    if (item.isActive !== true && item.active !== true) return false
    return isWithinWindow(item, nowMs)
  })

  if (!row) return null

  const title = extractPlainText(row.title)
  const bannerText = extractPlainText(row.promotionDetails) || extractPlainText(row.bannerText)
  const productMessage = extractPlainText(row.productMessage) || extractPlainText(row.productNote) || bannerText
  const badgeLabel = deriveBadgeLabel(row, title)

  return {
    id: row._id || row.id || '',
    title,
    bannerText,
    productMessage,
    badgeLabel
  }
}
