import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { existsSync } from 'node:fs'
import path from 'node:path'
import DarkFactoryBadge from './DarkFactoryBadge'

describe('DarkFactoryBadge', () => {
  it('renders the Built by the Dark Factory badge text', () => {
    render(<DarkFactoryBadge />)
    expect(screen.getByText('Built by the Dark Factory')).toBeDefined()
  })

  it('badge component is co-located in the pages directory and not in the components directory', () => {
    expect(existsSync(path.resolve(process.cwd(), 'src/pages/DarkFactoryBadge.jsx'))).toBe(true)
    expect(existsSync(path.resolve(process.cwd(), 'src/components/DarkFactoryBadge.jsx'))).toBe(false)
  })
})