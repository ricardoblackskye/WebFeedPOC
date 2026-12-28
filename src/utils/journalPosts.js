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
