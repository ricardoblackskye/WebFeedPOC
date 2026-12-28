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
    expect(document.querySelector('.archive-tile-caption')).not.toBeNull()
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

  it('renders the curated antiques heading and items when curatedItems are provided', () => {
    render(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK} />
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

describe('#423 Curated Antiques arrow carousel', () => {
  function setTrackMetrics(track, { scrollLeft = 0, clientWidth = 400, scrollWidth = 1000 } = {}) {
    Object.defineProperty(track, 'scrollLeft', { value: scrollLeft, configurable: true, writable: true })
    Object.defineProperty(track, 'clientWidth', { value: clientWidth, configurable: true })
    Object.defineProperty(track, 'scrollWidth', { value: scrollWidth, configurable: true })
  }

  it('renders flanking left and right arrow buttons and disables both when all items fit', () => {
    render(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK} />
      </RouterWrapper>
    )

    const leftBtn = screen.getByRole('button', { name: 'Scroll curated antiques left' })
    const rightBtn = screen.getByRole('button', { name: 'Scroll curated antiques right' })
    const track = document.querySelector('.curated-track')

    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 1200, scrollWidth: 1200 })
    fireEvent.scroll(track)

    expect(leftBtn.disabled).toBe(true)
    expect(rightBtn.disabled).toBe(true)
  })

  it('scrolls the track smoothly via arrow buttons and updates disabled states at boundaries', () => {
    render(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK} />
      </RouterWrapper>
    )

    const leftBtn = screen.getByRole('button', { name: 'Scroll curated antiques left' })
    const rightBtn = screen.getByRole('button', { name: 'Scroll curated antiques right' })
    const track = document.querySelector('.curated-track')
    track.scrollBy = vi.fn()

    // Start of overflowing list: left disabled, right enabled
    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1000 })
    fireEvent.scroll(track)
    expect(leftBtn.disabled).toBe(true)
    expect(rightBtn.disabled).toBe(false)

    fireEvent.click(rightBtn)
    expect(track.scrollBy).toHaveBeenCalledTimes(1)
    const [rightArg] = track.scrollBy.mock.calls[0]
    expect(rightArg.left).toBeGreaterThan(0)
    expect(rightArg.behavior).toBe('smooth')

    // Mid-scroll: both arrows enabled
    setTrackMetrics(track, { scrollLeft: 250, clientWidth: 400, scrollWidth: 1000 })
    fireEvent.scroll(track)
    expect(leftBtn.disabled).toBe(false)
    expect(rightBtn.disabled).toBe(false)

    fireEvent.click(leftBtn)
    expect(track.scrollBy).toHaveBeenCalledTimes(2)
    const [leftArg] = track.scrollBy.mock.calls[1]
    expect(leftArg.left).toBeLessThan(0)
    expect(leftArg.behavior).toBe('smooth')

    // End of list: right disabled, left enabled
    setTrackMetrics(track, { scrollLeft: 600, clientWidth: 400, scrollWidth: 1000 })
    fireEvent.scroll(track)
    expect(leftBtn.disabled).toBe(false)
    expect(rightBtn.disabled).toBe(true)
  })

  it('recalculates arrow availability when curatedItems update (Wix async feed seam)', () => {
    const { rerender } = render(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK.slice(0, 1)} />
      </RouterWrapper>
    )

    const rightBtn = screen.getByRole('button', { name: 'Scroll curated antiques right' })
    const track = document.querySelector('.curated-track')

    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 400, scrollWidth: 400 })
    fireEvent.scroll(track)
    expect(rightBtn.disabled).toBe(true)

    // Simulate Wix products populating the track with overflowing width
    setTrackMetrics(track, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1200 })
    rerender(
      <RouterWrapper>
        <HomeLanding curatedItems={CURATED_ANTIQUES_MOCK} />
      </RouterWrapper>
    )

    expect(rightBtn.disabled).toBe(false)
  })
})

