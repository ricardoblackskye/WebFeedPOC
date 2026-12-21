import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import DarkFactoryBadge from './DarkFactoryBadge'

describe('DarkFactoryBadge', () => {
  it('renders the Built by the Dark Factory badge text', () => {
    render(<DarkFactoryBadge />)

    expect(screen.getByText('Built by the Dark Factory')).toBeDefined()
  })

  it('renders a single badge element with the dark-factory-badge class', () => {
    const { container } = render(<DarkFactoryBadge />)

    const badges = container.querySelectorAll('.dark-factory-badge')
    expect(badges.length).toBe(1)
    expect(badges[0].textContent.trim()).toBe('Built by the Dark Factory')
  })
})
