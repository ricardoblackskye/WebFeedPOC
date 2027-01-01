import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ProductCard from '../components/ProductCard'

describe('ProductCard', () => {
  const mockProduct = {
    id: '1',
    name: 'Test Product',
    slug: 'test-product',
    description: 'Test Description',
    price: 99.99,
    image: null,
  }

  const mockAddToCart = vi.fn()

  beforeEach(() => {
    mockAddToCart.mockClear()
    localStorage.clear()
  })

  const renderCard = (product = mockProduct, extraProps = {}) => {
    return render(
      <MemoryRouter>
        <ProductCard
          product={product}
          onAddToCart={mockAddToCart}
          {...extraProps}
        />
      </MemoryRouter>
    )
  }

  it('renders product information', () => {
    renderCard()
    
    expect(screen.getByText('Test Product')).toBeDefined()
    expect(screen.getByText('Test Description')).toBeDefined()
    expect(screen.getByText('£99.99')).toBeDefined()
  })

  it('calls onAddToCart when button is clicked', () => {
    renderCard()
    
    const button = screen.getByText('Add to Cart')
    fireEvent.click(button)
    
    expect(mockAddToCart).toHaveBeenCalledWith(mockProduct)
    expect(mockAddToCart).toHaveBeenCalledTimes(1)
  })

  it('navigates to product page via link', () => {
    renderCard()

    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/products/test-product')
  })

  it('shows placeholder when no image', () => {
    renderCard()
    
    expect(screen.getByText('No Image')).toBeDefined()
  })

  it('shows View More link for long descriptions', () => {
    const longDescription = new Array(60).fill('word').join(' ')
    const productWithLongDesc = { ...mockProduct, description: longDescription }

    renderCard(productWithLongDesc)
    
    expect(screen.getByText('View More')).toBeDefined()
  })

  it('does not show View More for short descriptions', () => {
    renderCard()
    
    expect(screen.queryByText('View More')).toBeNull()
  })

  it('renders as article element', () => {
    const { container } = renderCard()
    
    const article = container.querySelector('article.product-card')
    expect(article).toBeDefined()
    expect(article).not.toBeNull()
  })

  it('toggles Save item button between unsaved and Saved using fallback storage', () => {
    renderCard()

    const saveButton = screen.getByRole('button', { name: 'Save item' })
    expect(saveButton.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(saveButton)
    expect(saveButton.textContent).toBe('Saved')
    expect(saveButton.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(saveButton)
    expect(saveButton.textContent).toBe('Save item')
    expect(saveButton.getAttribute('aria-pressed')).toBe('false')
  })

  it('calls onToggleSave and reflects isSaved prop when provided', () => {
    const onToggleSave = vi.fn()
    renderCard(mockProduct, { isSaved: true, onToggleSave })

    const saveButton = screen.getByRole('button', { name: 'Saved' })
    expect(saveButton.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(saveButton)
    expect(onToggleSave).toHaveBeenCalledWith(mockProduct)
    expect(onToggleSave).toHaveBeenCalledTimes(1)
  })
})
