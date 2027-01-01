import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import StageProductsPage from './StageProductsPage'
import * as roomStagingService from '../services/roomStagingService'
import * as roomImageUtils from '../utils/roomImage'
import {
  SAVED_PRODUCTS_STORAGE_KEY,
  STAGE_QUOTA_STORAGE_KEY
} from '../utils/roomStaging'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

const SAMPLE_PRODUCTS = [
  {
    id: 'prod-1',
    name: '19th Century Stoneware Pitcher',
    slug: 'stoneware-pitcher',
    price: 185,
    image: `${WIX_MEDIA_BASE}/pitcher.jpg`,
    category: 'Ceramics'
  },
  {
    id: 'prod-2',
    name: 'Directoire Brass Candlesticks',
    slug: 'brass-candlesticks',
    price: 240,
    image: `${WIX_MEDIA_BASE}/candlesticks.jpg`,
    category: 'Lighting'
  },
  {
    id: 'prod-3',
    name: 'Aged Terracotta Amphora',
    slug: 'terracotta-amphora',
    price: 310,
    image: `${WIX_MEDIA_BASE}/amphora.jpg`,
    category: 'Ceramics'
  },
  {
    id: 'prod-4',
    name: 'Handwoven Linen Throw',
    slug: 'linen-throw',
    price: 120,
    image: `${WIX_MEDIA_BASE}/throw.jpg`,
    category: 'Textiles'
  }
]

function seedSavedProducts (products = SAMPLE_PRODUCTS) {
  window.localStorage.setItem(SAVED_PRODUCTS_STORAGE_KEY, JSON.stringify(products))
}

function renderPage () {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={['/stage-products']}>
        <StageProductsPage />
      </MemoryRouter>
    </HelmetProvider>
  )
}

