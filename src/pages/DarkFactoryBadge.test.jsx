import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import DarkFactoryBadge from './DarkFactoryBadge'
import HomePage from './HomePage'

describe('DarkFactoryBadge', () => {
  it('renders the Dark Factory credit text', () => {
    render(<DarkFactoryBadge />)
    expect(screen.getByText('Built by the Dark Factory')).toBeDefined()
  })
})

function OutletStub() {
  return (
    <Outlet
      context={{
        products: [],
        loading: false,
        error: null,
        categories: [],
        productCounts: { All: 0 },
        addToCart: () => {},
      }}
    />
  )
}

describe('HomePage badge integration', () => {
  it('renders the Dark Factory badge in the home page header', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<OutletStub />}>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )
    const header = container.querySelector('header')
    expect(header).not.toBeNull()
    expect(header.textContent).toContain('Built by the Dark Factory')
  })
})
