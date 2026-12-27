import { describe, it, expect } from 'vitest'
import { DEFAULT_HEADER_JEWEL_BOX, normalizeHeaderJewelBox } from './headerJewelBox'

const LIVE_WIX_ROW = {
  _id: '6a399fa0-06c6-4331-99c2-dcb1148aa47b',
  _publishStatus: 'PUBLISHED',
  title: 'Top Main Tile',
  description: '“An écrin is a jewel box—a sanctuary for things that endure.”',
  topTileMainImage: "wix:image://v1/77cdd2_a5e027e703df472c96ccfc57e3ba789d~mv2.webp/L'%C3%89crin%20Maison.webp#originWidth=1024&originHeight=1024",
  image1Text: 'This is the alt tag text for the top main image',
  image: 'wix:image://v1/77cdd2_0739fea62be4437d803ea385137d6016~mv2.webp/The%20Textile%20Archive.webp#originWidth=1024&originHeight=1024',
  imageAltText: ' 01 - The Textile Archive',
  image1Text1: '01 - The Textile Archive',
  image2: 'wix:image://v1/77cdd2_7b6f16ea1e3f4ea98f49c452ac6cbb78~mv2.webp/%20Earthenware%20&%20Clay.webp#originWidth=1024&originHeight=1024',
  image2AltText: '02 - Earthenware & Clay',
  image2Text: '02 - Earthenware & Clay'
}

describe('normalizeHeaderJewelBox (#426)', () => {
  const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

  it('maps all nine fields from the first published HeaderJewelBox row and suppresses tile1Caption', () => {
    const result = normalizeHeaderJewelBox([LIVE_WIX_ROW])

    expect(result).toEqual({
      description: '“An écrin is a jewel box—a sanctuary for things that endure.”',
      heroImage: `${WIX_MEDIA_BASE}/77cdd2_a5e027e703df472c96ccfc57e3ba789d~mv2.webp`,
      heroImageAlt: 'This is the alt tag text for the top main image',
      tile1Image: `${WIX_MEDIA_BASE}/77cdd2_0739fea62be4437d803ea385137d6016~mv2.webp`,
      tile1ImageAlt: '01 - The Textile Archive',
      tile1Text: '01 - The Textile Archive',
      tile1Caption: null,
      tile2Image: `${WIX_MEDIA_BASE}/77cdd2_7b6f16ea1e3f4ea98f49c452ac6cbb78~mv2.webp`,
      tile2ImageAlt: '02 - Earthenware & Clay',
      tile2Text: '02 - Earthenware & Clay',
      isFromWix: true
    })
  })

  it('skips DRAFT rows and selects the first PUBLISHED row (or row without _publishStatus)', () => {
    const draftRow = { ...LIVE_WIX_ROW, _id: 'draft-1', _publishStatus: 'DRAFT', description: 'Draft quote' }
    const publishedRow = { ...LIVE_WIX_ROW, _id: 'pub-1', _publishStatus: 'PUBLISHED', description: 'Published quote' }

    const result = normalizeHeaderJewelBox([draftRow, publishedRow])
    expect(result.description).toBe('Published quote')

    const noStatusResult = normalizeHeaderJewelBox([{ description: 'Unversioned row' }])
    expect(noStatusResult.description).toBe('Unversioned row')
  })

  it('returns null when collection is empty, non-array, or contains only non-published rows', () => {
    expect(normalizeHeaderJewelBox([])).toBeNull()
    expect(normalizeHeaderJewelBox(null)).toBeNull()
    expect(normalizeHeaderJewelBox([{ _id: 'draft-only', _publishStatus: 'DRAFT' }])).toBeNull()
  })

  it('falls back field-by-field to DEFAULT_HEADER_JEWEL_BOX when individual fields are blank or invalid', () => {
    const sparseRow = {
      _id: 'sparse-1',
      _publishStatus: 'PUBLISHED',
      description: '   ',
      topTileMainImage: 'not-a-valid-uri',
      image1Text: '',
      image: null,
      imageAltText: '  ',
      image1Text1: null,
      image2: '',
      image2AltText: undefined,
      image2Text: 'Custom Tile 2 Label'
    }

    const result = normalizeHeaderJewelBox([sparseRow])
    expect(result).toEqual({
      description: DEFAULT_HEADER_JEWEL_BOX.description,
      heroImage: DEFAULT_HEADER_JEWEL_BOX.heroImage,
      heroImageAlt: DEFAULT_HEADER_JEWEL_BOX.heroImageAlt,
      tile1Image: DEFAULT_HEADER_JEWEL_BOX.tile1Image,
      tile1ImageAlt: DEFAULT_HEADER_JEWEL_BOX.tile1ImageAlt,
      tile1Text: DEFAULT_HEADER_JEWEL_BOX.tile1Text,
      tile1Caption: null,
      tile2Image: DEFAULT_HEADER_JEWEL_BOX.tile2Image,
      tile2ImageAlt: DEFAULT_HEADER_JEWEL_BOX.tile2ImageAlt,
      tile2Text: 'Custom Tile 2 Label',
      isFromWix: true
    })
  })
})
