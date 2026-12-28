import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  fetchCollection,
  fetchAboutUs,
  fetchAboutLEcrinMaison,
  fetchFooterPages,
  fetchHeaderJewelBox,
  fetchJournalPosts,
  fetchJournalCategories,
} from '../services/wixContentService'

// Mock the @wix/sdk and @wix/data modules
vi.mock('@wix/sdk', () => ({
  createClient: vi.fn(),
  OAuthStrategy: vi.fn(() => ({ type: 'oauth' })),
}))

vi.mock('@wix/data', () => ({
  items: { query: vi.fn() },
}))

import { createClient } from '@wix/sdk'

const mockItems = [
  { _id: '1', ownerName: 'Jane Doe', ownerBio: '<p>We love antiques.</p>' },
  { _id: '2', ownerName: 'John Smith', ownerBio: '<p>Meet the team.</p>' },
]

function makeFakeClient(resolvedItems) {
  return {
    items: {
      query: vi.fn().mockReturnValue({
        find: vi.fn().mockResolvedValue({ items: resolvedItems }),
      }),
    },
  }
}

describe('wixContentService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-client-id')
  })

  describe('fetchCollection', () => {
    it('returns items from a collection', async () => {
      const fakeClient = makeFakeClient(mockItems)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchCollection('AboutUs')

      expect(fakeClient.items.query).toHaveBeenCalledWith('AboutUs')
      expect(result).toEqual([
        { _id: '1', ownerName: 'Jane Doe', ownerBio: '<p>We love antiques.</p>' },
        { _id: '2', ownerName: 'John Smith', ownerBio: '<p>Meet the team.</p>' },
      ])
    })

    it('returns empty array when collection has no items', async () => {
      const fakeClient = makeFakeClient([])
      createClient.mockReturnValue(fakeClient)

      const result = await fetchCollection('EmptyCollection')

      expect(result).toEqual([])
    })

    it('throws and logs error when the API call fails', async () => {
      const fakeClient = {
        items: {
          query: vi.fn().mockReturnValue({
            find: vi.fn().mockRejectedValue(new Error('Network error')),
          }),
        },
      }
      createClient.mockReturnValue(fakeClient)
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await expect(fetchCollection('AboutUs')).rejects.toThrow('Network error')
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('"AboutUs"'),
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })

    it('throws when VITE_WIX_CONTENT_CLIENT_ID is not set', async () => {
      vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', '')

      await expect(fetchCollection('AboutUs')).rejects.toThrow(
        'VITE_WIX_CONTENT_CLIENT_ID is not configured'
      )
    })
  })

  describe('fetchAboutUs', () => {
    it('queries the AboutUs collection', async () => {
      const fakeClient = makeFakeClient(mockItems)
      createClient.mockReturnValue(fakeClient)

      await fetchAboutUs()

      expect(fakeClient.items.query).toHaveBeenCalledWith('AboutUs')
    })

    it('returns the same shape as fetchCollection("AboutUs")', async () => {
      const fakeClient = makeFakeClient(mockItems)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchAboutUs()

      expect(Array.isArray(result)).toBe(true)
      expect(result[0]).toHaveProperty('ownerName')
      expect(result[0]).toHaveProperty('ownerBio')
    })
  })

  describe('fetchFooterPages', () => {
    it('queries the FooterPages collection', async () => {
      const footerMock = [
        { _id: 'fp-1', _publishStatus: 'PUBLISHED', title: 'Privacy', content: '<p>Privacy</p>' },
      ]
      const fakeClient = makeFakeClient(footerMock)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchFooterPages()

      expect(fakeClient.items.query).toHaveBeenCalledWith('FooterPages')
      expect(result).toEqual(footerMock)
    })
  })

  describe('fetchHeaderJewelBox', () => {
    it('queries the HeaderJewelBox collection', async () => {
      const headerMock = [
        { _id: 'hj-1', _publishStatus: 'PUBLISHED', description: '“An écrin is a jewel box.”' },
      ]
      const fakeClient = makeFakeClient(headerMock)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchHeaderJewelBox()

      expect(fakeClient.items.query).toHaveBeenCalledWith('HeaderJewelBox')
      expect(result).toEqual(headerMock)
    })
  })

  describe('fetchAboutLEcrinMaison', () => {
    it('queries the AboutLEcrinMaison collection (#431)', async () => {
      const companyMock = [
        {
          _id: 'al-1',
          _publishStatus: 'PUBLISHED',
          title: "About L'Écrin Maison",
          description: 'Who are we?',
          aboutDetails: '<p>Rich company details</p>',
        },
      ]
      const fakeClient = makeFakeClient(companyMock)
      createClient.mockReturnValue(fakeClient)

      const result = await fetchAboutLEcrinMaison()

      expect(fakeClient.items.query).toHaveBeenCalledWith('AboutLEcrinMaison')
      expect(result).toEqual(companyMock)
    })
  })

  describe('fetchJournalPosts', () => {
    it('queries Blog/Posts and paginates through all pages (#432)', async () => {
      const page2 = {
        items: [{ _id: 'post-2', title: 'Second Post' }],
        hasNext: () => false,
      }
      const page1 = {
        items: [{ _id: 'post-1', title: 'First Post' }],
        hasNext: () => true,
        next: vi.fn().mockResolvedValue(page2),
      }
      const limitMock = vi.fn().mockReturnValue({ find: vi.fn().mockResolvedValue(page1) })
      const fakeClient = {
        items: {
          query: vi.fn().mockReturnValue({
            limit: limitMock,
            find: vi.fn().mockResolvedValue(page1),
          }),
        },
      }
      createClient.mockReturnValue(fakeClient)

      const result = await fetchJournalPosts()

      expect(fakeClient.items.query).toHaveBeenCalledWith('Blog/Posts')
      expect(limitMock).toHaveBeenCalledWith(50)
      expect(result).toEqual([
        { _id: 'post-1', title: 'First Post' },
        { _id: 'post-2', title: 'Second Post' },
      ])
    })
  })

  describe('fetchJournalCategories', () => {
    it('queries Blog/Categories and paginates through all pages (#432)', async () => {
      const page1 = {
        items: [
          { _id: 'cat-1', label: 'Homeware', slug: 'homeware' },
          { _id: 'cat-2', label: 'Textiles', slug: 'textiles' },
        ],
        hasNext: () => false,
      }
      const limitMock = vi.fn().mockReturnValue({ find: vi.fn().mockResolvedValue(page1) })
      const fakeClient = {
        items: {
          query: vi.fn().mockReturnValue({
            limit: limitMock,
            find: vi.fn().mockResolvedValue(page1),
          }),
        },
      }
      createClient.mockReturnValue(fakeClient)

      const result = await fetchJournalCategories()

      expect(fakeClient.items.query).toHaveBeenCalledWith('Blog/Categories')
      expect(limitMock).toHaveBeenCalledWith(50)
      expect(result).toEqual(page1.items)
    })
  })
})
