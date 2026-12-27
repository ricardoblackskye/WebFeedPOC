import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import HomeLanding from './HomeLanding'
import SectionLink from './SectionLink'
import { RouterWrapper } from '../test-utils'
import { CURATED_ANTIQUES_MOCK } from '../data/curatedAntiques'

describe('#420 HomeLanding', () => {
  it('renders the hero copy, the quote and both archive tiles', () => {
    render(
      <RouterWrapper>
        <HomeLanding />
      </RouterWrapper>
    )

    expect(screen.getByRole('heading', { level: 2, name: /L'Écrin Maison/i })).toBeDefined()
    expect(screen.getByText(/01 \/ The Living Archive/i)).toBeDefined()
    expect(screen.getByText(/Rare Objects of Sanctuary/i)).toBeDefined()
    expect(screen.getByText(/An écrin is a jewel box/i)).toBeDefined()
    expect(screen.getByText(/02 · The Textile Archive/i)).toBeDefined()
    expect(screen.getByText(/03 · Earthenware & Clay/i)).toBeDefined()
    expect(document.getElementById('textile-archive')).not.toBeNull()
  })

  it('draws the decorative gold outline frame around the hero and the archive band only', () => {
    render(
      <RouterWrapper>
        <HomeLanding />
      </RouterWrapper>
    )

    const frame = document.querySelector('.home-frame')
    expect(frame).not.toBeNull()
    const outline = frame.querySelector('.home-frame-outline')
    expect(outline).not.toBeNull()
    expect(outline.getAttribute('aria-hidden')).toBe('true')
    expect(frame.querySelector('.home-hero')).not.toBeNull()
    expect(frame.querySelector('.archive-band')).not.toBeNull()
    expect(frame.querySelector('.curated-section')).toBeNull()
  })

  it('renders the curated antiques heading and the mocked store items by default', () => {
    render(
      <RouterWrapper>
        <HomeLanding />
      </RouterWrapper>
    )

    expect(screen.getByRole('heading', { name: /Curated Antiques/i })).toBeDefined()
    const cards = document.querySelectorAll('.curated-card')
    expect(cards.length).toBe(CURATED_ANTIQUES_MOCK.length)
    expect(screen.getByText('19th Century Stoneware Pitcher')).toBeDefined()
    expect(screen.getByText('Aged Terracotta Amphora')).toBeDefined()
  })

  it('takes the curated items through its curatedItems prop (the store seam)', () => {
    render(
      <RouterWrapper>
        <HomeLanding
          curatedItems={[{ id: 'store-1', name: 'Store Product', image: '/images/mock/curated-pitcher.svg' }]}
        />
      </RouterWrapper>
    )

    const cards = document.querySelectorAll('.curated-card')
    expect(cards.length).toBe(1)
    expect(screen.getByText('Store Product')).toBeDefined()
  })
})

describe('#420 SectionLink', () => {
  it('links to /#<id> and scrolls to the section in place on the home route', () => {
    const section = document.createElement('section')
    section.id = 'products'
    section.scrollIntoView = vi.fn()
    document.body.appendChild(section)

    render(
      <RouterWrapper initialEntries={['/']}>
        <SectionLink id="products">Shop collection</SectionLink>
      </RouterWrapper>
    )

    const link = screen.getByRole('link', { name: 'Shop collection' })
    expect(link.getAttribute('href')).toBe('/#products')

    fireEvent.click(link)
    expect(section.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })

    document.body.removeChild(section)
  })
})
