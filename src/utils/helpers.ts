/**
 * Formats a price value to display format
 */
export function formatPrice (price: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP'
  }).format(price)
}

/**
 * Validates email format
 */
export function isValidEmail (email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

/**
 * Generates a unique ID
 */
export function generateId (): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
}

/**
 * Strips HTML tags from a string and decodes HTML entities, returning plain text
 */
export function stripHtml (html: string | null | undefined): string {
  if (!html) return ''

  // Remove HTML tags
  let text = html.replaceAll(/<[^>]*>/g, '')

  // Decode entities without requiring a browser DOM so SSR/prerender can run in Node.
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea')
    textarea.innerHTML = text
    text = textarea.value
  } else {
    text = text
      .replaceAll(/&nbsp;/gi, ' ')
      .replaceAll(/&amp;/gi, '&')
      .replaceAll(/&lt;/gi, '<')
      .replaceAll(/&gt;/gi, '>')
      .replaceAll(/&quot;/gi, '"')
      .replaceAll(/&#39;|&apos;/gi, "'")
      .replaceAll(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replaceAll(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
  }

  // Clean up extra whitespace
  return text.replaceAll(/\s+/g, ' ').trim()
}

/**
 * Generates a URL-friendly slug from a string
 */
export function generateSlug (text: string | null | undefined): string {
  if (!text) return ''
  return text
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
}

/**
 * Truncates text to a specified number of words
 */
export function truncateWords (text: string | null | undefined, maxWords: number = 50): string {
  if (!text) return ''
  const words = text.split(/\s+/)
  if (words.length <= maxWords) return text
  return words.slice(0, maxWords).join(' ') + '...'
}

/**
 * Converts a Wix media URI (wix:image://v1/<id>/...) or object to an HTTPS image URL.
 */
export function resolveWixImageUrl (raw: unknown): string | null {
  if (!raw) return null
  if (typeof raw === 'object') {
    const media = raw as { url?: unknown, src?: unknown }
    if (typeof media.url === 'string') {
      const resolved = resolveWixImageUrl(media.url)
      if (resolved) return resolved
    }
    if (typeof media.src === 'string') return resolveWixImageUrl(media.src)
    return null
  }
  if (typeof raw !== 'string') return null
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
  const match = /^wix:image:\/\/v1\/([^/#?]+)/.exec(raw)
  return match ? `https://static.wixstatic.com/media/${match[1]}` : null
}