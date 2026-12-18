import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import DarkFactoryBadge from './DarkFactoryBadge'
import HomePage from './HomePage'

function HomeOutlet() {
  return (
    <Outlet
      context={{
        products: [],
        loading: false,
        error: null,
        categories: [],
        productCounts: {},
        addToCart: () => {},
      }}
    />
  )
}

describe('DarkFactoryBadge', () => {
  it('renders the Built by the Dark Factory badge text', () => {
    render(<DarkFactoryBadge />)
    expect(screen.getByText('Built by the Dark Factory')).toBeDefined()
  })

  it('component lives in the pages directory and not in the components directory', () => {
    expect(existsSync(path.resolve(process.cwd(), 'src/pages/DarkFactoryBadge.jsx'))).toBe(true)
    expect(existsSync(path.resolve(process.cwd(), 'src/components/DarkFactoryBadge.jsx'))).toBe(false)
  })

  it('unit spec is colocated with the badge component in the pages directory', () => {
    expect(existsSync(path.resolve(process.cwd(), 'src/pages/DarkFactoryBadge.test.jsx'))).toBe(true)
  })

  it('renders the badge inside a header element on the home page', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<HomeOutlet />}>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    const badge = screen.getByText('Built by the Dark Factory')
    expect(badge.closest('header')).not.toBeNull()
  })
})
