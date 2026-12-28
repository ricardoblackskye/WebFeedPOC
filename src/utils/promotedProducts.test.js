import { describe, it, expect } from 'vitest'
import { PROMOTIONS_CATEGORY, filterPromotedProducts } from './promotedProducts'

describe('filterPromotedProducts (#425)', () => {
  it('exports the promotions category key', () => {
    expect(PROMOTIONS_CATEGORY).toBe('promotions')
  })

  it('matches products with Promotions as a primary or secondary collection (case-insensitive)', () => {
    const products = [
      { id: '1', name: 'Primary Promo', category: 'Promotions', categories: ['Promotions', 'Lighting'] },
      { id: '2', name: 'Secondary Promo', category: 'Furniture', categories: ['Furniture', 'Promotions', 'All Products'] },
      { id: '3', name: 'Case/Space Promo', category: 'Art', categories: ['Art', '  promotions  '] },
      { id: '4', name: 'Legacy Category Only', category: 'Promotions' },
      { id: '5', name: 'Regular Item', category: 'Furniture', categories: ['Furniture', 'All Products'] }
    ]

    const promoted = filterPromotedProducts(products)
    expect(promoted.map((p) => p.id)).toEqual(['1', '2', '3', '4'])
  })

  it('returns an empty array when no products match or input is not an array', () => {
    expect(filterPromotedProducts([])).toEqual([])
    expect(filterPromotedProducts(null)).toEqual([])
    expect(filterPromotedProducts(undefined)).toEqual([])
    expect(filterPromotedProducts([
      null,
      { id: 'a', name: 'Lamp', category: 'Lighting', categories: ['Lighting'] }
    ])).toEqual([])
  })
})
