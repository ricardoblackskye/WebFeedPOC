import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useWixHeaderContent } from './useWixHeaderContent'
import { DEFAULT_HEADER_JEWEL_BOX } from '../data/headerJewelBox'
import { createQueryWrapper } from '../test-utils'
import * as wixContentService from '../services/wixContentService'

describe('useWixHeaderContent (#426)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('returns DEFAULT_HEADER_JEWEL_BOX synchronously without fetching when VITE_WIX_CONTENT_CLIENT_ID is unset', () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', '')
    const spy = vi.spyOn(wixContentService, 'fetchHeaderJewelBox')

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    expect(result.current.headerLoading).toBe(false)
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
    expect(result.current.headerError).toBeNull()
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not fetch and returns DEFAULT_HEADER_JEWEL_BOX when enabled is false (non-home routes)', () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    const spy = vi.spyOn(wixContentService, 'fetchHeaderJewelBox')

    const { result } = renderHook(
      () => useWixHeaderContent({ enabled: false }),
      { wrapper: createQueryWrapper() }
    )

    expect(result.current.headerLoading).toBe(false)
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
    expect(spy).not.toHaveBeenCalled()
  })

  it('exposes headerLoading=true while pending and resolves normalized Wix content on success', async () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    vi.spyOn(wixContentService, 'fetchHeaderJewelBox').mockResolvedValue([
      {
        _id: 'row-1',
        _publishStatus: 'PUBLISHED',
        description: '“Live Wix Quote”',
        topTileMainImage: 'https://www.lecrinmaison.co.uk/media/hero.webp',
        image1Text: 'Hero alt from Wix',
        image: 'https://www.lecrinmaison.co.uk/media/tile1.webp',
        imageAltText: 'Tile 1 alt from Wix',
        image1Text1: '01 - The Textile Archive',
        image2: 'https://www.lecrinmaison.co.uk/media/tile2.webp',
        image2AltText: 'Tile 2 alt from Wix',
        image2Text: '02 - Earthenware & Clay',
      },
    ])

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    expect(result.current.headerLoading).toBe(true)
    expect(result.current.headerContent).toBeNull()

    await waitFor(() => {
      expect(result.current.headerLoading).toBe(false)
    })

    expect(result.current.headerError).toBeNull()
    expect(result.current.headerContent).toEqual({
      description: '“Live Wix Quote”',
      heroImage: 'https://www.lecrinmaison.co.uk/media/hero.webp',
      heroImageAlt: 'Hero alt from Wix',
      tile1Image: 'https://www.lecrinmaison.co.uk/media/tile1.webp',
      tile1ImageAlt: 'Tile 1 alt from Wix',
      tile1Text: '01 - The Textile Archive',
      tile1Caption: null,
      tile2Image: 'https://www.lecrinmaison.co.uk/media/tile2.webp',
      tile2ImageAlt: 'Tile 2 alt from Wix',
      tile2Text: '02 - Earthenware & Clay',
      isFromWix: true,
    })
  })

  it('falls back to DEFAULT_HEADER_JEWEL_BOX when fetch rejects or returns empty rows', async () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    vi.spyOn(wixContentService, 'fetchHeaderJewelBox').mockRejectedValue(new Error('WDE0025'))

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    await waitFor(() => {
      expect(result.current.headerLoading).toBe(false)
    })

    expect(result.current.headerError).toBe('WDE0025')
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
  })

  it('falls back to DEFAULT_HEADER_JEWEL_BOX when collection has zero published rows', async () => {
    vi.stubEnv('VITE_WIX_CONTENT_CLIENT_ID', 'test-content-client-id')
    vi.spyOn(wixContentService, 'fetchHeaderJewelBox').mockResolvedValue([])

    const { result } = renderHook(() => useWixHeaderContent(), { wrapper: createQueryWrapper() })

    await waitFor(() => {
      expect(result.current.headerLoading).toBe(false)
    })

    expect(result.current.headerError).toBeNull()
    expect(result.current.headerContent).toEqual(DEFAULT_HEADER_JEWEL_BOX)
  })
})
