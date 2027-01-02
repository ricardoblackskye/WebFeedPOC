import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchWixProducts, fetchWixProduct, fetchSitePromotion } from '../services/wixService'

// Mock the Wix SDK modules
const mockFind = vi.fn()
const mockLimit = vi.fn(() => ({ find: mockFind }))
const mockQueryProducts = vi.fn(() => ({ limit: mockLimit }))
const mockQueryCollections = vi.fn()
const mockGetProduct = vi.fn()
const mockItemsFind = vi.fn()
const mockItemsQuery = vi.fn(() => ({ find: mockItemsFind }))

vi.mock('@wix/sdk', () => ({
  createClient: vi.fn(() => ({
    products: {
      queryProducts: mockQueryProducts,
      getProduct: mockGetProduct,
    },
    collections: {
      queryCollections: mockQueryCollections,
    },
    items: {
      query: mockItemsQuery,
    },
  })),
  OAuthStrategy: vi.fn((config) => config),
}))

vi.mock('@wix/stores', () => ({
  products: {},
  collections: {},
}))

vi.mock('@wix/data', () => ({
  items: {},
}))

describe('wixService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('VITE_WIX_CLIENT_ID', 'test-client-id')
    
    // Default mock for collections query
    mockQueryCollections.mockReturnValue({
      find: vi.fn().mockResolvedValue({
        items: [
          { _id: 'col1', name: 'Furniture' },
          { _id: 'col2', name: 'Art' },
          { _id: 'antiques', name: 'Antiques' },
          { _id: 'promo', name: 'Promotions' },
        ]
      })
    })
  })

  describe('fetchWixProducts', () => {
    it('throws error when API credentials not configured', async () => {
      vi.stubEnv('VITE_WIX_CLIENT_ID', '')

      await expect(fetchWixProducts()).rejects.toThrow(
        'Wix API credentials not configured'
      )
    })

    it('fetches products successfully', async () => {
      mockFind.mockResolvedValueOnce({
        items: [
          {
            _id: '1',
            name: 'Product 1',
            description: 'Description 1',
            price: { price: 100 },
            media: { 
              mainMedia: { image: { url: 'https://example.com/image.jpg' } },
              items: [
                { image: { url: 'https://example.com/image1.jpg' } },
                { image: { url: 'https://example.com/image2.jpg' } },
              ]
            },
            productType: 'Furniture',
            collectionIds: ['antiques'],
            sku: 'SKU-001',
            stock: {
              trackInventory: true,
              quantity: 5,
              inStock: true,
            },
          },
        ],
        hasNext: () => false,
      })

      const products = await fetchWixProducts()

      expect(products).toHaveLength(1)
      expect(products[0]).toEqual({
        id: '1',
        name: 'Product 1',
        slug: 'product-1',
        description: 'Description 1',
        price: 100,
        image: 'https://example.com/image.jpg',
        images: ['https://example.com/image1.jpg', 'https://example.com/image2.jpg'],
        category: 'Antiques',
        categories: ['Antiques'],
        collections: ['antiques'],
        sku: 'SKU-001',
        stock: {
          trackInventory: true,
          quantity: 5,
          inStock: true,
        },
        hasVariants: false,
        seo: null,
      })
    })

    it('filters out products with productOptions (variants)', async () => {
      mockFind.mockResolvedValueOnce({
        items: [
          {
            _id: '1',
            name: 'Simple Product',
            description: '',
            price: { price: 100 },
            media: null,
            productType: 'Furniture',
            collectionIds: [],
            sku: null,
            stock: { trackInventory: false, quantity: 0, inStock: true },
            productOptions: [],
          },
          {
            _id: '2',
            name: 'Variant Product',
            description: '',
            price: { price: 200 },
            media: null,
            productType: 'Furniture',
            collectionIds: [],
            sku: null,
            stock: { trackInventory: false, quantity: 0, inStock: true },
            productOptions: [{ name: 'Condition', optionType: 'DROP_DOWN' }],
          },
        ],
        hasNext: () => false,
      })

      const products = await fetchWixProducts()

      expect(products).toHaveLength(1)
      expect(products[0].id).toBe('1')
      expect(products[0].hasVariants).toBe(false)
    })

    it('handles missing image gracefully', async () => {
      mockFind.mockResolvedValueOnce({
        items: [
          {
            _id: '1',
            name: 'Product 1',
            description: 'Description 1',
            price: { price: 100 },
            media: null,
            productType: 'Furniture',
            collectionIds: [],
            sku: null,
            stock: null,
          },
        ],
        hasNext: () => false,
      })

      const products = await fetchWixProducts()

      expect(products[0].image).toBeNull()
      expect(products[0].images).toEqual([])
      expect(products[0].stock).toEqual({
        trackInventory: false,
        quantity: 0,
        inStock: true,
      })
    })

    it('throws error on SDK failure', async () => {
      mockFind.mockRejectedValueOnce(new Error('SDK error'))

      await expect(fetchWixProducts()).rejects.toThrow('SDK error')
    })

    it('paginates through all results', async () => {
      const page2 = {
        items: [{ _id: '2', name: 'Product 2', description: '', price: { price: 200 }, media: null, productType: 'Art', collectionIds: ['col2'], sku: null, stock: { trackInventory: false, quantity: 0, inStock: true } }],
        hasNext: () => false,
      }

      mockFind.mockResolvedValueOnce({
        items: [{ _id: '1', name: 'Product 1', description: '', price: { price: 100 }, media: null, productType: 'Furniture', collectionIds: ['col1'], sku: null, stock: { trackInventory: true, quantity: 10, inStock: true } }],
        hasNext: () => true,
        next: vi.fn().mockResolvedValueOnce(page2),
      })

      const products = await fetchWixProducts()

      expect(products).toHaveLength(2)
      expect(products[0].id).toBe('1')
      expect(products[0].category).toBe('Furniture')
      expect(products[1].id).toBe('2')
      expect(products[1].category).toBe('Art')
      expect(products[0].images).toEqual([])
      expect(products[1].images).toEqual([])
    })

    it('resolves all collection names into categories for multi-collection products (#425)', async () => {
      mockFind.mockResolvedValueOnce({
        items: [
          {
            _id: 'promo-1',
            name: 'Walnut Cabinet',
            description: '',
            price: { price: 950 },
            media: null,
            productType: 'Furniture',
            collectionIds: ['col1', 'promo', 'unknown-id'],
            sku: null,
            stock: { trackInventory: false, quantity: 0, inStock: true },
          },
        ],
        hasNext: () => false,
      })

      const products = await fetchWixProducts()

      expect(products).toHaveLength(1)
      expect(products[0].category).toBe('Furniture')
      expect(products[0].categories).toEqual(['Furniture', 'Promotions'])
    })

    it('extracts seo metadata from product.seoData', async () => {
      mockFind.mockResolvedValueOnce({
        items: [
          {
            _id: 'seo-1',
            name: 'Teak Coffee Table',
            description: 'Mid century table',
            price: { price: 450 },
            media: null,
            productType: 'Furniture',
            collectionIds: ['col1'],
            sku: null,
            stock: { trackInventory: false, quantity: 0, inStock: true },
            seoData: {
              tags: [
                { type: 'title', children: 'Custom Teak Table SEO Title', disabled: false },
                {
                  type: 'meta',
                  props: { name: 'description', content: 'Custom Teak Table description.' },
                  disabled: false,
                },
                {
                  type: 'meta',
                  props: { property: 'og:title', content: 'Custom OG Title' },
                  disabled: false,
                },
              ],
            },
          },
        ],
        hasNext: () => false,
      })

      const products = await fetchWixProducts()

      expect(products[0].seo).toEqual({
        title: 'Custom Teak Table SEO Title',
        description: 'Custom Teak Table description.',
        ogTitle: 'Custom OG Title',
      })
    })
  })

  describe('fetchWixProduct', () => {
    it('fetches single product successfully', async () => {
      mockGetProduct.mockResolvedValueOnce({
        _id: '1',
        name: 'Product 1',
        description: 'Description 1',
        price: { price: 100 },
        media: { 
          mainMedia: { image: { url: 'https://example.com/image.jpg' } },
          items: [{ image: { url: 'https://example.com/image1.jpg' } }]
        },
        productType: 'Furniture',
        collectionIds: [],
        sku: 'SKU-001',
        stock: {
          trackInventory: true,
          quantity: 3,
          inStock: true,
        },
      })

      const product = await fetchWixProduct('1')

      expect(product).toEqual({
        id: '1',
        name: 'Product 1',
        slug: 'product-1',
        description: 'Description 1',
        price: 100,
        image: 'https://example.com/image.jpg',
        images: ['https://example.com/image1.jpg'],
        category: 'Furniture',
        categories: ['Furniture'],
        collections: [],
        sku: 'SKU-001',
        stock: {
          trackInventory: true,
          quantity: 3,
          inStock: true,
        },
        seo: null,
      })
    })

    it('extracts seo metadata from product.seoData', async () => {
      mockGetProduct.mockResolvedValueOnce({
        _id: 'seo-2',
        name: 'Antique Mirror',
        description: 'Gilded mirror',
        price: { price: 320 },
        media: null,
        productType: 'Art',
        collectionIds: ['col2'],
        sku: 'SKU-002',
        stock: { trackInventory: false, quantity: 0, inStock: true },
        seoData: {
          tags: [
            { type: 'title', children: 'Antique Mirror SEO', disabled: false },
            {
              type: 'meta',
              props: { name: 'description', content: 'Gilded French mirror.' },
              disabled: false,
            },
          ],
        },
      })

      const product = await fetchWixProduct('seo-2')

      expect(product.seo).toEqual({
        title: 'Antique Mirror SEO',
        description: 'Gilded French mirror.',
      })
    })

    it('throws error when API credentials not configured', async () => {
      vi.stubEnv('VITE_WIX_CLIENT_ID', '')

      await expect(fetchWixProduct('1')).rejects.toThrow(
        'Wix API credentials not configured'
      )
    })
  })

  describe('fetchSitePromotion', () => {
    it('queries SitePromotion collection and returns items', async () => {
      const promoItems = [
        {
          _id: 'promo-1',
          _publishStatus: 'PUBLISHED',
          isActive: true,
          title: '25% Off All Products',
        },
      ]
      mockItemsFind.mockResolvedValueOnce({ items: promoItems })

      const result = await fetchSitePromotion()

      expect(mockItemsQuery).toHaveBeenCalledWith('SitePromotion')
      expect(result).toEqual(promoItems)
    })

    it('throws error when API credentials not configured', async () => {
      vi.stubEnv('VITE_WIX_CLIENT_ID', '')

      await expect(fetchSitePromotion()).rejects.toThrow(
        'Wix API credentials not configured'
      )
    })

    it('throws error on SDK failure', async () => {
      mockItemsFind.mockRejectedValueOnce(new Error('Data SDK error'))

      await expect(fetchSitePromotion()).rejects.toThrow('Data SDK error')
    })
  })
})
