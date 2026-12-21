import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'

vi.mock('react-router-dom', () => ({
  useOutletContext: () => ({
    products: [],
    loading: false,
    error: null,
    categories: [],
    productCounts: { All: 0 },
    addToCart: () => {},
  }),
  useSearchParams: () => [new URLSearchParams(), () => {}],
}))

import HomePage from './HomePage'

describe('HomePage', () => {
  it('renders the Dark Factory badge in the home page header', () => {
    const { container } = render(
      <HelmetProvider>
        <HomePage />
      </HelmetProvider>
    )

    const header = container.querySelector('.home-header')
    expect(header).not.toBeNull()
    expect(header.textContent).toContain('Built by the Dark Factory')
  })
})
