import { describe, it, expect, vi } from 'vitest'
import {
  MAX_STAGED_PRODUCTS,
  MAX_ROOM_GENERATIONS,
  SAVED_PRODUCTS_STORAGE_KEY,
  STAGE_QUOTA_STORAGE_KEY,
  normalizeSavedProduct,
  loadSavedProducts,
  saveSavedProducts,
  toggleProductSelection,
  loadLocalQuotaUsed,
  saveLocalQuotaUsed
} from './roomStaging'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

function createMemoryStorage (initial = {}) {
  const store = new Map(Object.entries(initial))
  return {
    getItem: vi.fn((key) => (store.has(key) ? store.get(key) : null)),
    setItem: vi.fn((key, value) => {
      store.set(key, String(value))
    }),
    removeItem: vi.fn((key) => {
      store.delete(key)
    })
  }
}

describe('roomStaging utilities (#436)', () => {
  it('exports staging limits and storage keys', () => {
    expect(MAX_STAGED_PRODUCTS).toBe(3)
    expect(MAX_ROOM_GENERATIONS).toBe(5)
    expect(SAVED_PRODUCTS_STORAGE_KEY).toBe('lecrin_saved_products')
    expect(STAGE_QUOTA_STORAGE_KEY).toBe('lecrin_stage_quota_used')
  })

  describe('normalizeSavedProduct', () => {
    it('returns a normalized product object with expected fields and extracted dimensions', () => {
      const imageUrl = `${WIX_MEDIA_BASE}/sample-chair.jpg`
      const normalized = normalizeSavedProduct({
        id: 'prod-1',
        name: 'Louis XVI Armchair',
        slug: 'louis-xvi-armchair',
        price: 1250,
        image: imageUrl,
        category: 'Furniture',
        description: 'Dimensions Height- 98cm Width- 64cm Depth- 58cm',
        sku: 'ANT-001'
      })

      expect(normalized).toEqual({
        id: 'prod-1',
        name: 'Louis XVI Armchair',
        slug: 'louis-xvi-armchair',
        price: 1250,
        image: imageUrl,
        category: 'Furniture',
        dimensions: {
          heightCm: 98,
          widthCm: 64,
          depthCm: 58,
          diameterCm: null,
          source: 'parsed',
          summary: '98 × 64 × 58 cm'
        }
      })
    })

    it('preserves existing valid dimensions without re-parsing', () => {
      const existingDims = {
        heightCm: 102,
        widthCm: 57,
        depthCm: 43,
        diameterCm: null,
        source: 'parsed',
        summary: '102 × 57 × 43 cm'
      }
      const normalized = normalizeSavedProduct({
        id: 'prod-2',
        name: 'Chesterfield Armchair',
        dimensions: existingDims
      })

      expect(normalized.dimensions).toEqual(existingDims)
    })

    it('falls back to first image in images array and defaults optional fields', () => {
      const fallbackUrl = `${WIX_MEDIA_BASE}/fallback-vase.jpg`
      const normalized = normalizeSavedProduct({
        id: 42,
        name: '  Porcelain Vase  ',
        images: [fallbackUrl]
      })

      expect(normalized).toEqual({
        id: '42',
        name: 'Porcelain Vase',
        slug: '',
        price: null,
        image: fallbackUrl,
        category: '',
        dimensions: {
          heightCm: 35,
          widthCm: 28,
          depthCm: null,
          diameterCm: null,
          source: 'default',
          summary: 'Est. ~35 × 28 cm'
        }
      })
    })

    it('returns null for invalid product inputs', () => {
      expect(normalizeSavedProduct(null)).toBeNull()
      expect(normalizeSavedProduct(undefined)).toBeNull()
      expect(normalizeSavedProduct('prod-1')).toBeNull()
      expect(normalizeSavedProduct({})).toBeNull()
      expect(normalizeSavedProduct({ id: '', name: 'Chair' })).toBeNull()
      expect(normalizeSavedProduct({ id: '1', name: '   ' })).toBeNull()
    })
  })

  describe('loadSavedProducts / saveSavedProducts', () => {
    it('saves and loads normalized products from storage', () => {
      const storage = createMemoryStorage()
      const img = `${WIX_MEDIA_BASE}/mirror.jpg`
      const items = [
        {
          id: 'p1',
          name: 'Gilt Mirror',
          slug: 'gilt-mirror',
          price: 680,
          image: img,
          category: 'Decorative Arts',
          description: 'Height: 95 cm Width: 70 cm',
          extra: 'ignored'
        },
        null,
        { id: '', name: 'Invalid' }
      ]

      const saved = saveSavedProducts(storage, items)
      expect(saved).toEqual([
        {
          id: 'p1',
          name: 'Gilt Mirror',
          slug: 'gilt-mirror',
          price: 680,
          image: img,
          category: 'Decorative Arts',
          dimensions: {
            heightCm: 95,
            widthCm: 70,
            depthCm: null,
            diameterCm: null,
            source: 'parsed',
            summary: '95 × 70 cm'
          }
        }
      ])
      expect(storage.setItem).toHaveBeenCalledWith(
        SAVED_PRODUCTS_STORAGE_KEY,
        JSON.stringify(saved)
      )

      const loaded = loadSavedProducts(storage)
      expect(loaded).toEqual(saved)
    })

    it('safely handles missing, corrupt, or non-array JSON in storage', () => {
      expect(loadSavedProducts(null)).toEqual([])
      expect(loadSavedProducts(undefined)).toEqual([])
      expect(loadSavedProducts(createMemoryStorage())).toEqual([])

      const corruptStorage = createMemoryStorage({
        [SAVED_PRODUCTS_STORAGE_KEY]: '{not-valid-json'
      })
      expect(loadSavedProducts(corruptStorage)).toEqual([])

      const nonArrayStorage = createMemoryStorage({
        [SAVED_PRODUCTS_STORAGE_KEY]: JSON.stringify({ id: '1' })
      })
      expect(loadSavedProducts(nonArrayStorage)).toEqual([])
    })

    it('handles storage exceptions without throwing', () => {
      const throwingStorage = {
        getItem: vi.fn(() => {
          throw new Error('SecurityError')
        }),
        setItem: vi.fn(() => {
          throw new Error('QuotaExceededError')
        })
      }

      expect(loadSavedProducts(throwingStorage)).toEqual([])
      expect(saveSavedProducts(throwingStorage, [{ id: '1', name: 'Lamp' }])).toEqual([
        {
          id: '1',
          name: 'Lamp',
          slug: '',
          price: null,
          image: '',
          category: '',
          dimensions: {
            heightCm: 52,
            widthCm: 30,
            depthCm: null,
            diameterCm: null,
            source: 'default',
            summary: 'Est. ~52 × 30 cm'
          }
        }
      ])
    })
  })

  describe('toggleProductSelection', () => {
    it('adds up to 3 products and ignores a 4th when already at max', () => {
      let selected = []
      selected = toggleProductSelection(selected, 'p1')
      expect(selected).toEqual(['p1'])

      selected = toggleProductSelection(selected, 'p2')
      expect(selected).toEqual(['p1', 'p2'])

      selected = toggleProductSelection(selected, 'p3')
      expect(selected).toEqual(['p1', 'p2', 'p3'])

      const unchanged = toggleProductSelection(selected, 'p4')
      expect(unchanged).toEqual(['p1', 'p2', 'p3'])
    })

    it('removes a product when already selected', () => {
      const selected = toggleProductSelection(['p1', 'p2', 'p3'], 'p2')
      expect(selected).toEqual(['p1', 'p3'])
    })

    it('respects a custom max and handles invalid inputs', () => {
      expect(toggleProductSelection(['p1', 'p2'], 'p3', 2)).toEqual(['p1', 'p2'])
      expect(toggleProductSelection(null, 'p1')).toEqual(['p1'])
      expect(toggleProductSelection(['p1'], '')).toEqual(['p1'])
      expect(toggleProductSelection(['p1'], null)).toEqual(['p1'])
    })
  })

  describe('loadLocalQuotaUsed / saveLocalQuotaUsed', () => {
    it('returns 0 when storage is missing, empty, or corrupt', () => {
      expect(loadLocalQuotaUsed(null)).toBe(0)
      expect(loadLocalQuotaUsed(createMemoryStorage())).toBe(0)
      expect(loadLocalQuotaUsed(createMemoryStorage({
        [STAGE_QUOTA_STORAGE_KEY]: 'not-a-number'
      }))).toBe(0)
    })

    it('clamps loaded and saved quota values to [0, 5]', () => {
      const storage = createMemoryStorage()

      expect(saveLocalQuotaUsed(storage, -3)).toBe(0)
      expect(loadLocalQuotaUsed(storage)).toBe(0)

      expect(saveLocalQuotaUsed(storage, 2)).toBe(2)
      expect(loadLocalQuotaUsed(storage)).toBe(2)

      expect(saveLocalQuotaUsed(storage, 99)).toBe(5)
      expect(loadLocalQuotaUsed(storage)).toBe(5)

      const overMaxStorage = createMemoryStorage({
        [STAGE_QUOTA_STORAGE_KEY]: '12'
      })
      expect(loadLocalQuotaUsed(overMaxStorage)).toBe(5)

      const underMinStorage = createMemoryStorage({
        [STAGE_QUOTA_STORAGE_KEY]: '-4'
      })
      expect(loadLocalQuotaUsed(underMinStorage)).toBe(0)
    })
  })
})
