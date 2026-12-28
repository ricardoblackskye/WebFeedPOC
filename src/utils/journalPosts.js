import { resolveWixImageUrl, generateSlug } from './helpers'

function toTimestamp (value) {
  if (!value) return 0
  const ts = Date.parse(value)
  return Number.isNaN(ts) ? 0 : ts
}

/**
 * Normalizes raw Wix Blog/Posts items and sorts them newest-first.
 */
export function normalizeJournalPosts (rawPosts) {
  if (!Array.isArray(rawPosts) || rawPosts.length === 0) return []

  return rawPosts
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const id = String(item._id || item.uuid || item.id || '')
      const title = typeof item.title === 'string' ? item.title.trim() : ''
      const rawSlug = typeof item.slug === 'string' ? item.slug.trim() : ''
      const slug = rawSlug || generateSlug(title) || id
      const publishedDate = item.publishedDate || item.lastPublishedDate || item.firstPublishedDate || ''

      return {
        id,
        title,
        slug,
        publishedDate,
        coverImage: resolveWixImageUrl(item.coverImage),
        coverImageDisplayed: item.coverImageDisplayed !== false,
        excerpt: typeof item.excerpt === 'string' ? item.excerpt.trim() : '',
        plainContent: typeof item.plainContent === 'string' ? item.plainContent : '',
        richContent: item.richContent && typeof item.richContent === 'object' ? item.richContent : null,
        timeToRead: typeof item.timeToRead === 'number' && Number.isFinite(item.timeToRead) ? item.timeToRead : null
      }
    })
    .filter((post) => post.id || post.title)
    .sort((a, b) => toTimestamp(b.publishedDate) - toTimestamp(a.publishedDate))
}

/**
 * Finds a normalized journal post by its slug (handling URL-encoded non-ASCII slugs).
 */
export function findJournalPostBySlug (posts, slug) {
  if (!Array.isArray(posts) || posts.length === 0 || !slug) return null

  const target = String(slug)
  let decoded = target
  try {
    decoded = decodeURIComponent(target)
  } catch {
    decoded = target
  }

  return posts.find((post) => post.slug === target || post.slug === decoded) || null
}

/**
 * Formats an ISO date string into a readable UK date (e.g. "28 December 2026").
 */
export function formatJournalDate (isoDate) {
  if (!isoDate) return ''
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date)
}

function extractMediaId (value) {
  if (typeof value !== 'string' || !value.trim()) return ''
  const trimmed = value.trim()
  const mediaMatch = /\/media\/([^/?#]+)/.exec(trimmed)
  if (mediaMatch) return mediaMatch[1]
  const wixMatch = /^wix:image:\/\/v1\/([^/#?]+)/.exec(trimmed)
  if (wixMatch) return wixMatch[1]
  return trimmed
}

/**
 * Returns true if the Ricos richContent tree already renders an inline IMAGE node
 * matching the given coverImage URL (prevents duplicating inline images as a top banner).
 */
export function richContentContainsImage (richContent, imageUrl) {
  if (!richContent || !Array.isArray(richContent.nodes) || !imageUrl) return false
  const targetId = extractMediaId(imageUrl)
  if (!targetId) return false

  const visit = (nodes) => {
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue
      if (node.type === 'IMAGE') {
        const src = node.imageData?.image?.src
        const candidates = [
          typeof src === 'string' ? src : null,
          src?.id,
          src?.url
        ].filter(Boolean)
        if (candidates.some((c) => extractMediaId(c) === targetId)) {
          return true
        }
      }
      if (Array.isArray(node.nodes) && node.nodes.length > 0 && visit(node.nodes)) {
        return true
      }
    }
    return false
  }

  return visit(richContent.nodes)
}
