import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import App from './App'
import HomePage from './pages/HomePage'
import * as wixHook from './hooks/useWixProducts'
import * as wixHeaderHook from './hooks/useWixHeaderContent'
import * as sitePromotionHook from './hooks/useSitePromotion'
import * as featureFlags from './utils/featureFlags'
import { DEFAULT_HEADER_JEWEL_BOX } from './data/headerJewelBox'

// Mock Stripe
vi.mock('@stripe/stripe-js', () => ({
  loadStripe: vi.fn(() => Promise.resolve(null)),
}))

vi.mock('./hooks/useWixHeaderContent', async () => {
  const { DEFAULT_HEADER_JEWEL_BOX: defaults } = await import('./data/headerJewelBox')
  return {
    useWixHeaderContent: vi.fn(() => ({
      headerContent: defaults,
      headerLoading: false,
      headerError: null,
    })),
  }
})

vi.mock('./hooks/useSitePromotion', () => ({
  useSitePromotion: vi.fn(() => ({
    promotion: null,
    loading: false,
  })),
}))

function renderApp(initialEntries = ['/']) {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/" element={<App />}>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  )
}

describe('App Integration Tests', () => {
  it('renders main components', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    expect(screen.getByRole('heading', { level: 1, name: /L'Écrin Maison/i })).toBeDefined()
    expect(document.querySelector('img[src="/images/brand-wordmark-gold.png"]')).not.toBeNull()
    expect(screen.getByText('Shopping Cart')).toBeDefined()
  })

  it('displays products from hook', () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Test Product',
        slug: 'test-product',
        description: 'Test description',
        price: 100,
        image: null,
        category: 'Test Category',
      },
    ]

    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    renderApp()

    expect(screen.getByText('Test Product')).toBeDefined()
  })

  it('adds product to cart', async () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Test Product',
        slug: 'test-product',
        description: 'Test description',
        price: 100,
        image: null,
        category: 'Test Category',
      },
    ]

    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    renderApp()

    const addButton = screen.getByText('Add to Cart')
    fireEvent.click(addButton)

    await waitFor(() => {
      const cart = screen.getByText('Shopping Cart').closest('.cart')
      expect(cart.textContent).toContain('Test Product')
      expect(cart.textContent).toContain('£100.00')
    })
  })

  it('filters products by category', async () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Furniture Item',
        slug: 'furniture-item',
        description: 'A chair',
        price: 100,
        image: null,
        category: 'Furniture',
      },
      {
        id: '2',
        name: 'Lighting Item',
        slug: 'lighting-item',
        description: 'A lamp',
        price: 50,
        image: null,
        category: 'Lighting',
      },
    ]

    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    renderApp()

    // Initially shows all products
    expect(screen.getByText('Furniture Item')).toBeDefined()
    expect(screen.getByText('Lighting Item')).toBeDefined()

    // Click Furniture category
    const furnitureButton = screen.getByText('Furniture')
    fireEvent.click(furnitureButton)

    await waitFor(() => {
      expect(screen.getByText('Furniture Item')).toBeDefined()
      expect(screen.queryByText('Lighting Item')).toBeNull()
    })
  })

  it('displays loading state', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: true,
      error: null,
    })

    renderApp()

    expect(screen.getByText('Loading products...')).toBeDefined()
  })

  it('displays error message', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: 'API Error',
    })

    renderApp()

    expect(screen.getByText('Using demo products (Wix not configured)')).toBeDefined()
  })

  it('updates cart quantity', async () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Test Product',
        slug: 'test-product',
        description: 'Test description',
        price: 100,
        image: null,
        category: 'Test Category',
      },
    ]

    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    renderApp()

    const addButton = screen.getByText('Add to Cart')
    fireEvent.click(addButton)

    await waitFor(() => {
      const cart = screen.getByText('Shopping Cart').closest('.cart')
      const quantityElement = cart.querySelector('.quantity')
      expect(quantityElement.textContent).toBe('1')
    })

    const plusButton = screen.getByText('+')
    fireEvent.click(plusButton)

    await waitFor(() => {
      const cart = screen.getByText('Shopping Cart').closest('.cart')
      const quantityElement = cart.querySelector('.quantity')
      expect(quantityElement.textContent).toBe('2')
    })
  })

  it('removes item from cart', async () => {
    const mockProducts = [
      {
        id: '1',
        name: 'Test Product',
        slug: 'test-product',
        description: 'Test description',
        price: 100,
        image: null,
        category: 'Test Category',
      },
    ]

    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: mockProducts,
      loading: false,
      error: null,
    })

    renderApp()

    const addButton = screen.getByText('Add to Cart')
    fireEvent.click(addButton)

    await waitFor(() => {
      expect(screen.getByText('Remove')).toBeDefined()
    })

    const removeButton = screen.getByText('Remove')
    fireEvent.click(removeButton)

    await waitFor(() => {
      expect(screen.getByText('Your cart is empty')).toBeDefined()
    })
  })

  it('renders footer', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    expect(screen.getByText(/All rights reserved/)).toBeDefined()
  })

  it('nav-toggle collapses and expands the primary nav', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    const toggle = screen.getByRole('button', { name: /toggle navigation menu/i })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
  })
})