describe('StageProductsPage (#436)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
    vi.spyOn(roomStagingService, 'fetchRoomStagingQuota').mockResolvedValue({
      used: 0,
      limit: 5,
      remaining: 5
    })
  })

  it('renders instructions, quota counter, and empty state link when no products are saved', async () => {
    renderPage()

    expect(screen.getByRole('heading', { level: 2, name: /stage a room/i })).toBeDefined()
    expect(screen.getByText(/5 of 5 generations remaining/i)).toBeDefined()
    expect(screen.getByText(/up to 3/i)).toBeDefined()

    const browseLink = screen.getByRole('link', { name: /browse the collection/i })
    expect(browseLink.getAttribute('href')).toBe('/#products')
  })

  it('renders saved products list, allows removing an item, and enforces max 3 checkboxes', async () => {
    seedSavedProducts(SAMPLE_PRODUCTS)
    renderPage()

    for (const product of SAMPLE_PRODUCTS) {
      expect(screen.getByText(product.name)).toBeDefined()
    }

    const checkbox1 = screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i })
    const checkbox2 = screen.getByRole('checkbox', { name: /directoire brass candlesticks/i })
    const checkbox3 = screen.getByRole('checkbox', { name: /aged terracotta amphora/i })
    const checkbox4 = screen.getByRole('checkbox', { name: /handwoven linen throw/i })

    fireEvent.click(checkbox1)
    fireEvent.click(checkbox2)
    fireEvent.click(checkbox3)

    expect(checkbox1.checked).toBe(true)
    expect(checkbox2.checked).toBe(true)
    expect(checkbox3.checked).toBe(true)
    expect(checkbox4.disabled).toBe(true)
    expect(screen.getByText(/maximum of 3 products selected/i)).toBeDefined()

    // Unchecking one re-enables the 4th checkbox
    fireEvent.click(checkbox3)
    expect(checkbox4.disabled).toBe(false)

    // Removing a saved product removes it from the list
    const removeButtons = screen.getAllByRole('button', { name: /remove/i })
    fireEvent.click(removeButtons[0])
    expect(screen.queryByText('19th Century Stoneware Pitcher')).toBeNull()
  })

  it('uploads a room photo, displays preview, and enables Add products when a product is selected', async () => {
    seedSavedProducts(SAMPLE_PRODUCTS.slice(0, 2))
    vi.spyOn(roomImageUtils, 'prepareRoomImage').mockResolvedValue({
      base64: 'cm9vbS1pbWFnZQ==',
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    })

    renderPage()

    // Select one product
    fireEvent.click(screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i }))

    // Add products button is not shown until a room image is loaded
    expect(screen.queryByRole('button', { name: /^add products$/i })).toBeNull()

    const fileInput = screen.getByLabelText(/choose a room photo/i)
    const file = new File(['room-bytes'], 'living-room.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const previewImg = await screen.findByAltText(/uploaded room preview/i)
    expect(previewImg.getAttribute('src')).toBe('data:image/jpeg;base64,cm9vbS1pbWFnZQ==')

    const addProductsBtn = screen.getByRole('button', { name: /^add products$/i })
    expect(addProductsBtn.disabled).toBe(false)

    // Removing photo clears preview
    fireEvent.click(screen.getByRole('button', { name: /remove photo/i }))
    expect(screen.queryByAltText(/uploaded room preview/i)).toBeNull()
  })

  it('stages selected products into the room, renders result with toggle & download, and decrements quota', async () => {
    seedSavedProducts(SAMPLE_PRODUCTS.slice(0, 2))
    vi.spyOn(roomImageUtils, 'prepareRoomImage').mockResolvedValue({
      base64: 'cm9vbS1pbWFnZQ==',
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    })
    const stageSpy = vi.spyOn(roomStagingService, 'stageRoomWithProducts').mockResolvedValue({
      imageBase64: 'c3RhZ2VkLWltYWdl',
      mimeType: 'image/png',
      used: 1,
      limit: 5,
      remaining: 4
    })

    renderPage()

    fireEvent.click(screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i }))

    const fileInput = screen.getByLabelText(/choose a room photo/i)
    const file = new File(['room-bytes'], 'living-room.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const addProductsBtn = await screen.findByRole('button', { name: /^add products$/i })
    fireEvent.click(addProductsBtn)

    await waitFor(() => {
      expect(stageSpy).toHaveBeenCalledWith({
        roomImage: {
          base64: 'cm9vbS1pbWFnZQ==',
          mimeType: 'image/jpeg'
        },
        products: [
          {
            name: '19th Century Stoneware Pitcher',
            imageUrl: `${WIX_MEDIA_BASE}/pitcher.jpg`,
            dimensions: expect.objectContaining({
              summary: expect.any(String)
            })
          }
        ],
        roomScale: {
          scaleAdjustment: 'true'
        }
      })
    })

    const stagedImg = await screen.findByAltText(/staged room result/i)
    expect(stagedImg.getAttribute('src')).toBe('data:image/png;base64,c3RhZ2VkLWltYWdl')
    expect(screen.getByText(/4 of 5 generations remaining/i)).toBeDefined()
    expect(window.localStorage.getItem(STAGE_QUOTA_STORAGE_KEY)).toBe('1')

    // Toggle Original vs Staged
    fireEvent.click(screen.getByRole('button', { name: /^original$/i }))
    expect(screen.getByAltText(/original room photo/i).getAttribute('src')).toBe(
      'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    )
    fireEvent.click(screen.getByRole('button', { name: /^staged$/i }))
    expect(screen.getByAltText(/staged room result/i).getAttribute('src')).toBe(
      'data:image/png;base64,c3RhZ2VkLWltYWdl'
    )

    // Clicking the staged result opens full-size ImageModal with Original/Staged navigation
    fireEvent.click(screen.getByRole('button', { name: /view staged room result full size/i }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,c3RhZ2VkLWltYWdl')

    // Previous button inside modal switches to the Original room image
    fireEvent.click(screen.getByRole('button', { name: /previous image/i }))
    expect(dialog.querySelector('img')?.getAttribute('src')).toBe('data:image/jpeg;base64,cm9vbS1pbWFnZQ==')

    // Escape closes the modal
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    // Clicking the uploaded room preview opens full-size ImageModal for the preview
    fireEvent.click(screen.getByRole('button', { name: /view uploaded room preview full size/i }))
    expect(screen.getByRole('dialog').querySelector('img')?.getAttribute('src')).toBe(
      'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    )
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }))
    expect(screen.queryByRole('dialog')).toBeNull()

    // Download link points to staged image
    const downloadLink = screen.getByRole('link', { name: /download staged room/i })
    expect(downloadLink.getAttribute('href')).toBe('data:image/png;base64,c3RhZ2VkLWltYWdl')
  })

  it('disables Add products and displays membership preview message when 5/5 quota is reached', async () => {
    seedSavedProducts(SAMPLE_PRODUCTS.slice(0, 1))
    window.localStorage.setItem(STAGE_QUOTA_STORAGE_KEY, '5')
    vi.spyOn(roomStagingService, 'fetchRoomStagingQuota').mockResolvedValue({
      used: 5,
      limit: 5,
      remaining: 0
    })
    vi.spyOn(roomImageUtils, 'prepareRoomImage').mockResolvedValue({
      base64: 'cm9vbS1pbWFnZQ==',
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    })

    renderPage()

    expect(screen.getByText(/0 of 5 generations remaining/i)).toBeDefined()
    expect(screen.getByText(/membership/i)).toBeDefined()

    fireEvent.click(screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i }))
    const fileInput = screen.getByLabelText(/choose a room photo/i)
    const file = new File(['room-bytes'], 'living-room.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const addProductsBtn = await screen.findByRole('button', { name: /^add products$/i })
    expect(addProductsBtn.disabled).toBe(true)
  })

  it('locks out Add products when server responds with 429 quota exceeded', async () => {
    seedSavedProducts(SAMPLE_PRODUCTS.slice(0, 1))
    vi.spyOn(roomImageUtils, 'prepareRoomImage').mockResolvedValue({
      base64: 'cm9vbS1pbWFnZQ==',
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    })
    const quotaError = new Error('You have reached the limit of 5 room stagings.')
    quotaError.status = 429
    quotaError.quota = { used: 5, limit: 5, remaining: 0 }
    vi.spyOn(roomStagingService, 'stageRoomWithProducts').mockRejectedValue(quotaError)

    renderPage()

    fireEvent.click(screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i }))
    const fileInput = screen.getByLabelText(/choose a room photo/i)
    const file = new File(['room-bytes'], 'living-room.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const addProductsBtn = await screen.findByRole('button', { name: /^add products$/i })
    fireEvent.click(addProductsBtn)

    expect(await screen.findByRole('alert')).toHaveTextContent(/limit of 5 room stagings/i)
    expect(screen.getByText(/0 of 5 generations remaining/i)).toBeDefined()
    expect(screen.getByText(/membership/i)).toBeDefined()
    expect(addProductsBtn.disabled).toBe(true)
  })

  it('renders cached product dimensions summary in the saved products list', () => {
    seedSavedProducts([
      {
        ...SAMPLE_PRODUCTS[0],
        dimensions: {
          heightCm: 102,
          widthCm: 57,
          depthCm: 43,
          diameterCm: null,
          source: 'parsed',
          summary: '102 × 57 × 43 cm'
        }
      }
    ])

    renderPage()

    expect(screen.getByText('102 × 57 × 43 cm')).toBeDefined()
  })

  it('passes optional ceiling height, scale adjustment, and product dimensions to stageRoomWithProducts', async () => {
    const productDimensions = {
      heightCm: 92,
      widthCm: 62,
      depthCm: 60,
      diameterCm: null,
      source: 'parsed',
      summary: '92 × 62 × 60 cm'
    }
    seedSavedProducts([
      {
        ...SAMPLE_PRODUCTS[0],
        dimensions: productDimensions
      }
    ])
    vi.spyOn(roomImageUtils, 'prepareRoomImage').mockResolvedValue({
      base64: 'cm9vbS1pbWFnZQ==',
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    })
    const stageSpy = vi.spyOn(roomStagingService, 'stageRoomWithProducts').mockResolvedValue({
      imageBase64: 'c3RhZ2VkLWltYWdl',
      mimeType: 'image/png',
      used: 1,
      limit: 5,
      remaining: 4,
      scaleContext: {
        anchors: [
          { name: 'door frame', estimatedHeightCm: 205 },
          { name: 'sofa', estimatedHeightCm: 85 }
        ],
        ceilingHeightCm: 260,
        scaleAdjustment: 'smaller'
      }
    })

    renderPage()

    fireEvent.click(screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i }))

    const fileInput = screen.getByLabelText(/choose a room photo/i)
    const file = new File(['room-bytes'], 'living-room.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const ceilingInput = await screen.findByLabelText(/ceiling height/i)
    fireEvent.change(ceilingInput, { target: { value: '260' } })

    const smallerBtn = screen.getByRole('button', { name: /^smaller$/i })
    fireEvent.click(smallerBtn)
    expect(smallerBtn.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: /^add products$/i }))

    await waitFor(() => {
      expect(stageSpy).toHaveBeenCalledWith({
        roomImage: {
          base64: 'cm9vbS1pbWFnZQ==',
          mimeType: 'image/jpeg'
        },
        products: [
          {
            name: '19th Century Stoneware Pitcher',
            imageUrl: `${WIX_MEDIA_BASE}/pitcher.jpg`,
            dimensions: productDimensions
          }
        ],
        roomScale: {
          ceilingHeightCm: 260,
          scaleAdjustment: 'smaller'
        }
      })
    })
  })

  it('renders the Scaled using note when scaleContext anchors are returned', async () => {
    seedSavedProducts(SAMPLE_PRODUCTS.slice(0, 1))
    vi.spyOn(roomImageUtils, 'prepareRoomImage').mockResolvedValue({
      base64: 'cm9vbS1pbWFnZQ==',
      mimeType: 'image/jpeg',
      previewUrl: 'data:image/jpeg;base64,cm9vbS1pbWFnZQ=='
    })
    vi.spyOn(roomStagingService, 'stageRoomWithProducts').mockResolvedValue({
      imageBase64: 'c3RhZ2VkLWltYWdl',
      mimeType: 'image/png',
      used: 1,
      limit: 5,
      remaining: 4,
      scaleContext: {
        anchors: [
          { name: 'door frame', estimatedHeightCm: 205 },
          { name: 'sofa', estimatedHeightCm: 85 }
        ],
        ceilingHeightCm: 250,
        scaleAdjustment: 'true'
      }
    })

    renderPage()

    fireEvent.click(screen.getByRole('checkbox', { name: /19th century stoneware pitcher/i }))
    const fileInput = screen.getByLabelText(/choose a room photo/i)
    const file = new File(['room-bytes'], 'living-room.jpg', { type: 'image/jpeg' })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const addProductsBtn = await screen.findByRole('button', { name: /^add products$/i })
    fireEvent.click(addProductsBtn)

    const scaleNote = await screen.findByText(/scaled using: door frame \(~205 cm\), sofa \(~85 cm\)/i)
    expect(scaleNote).toBeDefined()
  })
})