describe('#426 HomeLanding Wix HeaderJewelBox content', () => {
  it('renders dimension-matched loading placeholders without flashing mock SVGs when headerLoading is true', () => {
    render(
      <RouterWrapper>
        <HomeLanding headerContent={null} headerLoading={true} />
      </RouterWrapper>
    )

    const frame = document.querySelector('.home-frame')
    expect(frame.getAttribute('aria-busy')).toBe('true')
    expect(document.querySelector('.header-hero-skeleton')).not.toBeNull()
    expect(document.querySelectorAll('.archive-media-skeleton').length).toBe(2)
    expect(document.querySelector('.home-hero-figure img')).toBeNull()
    expect(document.getElementById('textile-archive')).not.toBeNull()
  })

  it('renders all Wix HeaderJewelBox fields and omits the mock Tile 1 overlay caption', () => {
    const wixHeader = {
      description: '“Custom Wix Jewel Box Quote”',
      heroImage: 'https://www.lecrinmaison.co.uk/media/hero-custom.webp',
      heroImageAlt: 'Custom hero alt text',
      tile1Image: 'https://www.lecrinmaison.co.uk/media/tile1-custom.webp',
      tile1ImageAlt: '01 - The Textile Archive Alt',
      tile1Text: '01 - The Textile Archive',
      tile1Caption: null,
      tile2Image: 'https://www.lecrinmaison.co.uk/media/tile2-custom.webp',
      tile2ImageAlt: '02 - Earthenware & Clay Alt',
      tile2Text: '02 - Earthenware & Clay',
      isFromWix: true,
    }

    render(
      <RouterWrapper>
        <HomeLanding headerContent={wixHeader} headerLoading={false} />
      </RouterWrapper>
    )

    expect(screen.getByText('“Custom Wix Jewel Box Quote”')).toBeDefined()

    const heroImg = document.querySelector('.home-hero-figure img')
    expect(heroImg.getAttribute('src')).toBe('https://www.lecrinmaison.co.uk/media/hero-custom.webp')
    expect(heroImg.getAttribute('alt')).toBe('Custom hero alt text')

    const tileImgs = document.querySelectorAll('.archive-tile-media img')
    expect(tileImgs[0].getAttribute('src')).toBe('https://www.lecrinmaison.co.uk/media/tile1-custom.webp')
    expect(tileImgs[0].getAttribute('alt')).toBe('01 - The Textile Archive Alt')
    expect(tileImgs[1].getAttribute('src')).toBe('https://www.lecrinmaison.co.uk/media/tile2-custom.webp')
    expect(tileImgs[1].getAttribute('alt')).toBe('02 - Earthenware & Clay Alt')

    expect(screen.getByText('01 - The Textile Archive')).toBeDefined()
    expect(screen.getByText('02 - Earthenware & Clay')).toBeDefined()
    expect(document.querySelector('.archive-tile-caption')).toBeNull()
  })
})

describe('#425 Promoted products section visibility and product detail links', () => {
  it('omits the curated antiques section completely when curatedItems is empty or omitted', () => {
    const { rerender } = render(
      <RouterWrapper>
        <HomeLanding />
      </RouterWrapper>
    )
    expect(document.getElementById('curated-antiques')).toBeNull()
    expect(document.querySelector('.curated-section')).toBeNull()

    rerender(
      <RouterWrapper>
        <HomeLanding curatedItems={[]} />
      </RouterWrapper>
    )
    expect(document.getElementById('curated-antiques')).toBeNull()
  })

  it('links each promoted product card to /products/:slug with a thumbnail hover overlay cue', () => {
    const promoted = [
      {
        id: 'promo-1',
        name: 'Gothic Griffin Chandelier',
        slug: 'gothic-griffin-chandelier',
        image: 'https://www.lecrinmaison.co.uk/media/chandelier.webp',
      },
      {
        id: 'promo-2',
        name: 'Unphotographed Urn',
        slug: 'unphotographed-urn',
        image: null,
      },
    ]

    render(
      <RouterWrapper>
        <HomeLanding curatedItems={promoted} />
      </RouterWrapper>
    )

    const links = document.querySelectorAll('.curated-card-link')
    expect(links.length).toBe(2)
    expect(links[0].getAttribute('href')).toBe('/products/gothic-griffin-chandelier')
    expect(links[0].querySelector('.curated-thumb-wrap img.curated-thumb')?.getAttribute('src')).toBe(
      'https://www.lecrinmaison.co.uk/media/chandelier.webp'
    )
    expect(links[0].querySelector('.curated-thumb-overlay')?.textContent).toBe('View')

    expect(links[1].getAttribute('href')).toBe('/products/unphotographed-urn')
    expect(links[1].querySelector('img.curated-thumb')).toBeNull()
    expect(links[1].querySelector('.curated-thumb-placeholder')).not.toBeNull()
    expect(links[1].querySelector('.curated-thumb-overlay')?.textContent).toBe('View')
  })
})