describe('Cart drawer controls', () => {
  it('renders a cart toggle button collapsed (aria-expanded false) by default', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    const cartToggle = screen.getByRole('button', { name: /^cart/i })
    expect(cartToggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('cart badge reflects the number of items in the cart', async () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })
    localStorage.setItem(
      'antiques_cart',
      JSON.stringify([{ id: '1', name: 'A', price: 10, quantity: 2, category: 'x' }])
    )

    renderApp()

    await waitFor(() => {
      const badge = document.querySelector('.cart-badge')
      expect(badge).not.toBeNull()
      expect(badge.textContent).toBe('2')
    })
  })

  it('toggles the cart drawer open and closed via the header button', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    const cartToggle = screen.getByRole('button', { name: /^cart/i })
    expect(cartToggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(cartToggle)
    expect(cartToggle.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(cartToggle)
    expect(cartToggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes the cart drawer when Escape is pressed', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    const cartToggle = screen.getByRole('button', { name: /^cart/i })
    fireEvent.click(cartToggle)
    expect(cartToggle.getAttribute('aria-expanded')).toBe('true')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(cartToggle.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('Footer navigation', () => {
  it('renders the four footer menu links inside footer above the copyright text', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })

    renderApp()

    const footer = document.querySelector('footer.app-footer')
    expect(footer).not.toBeNull()

    const footerNav = screen.getByRole('navigation', { name: 'Footer navigation' })
    expect(footer.contains(footerNav)).toBe(true)

    const expectedLinks = [
      ['Terms and Conditions', '/terms-and-conditions'],
      ['Privacy', '/privacy'],
      ['Returns Policy', '/returns-policy'],
      ['Contact Us', '/contact'],
    ]

    expectedLinks.forEach(([label, href]) => {
      const link = screen.getByRole('link', { name: label })
      expect(footerNav.contains(link)).toBe(true)
      expect(link.getAttribute('href')).toBe(href)
    })

    const copyright = footer.querySelector('p')
    expect(copyright).not.toBeNull()
    expect(
      footerNav.compareDocumentPosition(copyright) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })
})
describe('#420 blue header bar and home landing', () => {
  const promotedFixture = [
    {
      id: 'promo-chandelier',
      name: 'Gothic Griffin Chandelier',
      slug: 'gothic-griffin-chandelier',
      description: 'Antique chandelier',
      price: 1200,
      image: '/images/mock/curated-candlesticks.svg',
      category: 'Lighting',
      categories: ['Lighting', 'Promotions'],
    },
    {
      id: 'regular-bowl',
      name: 'Regular Oak Bowl',
      slug: 'regular-oak-bowl',
      description: 'Carved oak bowl',
      price: 250,
      image: '/images/mock/curated-wooden-bowl.svg',
      category: 'Furniture',
      categories: ['Furniture'],
    },
  ]

  it('renders the shop links left, the gold wordmark centred, and story links + basket right', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({ products: promotedFixture, loading: false, error: null })

    renderApp()

    const left = document.querySelector('.app-nav-left')
    expect(left).not.toBeNull()
    expect(left.querySelector('a[href="/#products"]').textContent).toBe('Shop collection')
    expect(left.querySelector('a[href="/#curated-antiques"]').textContent).toBe('Curated antiques')
    expect(left.querySelector('a[href="/#textile-archive"]').textContent).toBe('Textiles')

    const brand = document.querySelector('.app-header-brand')
    expect(brand.querySelector('img[src="/images/brand-wordmark-gold.png"]')).not.toBeNull()

    const right = document.querySelector('.app-nav-right')
    expect(right.querySelector('a[href="/about"]').textContent).toBe('Our Story')
    expect(right.querySelector('a[href="/journal"]').textContent).toBe('The Journal')
    expect(right.querySelector('a[href="/stage-products"]').textContent).toBe('Stage a Room')
    expect(document.querySelector('header a[href="/architecture"]')).toBeNull()

    expect(document.querySelector('.app-header-bar .cart-btn').textContent).toContain('Basket (0)')
  })

  it('hides the Stage a Room link when isRoomStagingEnabled returns false (#444)', () => {
    const productsSpy = vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({ products: [], loading: false, error: null })
    const flagSpy = vi.spyOn(featureFlags, 'isRoomStagingEnabled').mockReturnValue(false)

    let view
    try {
      view = renderApp()

      const right = document.querySelector('.app-nav-right')
      expect(right.querySelector('a[href="/about"]').textContent).toBe('Our Story')
      expect(right.querySelector('a[href="/journal"]').textContent).toBe('The Journal')
      expect(right.querySelector('a[href="/stage-products"]')).toBeNull()
    } finally {
      view?.unmount()
      flagSpy.mockRestore()
      productsSpy.mockRestore()
    }
  })

  it('Shop collection scrolls to the top of the products on the home route', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({ products: [], loading: false, error: null })

    renderApp()

    const products = document.getElementById('products')
    expect(products).not.toBeNull()
    const scrollSpy = vi.fn()
    products.scrollIntoView = scrollSpy

    fireEvent.click(screen.getByRole('link', { name: 'Shop collection' }))

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('renders the hero, the archive band and only Promotions products in the curated antiques row (#420/#425)', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({ products: promotedFixture, loading: false, error: null })

    renderApp()

    expect(screen.getByRole('heading', { level: 2, name: /L'Écrin Maison/i })).toBeDefined()
    expect(screen.getByText(/01 \/ The Living Archive/i)).toBeDefined()
    expect(screen.getByText(/Curated Antiques, French Stoneware/i)).toBeDefined()
    expect(screen.getByRole('link', { name: /Explore the new collection/i }).getAttribute('href')).toBe('/#products')
    expect(screen.getByText(/An écrin is a jewel box/i)).toBeDefined()
    expect(screen.getByText(/02 · The Textile Archive/i)).toBeDefined()
    expect(screen.getByText(/03 · Earthenware & Clay/i)).toBeDefined()
    expect(screen.getByRole('heading', { name: /Curated Antiques/i })).toBeDefined()

    const curatedSection = document.getElementById('curated-antiques')
    expect(curatedSection).not.toBeNull()
    const curatedLinks = curatedSection.querySelectorAll('.curated-card-link')
    expect(curatedLinks.length).toBe(1)
    expect(curatedLinks[0].getAttribute('href')).toBe('/products/gothic-griffin-chandelier')
    expect(curatedLinks[0].textContent).toContain('Gothic Griffin Chandelier')
  })

  it('hides both the curated antiques section and header jump link when no products belong to Promotions (#425)', () => {
    vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [promotedFixture[1]],
      loading: false,
      error: null,
    })

    renderApp()

    expect(document.getElementById('curated-antiques')).toBeNull()
    expect(document.querySelector('.app-nav-left a[href="/#curated-antiques"]')).toBeNull()
    expect(document.querySelector('.app-nav-left a[href="/#products"]')).not.toBeNull()
    expect(document.querySelector('.app-nav-left a[href="/#textile-archive"]')).not.toBeNull()
  })

  it('wires Wix HeaderJewelBox content from useWixHeaderContent into HomeLanding on the home route (#426)', () => {
    const productsSpy = vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({ products: [], loading: false, error: null })
    vi.mocked(wixHeaderHook.useWixHeaderContent).mockReturnValue({
      headerContent: {
        ...DEFAULT_HEADER_JEWEL_BOX,
        description: '“Wix CMS Sanctuary Quote”',
        tile1Text: '01 - The Textile Archive',
        tile1Caption: null,
        tile2Text: '02 - Earthenware & Clay',
        isFromWix: true,
      },
      headerLoading: false,
      headerError: null,
    })

    let view
    try {
      view = renderApp()

      expect(screen.getByText('“Wix CMS Sanctuary Quote”')).toBeDefined()
      expect(screen.getByText('01 - The Textile Archive')).toBeDefined()
      expect(screen.getByText('02 - Earthenware & Clay')).toBeDefined()
      expect(document.querySelector('.archive-tile-caption')).toBeNull()
    } finally {
      view?.unmount()
      productsSpy.mockRestore()
      vi.mocked(wixHeaderHook.useWixHeaderContent).mockImplementation(() => ({
        headerContent: DEFAULT_HEADER_JEWEL_BOX,
        headerLoading: false,
        headerError: null,
      }))
    }
  })

  it('renders PromotionBanner above the product grid when useSitePromotion returns an active promotion (#438)', () => {
    const productsSpy = vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: promotedFixture,
      loading: false,
      error: null,
    })
    vi.mocked(sitePromotionHook.useSitePromotion).mockReturnValue({
      promotion: {
        id: 'promo-1',
        title: '10% Off Autumn Event',
        bannerText: 'Enjoy 10% off at checkout on all antiques.',
        productMessage: '10% off applied automatically at checkout.',
        badgeLabel: '10% Off',
      },
      loading: false,
    })

    let view
    try {
      view = renderApp()

      const banner = screen.getByRole('status')
      expect(banner.classList.contains('promotion-banner')).toBe(true)
      expect(banner.textContent).toContain('10% Off Autumn Event')
      expect(banner.textContent).toContain('Enjoy 10% off at checkout on all antiques.')

      const productList = document.querySelector('.product-list')
      expect(productList).not.toBeNull()
      expect(
        banner.compareDocumentPosition(productList) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy()
    } finally {
      view?.unmount()
      productsSpy.mockRestore()
      vi.mocked(sitePromotionHook.useSitePromotion).mockImplementation(() => ({
        promotion: null,
        loading: false,
      }))
    }
  })
})

describe('Google Tag Manager SPA page_view tracking (#441)', () => {
  it('pushes a page_view event with page_path and page_location to window.dataLayer on render and navigation', async () => {
    const productsSpy = vi.spyOn(wixHook, 'useWixProducts').mockReturnValue({
      products: [],
      loading: false,
      error: null,
    })
    window.dataLayer = []

    const view = render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/about?ref=nav']}>
          <Routes>
            <Route path="/" element={<App />}>
              <Route index element={<HomePage />} />
              <Route path="about" element={<div>About Content</div>} />
              <Route path="journal" element={<div>Journal Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </HelmetProvider>
    )

    try {
      await waitFor(() => {
        expect(window.dataLayer).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              event: 'page_view',
              page_path: '/about?ref=nav',
              page_location: 'https://www.lecrinmaison.co.uk/about?ref=nav',
            }),
          ])
        )
      })

      fireEvent.click(screen.getByRole('link', { name: 'The Journal' }))

      await waitFor(() => {
        expect(window.dataLayer).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              event: 'page_view',
              page_path: '/journal',
              page_location: 'https://www.lecrinmaison.co.uk/journal',
            }),
          ])
        )
      })
    } finally {
      view.unmount()
      productsSpy.mockRestore()
    }
  })
})
