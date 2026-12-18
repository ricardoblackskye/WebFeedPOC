import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import DarkFactoryBadge from './DarkFactoryBadge'
import HomePage from './HomePage'

describe('DarkFactoryBadge', () => {
  it("renders the badge text 'Built by the Dark Factory'", () => {
    render(<DarkFactoryBadge />)
    expect(screen.getByText('Built by the Dark Factory')).toBeDefined()
  })

  it('is co-located with the pages directory and has no components-directory copy', () => {
    expect(existsSync(path.resolve(process.cwd(), 'src', 'pages', 'DarkFactoryBadge.jsx'))).toBe(true)
    expect(existsSync(path.resolve(process.cwd(), 'src', 'components', 'DarkFactoryBadge.jsx'))).toBe(false)
  })
})

describe('HomePage integration', () => {
  it('HomePage renders the Dark Factory badge in its header', () => {
    const outletContext = {
      products: [],
      loading: false,
      error: null,
      categories: [],
      productCounts: { All: 0 },
      addToCart: () => {},
    }

    render(
      <MemoryRouter>
        <Routes>
          <Route element={<Outlet context={outletContext} />}>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('Built by the Dark Factory')).toBeDefined()
  })
})
