import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import PromotionBanner from './PromotionBanner'

describe('PromotionBanner', () => {
  it('renders nothing when promotion is null or undefined', () => {
    const { container: nullContainer } = render(<PromotionBanner promotion={null} />)
    expect(nullContainer.firstChild).toBeNull()

    const { container: undefContainer } = render(<PromotionBanner />)
    expect(undefContainer.firstChild).toBeNull()
  })

  it('renders nothing when neither title nor bannerText is present', () => {
    const { container } = render(
      <PromotionBanner promotion={{ id: 'promo-1', title: '', bannerText: '' }} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders a status banner with title and plain bannerText when active', () => {
    render(
      <PromotionBanner
        promotion={{
          id: 'promo-spring',
          title: '10% Off Spring Sale',
          bannerText: '10% off at checkout — discount applied automatically.',
        }}
      />
    )

    const banner = screen.getByRole('status')
    expect(banner.classList.contains('promotion-banner')).toBe(true)
    expect(screen.getByText('10% Off Spring Sale')).toBeDefined()
    expect(screen.getByText('10% off at checkout — discount applied automatically.')).toBeDefined()
  })

  it('renders when only title or only bannerText is provided', () => {
    const { unmount } = render(
      <PromotionBanner promotion={{ id: 'p1', title: 'Seasonal Event', bannerText: '' }} />
    )
    expect(screen.getByRole('status')).toBeDefined()
    expect(screen.getByText('Seasonal Event')).toBeDefined()
    unmount()

    render(
      <PromotionBanner promotion={{ id: 'p2', title: '', bannerText: 'Complimentary UK delivery this week.' }} />
    )
    expect(screen.getByRole('status')).toBeDefined()
    expect(screen.getByText('Complimentary UK delivery this week.')).toBeDefined()
  })

  it('renders bannerText as plain text without interpreting HTML', () => {
    const { container } = render(
      <PromotionBanner
        promotion={{
          id: 'p3',
          title: 'Sale',
          bannerText: '<b>10% off</b> <script>alert(1)</script>',
        }}
      />
    )

    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText('<b>10% off</b> <script>alert(1)</script>')).toBeDefined()
  })
})
