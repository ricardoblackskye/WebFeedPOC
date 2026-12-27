import { resolveWixImageUrl } from '../utils/helpers'

export const DEFAULT_HEADER_JEWEL_BOX = {
  description: '“An écrin is a jewel box—a sanctuary for things that endure.”',
  heroImage: '/images/mock/hero-living-archive.svg',
  heroImageAlt: 'A terracotta urn and two candlesticks on a stone ledge beside a sunlit window',
  tile1Image: '/images/mock/tile-textile-archive.svg',
  tile1ImageAlt: 'Folded 18th century French linen and hemp textiles',
  tile1Text: '02 · The Textile Archive',
  tile1Caption: '18th Century French Linen\n& Hemp Textiles',
  tile2Image: '/images/mock/tile-earthenware.svg',
  tile2ImageAlt: 'Terracotta amphora on a pale stone ledge',
  tile2Text: '03 · Earthenware & Clay',
  isFromWix: false
}

function cleanText (value, fallback) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : fallback
}

function cleanImage (value, fallback) {
  return resolveWixImageUrl(value) || fallback
}

export function normalizeHeaderJewelBox (items) {
  if (!Array.isArray(items) || items.length === 0) return null

  const row = items.find((item) => {
    if (!item || typeof item !== 'object') return false
    const status = typeof item._publishStatus === 'string'
      ? item._publishStatus.trim().toUpperCase()
      : ''
    return !status || status === 'PUBLISHED'
  })

  if (!row) return null

  return {
    description: cleanText(row.description, DEFAULT_HEADER_JEWEL_BOX.description),
    heroImage: cleanImage(row.topTileMainImage, DEFAULT_HEADER_JEWEL_BOX.heroImage),
    heroImageAlt: cleanText(row.image1Text, DEFAULT_HEADER_JEWEL_BOX.heroImageAlt),
    tile1Image: cleanImage(row.image, DEFAULT_HEADER_JEWEL_BOX.tile1Image),
    tile1ImageAlt: cleanText(row.imageAltText, DEFAULT_HEADER_JEWEL_BOX.tile1ImageAlt),
    tile1Text: cleanText(row.image1Text1, DEFAULT_HEADER_JEWEL_BOX.tile1Text),
    tile1Caption: null,
    tile2Image: cleanImage(row.image2, DEFAULT_HEADER_JEWEL_BOX.tile2Image),
    tile2ImageAlt: cleanText(row.image2AltText, DEFAULT_HEADER_JEWEL_BOX.tile2ImageAlt),
    tile2Text: cleanText(row.image2Text, DEFAULT_HEADER_JEWEL_BOX.tile2Text),
    isFromWix: true
  }
}
