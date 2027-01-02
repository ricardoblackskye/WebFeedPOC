import { SITE_URL } from './structuredData'

const META_NAME_MAP = {
  description: 'description',
  keywords: 'keywords',
  robots: 'robots'
}

const META_PROPERTY_MAP = {
  'og:title': 'ogTitle',
  'og:description': 'ogDescription',
  'og:image': 'ogImage'
}

/**
 * Extracts normalized SEO metadata from Wix product `seoData.tags`.
 * Returns null if `seoData` is missing, has no tags, or yields no populated fields.
 */
export function extractWixSeo (seoData) {
  const tags = seoData?.tags
  if (!Array.isArray(tags) || tags.length === 0) {
    return null
  }

  const result = {}

  for (const tag of tags) {
    if (!tag || tag.disabled) continue

    if (tag.type === 'title') {
      const value = typeof tag.children === 'string' ? tag.children.trim() : ''
      if (value) {
        result.title = value
      }
      continue
    }

    if (tag.type === 'meta' && tag.props) {
      const content = typeof tag.props.content === 'string' ? tag.props.content.trim() : ''
      if (!content) continue

      const nameKey = META_NAME_MAP[tag.props.name]
      if (nameKey) {
        result[nameKey] = content
      }

      const propertyKey = META_PROPERTY_MAP[tag.props.property]
      if (propertyKey) {
        result[propertyKey] = content
      }
    }
  }

  return Object.keys(result).length > 0 ? result : null
}

/**
 * Resolves a relative or absolute path against the canonical SITE_URL.
 */
export function toAbsoluteUrl (path) {
  if (!path) {
    return `${SITE_URL}/`
  }

  if (/^https?:\/\//i.test(path)) {
    return path
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${SITE_URL}${normalizedPath}`
}
