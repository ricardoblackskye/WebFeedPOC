import { describe, it, expect } from 'vitest'
import { selectActivePromotion } from './sitePromotion'

const LIVE_ROW = {
  _id: '48e2f923-7f3b-417e-af0c-a9e9d9c6b1b5',
  _publishStatus: 'PUBLISHED',
  isActive: true,
  title: '25% Off All Products',
  promotionDetails: '<p class="font_8">Get 25% off all products! Offer applied at checkout.&nbsp;</p>',
  productMessage: 'Get 25% off this item!',
  startDate: '2027-01-01T12:00:00.000Z',
  endDate: '2027-01-31T12:00:00.000Z'
}

describe('selectActivePromotion', () => {
  it('selects the first published active row within [startDate, endDate] and strips HTML/&nbsp;', () => {
    const now = new Date('2027-01-15T12:00:00.000Z')
    const secondRow = {
      ...LIVE_ROW,
      _id: 'second-promo',
      title: '10% Off Everything'
    }

    const result = selectActivePromotion([LIVE_ROW, secondRow], now)

    expect(result).toEqual({
      id: '48e2f923-7f3b-417e-af0c-a9e9d9c6b1b5',
      title: '25% Off All Products',
      bannerText: 'Get 25% off all products! Offer applied at checkout.',
      productMessage: 'Get 25% off this item!',
      badgeLabel: '25% Off'
    })
  })

  it('includes inclusive boundary timestamps at startDate and endDate', () => {
    expect(selectActivePromotion([LIVE_ROW], new Date('2027-01-01T12:00:00.000Z'))).not.toBeNull()
    expect(selectActivePromotion([LIVE_ROW], new Date('2027-01-31T12:00:00.000Z'))).not.toBeNull()
  })

  it('supports active: true as an alias for isActive: true', () => {
    const row = {
      _id: 'alias-promo',
      _publishStatus: 'PUBLISHED',
      active: true,
      title: 'Spring Sale',
      bannerText: 'Enjoy seasonal savings at checkout.',
      startDate: '2027-01-01T00:00:00.000Z',
      endDate: '2027-02-01T00:00:00.000Z'
    }

    const result = selectActivePromotion([row], new Date('2027-01-10T00:00:00.000Z'))

    expect(result).toEqual({
      id: 'alias-promo',
      title: 'Spring Sale',
      bannerText: 'Enjoy seasonal savings at checkout.',
      productMessage: 'Enjoy seasonal savings at checkout.',
      badgeLabel: 'Sale'
    })
  })

  it('supports rich-text { html, plainText } objects for promotionDetails', () => {
    const now = new Date('2027-01-15T12:00:00.000Z')
    const plainTextRow = {
      _id: 'rt-1',
      _publishStatus: 'PUBLISHED',
      isActive: true,
      title: '15% off Archive',
      promotionDetails: {
        plainText: 'Save 15% across the archive.',
        html: '<p>Save 15% across the archive.</p>'
      }
    }
    const htmlOnlyRow = {
      _id: 'rt-2',
      _publishStatus: 'PUBLISHED',
      isActive: true,
      title: '20% OFF Ceramics',
      promotionDetails: {
        html: '<p>Save <strong>20%</strong>&nbsp;on ceramics!</p>'
      }
    }

    expect(selectActivePromotion([plainTextRow], now)).toEqual({
      id: 'rt-1',
      title: '15% off Archive',
      bannerText: 'Save 15% across the archive.',
      productMessage: 'Save 15% across the archive.',
      badgeLabel: '15% Off'
    })

    expect(selectActivePromotion([htmlOnlyRow], now)).toEqual({
      id: 'rt-2',
      title: '20% OFF Ceramics',
      bannerText: 'Save 20% on ceramics!',
      productMessage: 'Save 20% on ceramics!',
      badgeLabel: '20% Off'
    })
  })

  it('uses productNote fallback and explicit badgeLabel when provided', () => {
    const row = {
      _id: 'custom-badge',
      _publishStatus: 'PUBLISHED',
      isActive: true,
      title: 'Winter Archive Event',
      promotionDetails: '<p>Complimentary shipping included.</p>',
      productNote: 'Eligible for winter archive pricing',
      badgeLabel: 'Archive Event'
    }

    const result = selectActivePromotion([row], new Date('2027-01-15T12:00:00.000Z'))

    expect(result).toEqual({
      id: 'custom-badge',
      title: 'Winter Archive Event',
      bannerText: 'Complimentary shipping included.',
      productMessage: 'Eligible for winter archive pricing',
      badgeLabel: 'Archive Event'
    })
  })

  it('ignores DRAFT / unpublished rows, inactive rows, and rows outside date window', () => {
    const now = new Date('2027-01-15T12:00:00.000Z')
    const rows = [
      { ...LIVE_ROW, _id: 'draft-row', _publishStatus: 'DRAFT' },
      { ...LIVE_ROW, _id: 'unpublished-row', _publishStatus: 'UNPUBLISHED' },
      { ...LIVE_ROW, _id: 'inactive-row', isActive: false },
      { ...LIVE_ROW, _id: 'future-row', startDate: '2027-02-01T00:00:00.000Z', endDate: '2027-02-28T00:00:00.000Z' },
      { ...LIVE_ROW, _id: 'expired-row', startDate: '2026-12-01T00:00:00.000Z', endDate: '2026-12-31T23:59:59.000Z' }
    ]

    expect(selectActivePromotion(rows, now)).toBeNull()
  })

  it('skips invalid/ineligible rows and selects a later valid active row', () => {
    const now = new Date('2027-01-15T12:00:00.000Z')
    const rows = [
      null,
      { ...LIVE_ROW, _id: 'draft-row', _publishStatus: 'DRAFT' },
      { ...LIVE_ROW, _id: 'inactive-row', isActive: false },
      LIVE_ROW
    ]

    const result = selectActivePromotion(rows, now)
    expect(result?.id).toBe(LIVE_ROW._id)
  })

  it('returns null for empty, null, undefined, or non-array input', () => {
    expect(selectActivePromotion([])).toBeNull()
    expect(selectActivePromotion(null)).toBeNull()
    expect(selectActivePromotion(undefined)).toBeNull()
    expect(selectActivePromotion('invalid')).toBeNull()
    expect(selectActivePromotion({})).toBeNull()
  })
})
