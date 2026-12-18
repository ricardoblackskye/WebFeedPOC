import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import HomePage from './HomePage'

const outletContext = {
  products: [],
  loading: false,
  error: null,
  categories: [],
  productCounts: { All: 0 },
  addToCart: () => {},
}

describe('HomePage', () => {
  it('renders the badge inside the header of the home page', () => {
    const { container } = render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<Outlet context={outletContext} />}>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    const header = container.querySelector('.home-header')
    expect(header).not.toBeNull()
    expect(header.querySelector('.dark-factory-badge')).not.toBeNull()
    expect(header.textContent).toContain('Built by the Dark Factory')
  })
})