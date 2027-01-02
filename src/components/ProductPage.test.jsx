import { describe, it, expect, beforeEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { render, screen, fireEvent } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import ProductPage from './ProductPage'

vi.mock('../utils/helpers', () => ({
  stripHtml: (html) => (html || '').replace(/<[^>]*>/g, ''),
}))

vi.mock('../utils/structuredData', () => ({
  generateProductSchema: () => ({}),
  generateBreadcrumbSchema: () => ({}),
  SITE_NAME: 'WebFeedPOC',
}))

const productImages = ['https://example.com/camera.jpg', 'https://example.com/camera-2.jpg']

const mockProduct = {
  id: '1',
  name: 'Vintage Camera',
  slug: 'vintage-camera',
  description: '<p>A classic film camera.</p>',
  price: 199.99,
  image: 'https://example.com/camera.jpg',
  images: productImages,
  category: 'Cameras',
  stock: { trackInventory: false },
}

const renderProductPage = (product = mockProduct, extraProps = {}) => {
  const products = [product]
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[`/products/${product.slug}`]}>
        <Routes>
          <Route
            path="products/:slug"
            element={<ProductPage products={products} onAddToCart={() => {}} {...extraProps} />}
          />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  )
}

const readProductPageCss = () => {
  const moduleUrl = new URL(import.meta.url)
  const cssPath = moduleUrl.protocol === 'file:'
    ? fileURLToPath(new URL('./ProductPage.css', moduleUrl))
    : 'src/components/ProductPage.css'
  return readFileSync(cssPath, 'utf-8')
}

describe('ProductPage Image Modal', () => {
  it('clicking the main image opens the full-size image modal', () => {
    const { container } = renderProductPage()
    const mainImage = container.querySelector('.product-page-main-image')
    expect(mainImage).toBeTruthy()
    fireEvent.click(mainImage)
    const modalImage = container.querySelector('.image-modal-image')
    expect(modalImage).toBeTruthy()
    expect(modalImage.getAttribute('src')).toBe('https://example.com/camera.jpg')
  })

  it('closes the modal when the close button is clicked', () => {
    const { container } = renderProductPage()
    const mainImage = container.querySelector('.product-page-main-image')
    fireEvent.click(mainImage)
    const closeButton = container.querySelector('.image-modal-close')
    expect(closeButton).toBeTruthy()
    fireEvent.click(closeButton)
    expect(container.querySelector('.image-modal-image')).toBeNull()
  })

  it('navigates to next and previous images inside the modal', () => {
    const { container } = renderProductPage()
    fireEvent.click(container.querySelector('.product-page-main-image'))
    const navButtons = container.querySelectorAll('.image-modal-nav button')
    expect(navButtons.length).toBe(2)
    // Next
    fireEvent.click(navButtons[1])
    expect(container.querySelector('.image-modal-image').getAttribute('src')).toBe('https://example.com/camera-2.jpg')
    // Prev (wrap to last = index 0 in 2-image list)
    fireEvent.click(navButtons[0])
    expect(container.querySelector('.image-modal-image').getAttribute('src')).toBe('https://example.com/camera.jpg')
  })

  it('opens the image modal with the clicked image when a product image is clicked', () => {
    renderProductPage()
    expect(screen.queryByRole('dialog')).toBeNull()
    const triggers = screen.getAllByRole('button', { name: /view .* full size/i })
    fireEvent.click(triggers[1])
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('.image-modal-image').getAttribute('src')).toBe(productImages[1])
  })

  it('applies a zoom-in magnifier cursor to the product image', () => {
    renderProductPage()
    const trigger = screen.getAllByRole('button', { name: /view .* full size/i })[0]
    expect(trigger.classList.contains('product-image-trigger')).toBe(true)
    const css = readProductPageCss()
    expect(css).toMatch(/\.product-image-trigger\s*\{[^}]*cursor:\s*zoom-in/)
  })
})

describe('ProductPage Save item button', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('toggles Save item button between unsaved and Saved using fallback storage', () => {
    renderProductPage()

    const saveButton = screen.getByRole('button', { name: 'Save item' })
    expect(saveButton.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(saveButton)
    expect(saveButton.textContent).toBe('Saved')
    expect(saveButton.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(saveButton)
    expect(saveButton.textContent).toBe('Save item')
    expect(saveButton.getAttribute('aria-pressed')).toBe('false')
  })

  it('uses isSaved and onToggleSave props when provided', () => {
    const onToggleSave = vi.fn()
    renderProductPage(mockProduct, {
      isSaved: (id) => id === mockProduct.id,
      onToggleSave,
    })

    const saveButton = screen.getByRole('button', { name: 'Saved' })
    expect(saveButton.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(saveButton)
    expect(onToggleSave).toHaveBeenCalledWith(mockProduct)
    expect(onToggleSave).toHaveBeenCalledTimes(1)
  })
})

describe('ProductPage Promotion Note (#438)', () => {
  it('renders the promotion note directly under the price block when promotion.productMessage is provided', () => {
    const { container } = renderProductPage(mockProduct, {
      promotion: {
        id: 'promo-1',
        title: '10% Off',
        productMessage: '10% off at checkout — discount applied automatically.',
      },
    })

    const priceBlock = container.querySelector('.product-page-price')
    const promoNote = screen.getByRole('status')
    expect(promoNote.classList.contains('product-page-promo-note')).toBe(true)
    expect(promoNote.textContent).toBe('10% off at checkout — discount applied automatically.')
    expect(priceBlock.nextElementSibling).toBe(promoNote)
    // Catalog price stays unchanged
    expect(screen.getByText('£199.99')).toBeDefined()
  })

  it('does not render a promotion note when promotion is omitted or has no productMessage', () => {
    const { container, unmount } = renderProductPage()
    expect(container.querySelector('.product-page-promo-note')).toBeNull()
    unmount()

    const { container: emptyContainer } = renderProductPage(mockProduct, {
      promotion: { id: 'promo-2', title: 'Sale', productMessage: '' },
    })
    expect(emptyContainer.querySelector('.product-page-promo-note')).toBeNull()
  })
})
