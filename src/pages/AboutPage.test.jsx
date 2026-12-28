import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import AboutPage from './AboutPage'
import * as useWixContentModule from '../hooks/useWixContent'
import { fetchAboutUs, fetchAboutLEcrinMaison } from '../services/wixContentService'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

function renderAboutPage() {
  return render(
    <HelmetProvider>
      <AboutPage />
    </HelmetProvider>
  )
}

describe('AboutPage — AboutLEcrinMaison top company section (#431)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the published AboutLEcrinMaison section above the personal profiles with image, alt, title, description, and rich HTML', () => {
    const companyItems = [
      {
        _id: 'draft-1',
        _publishStatus: 'DRAFT',
        title: 'Draft Title',
        description: 'Draft Description',
        aboutDetails: '<p>Draft details</p>',
      },
      {
        _id: 'pub-1',
        _publishStatus: 'PUBLISHED',
        title: "About L'Écrin Maison",
        description: 'Who are we?',
        image: 'wix:image://v1/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg/lecrinbox.jpeg#originWidth=2048&originHeight=2048',
        imageAltText: 'L’Écrin Maison antique showroom display',
        aboutDetails: '<h4>Our Heritage</h4><p>Curated European antiques and tableware.</p>',
      },
    ]
    const aboutItems = [
      {
        _id: 'owner-1',
        ownerName: 'Jane Doe',
        ownerBio: '<p>Founder bio</p>',
      },
    ]

    vi.spyOn(useWixContentModule, 'useWixContent').mockImplementation((fetchFn) => {
      if (fetchFn === fetchAboutLEcrinMaison) {
        return { data: companyItems, loading: false, refreshing: false, error: null }
      }
      if (fetchFn === fetchAboutUs) {
        return { data: aboutItems, loading: false, refreshing: false, error: null }
      }
      return { data: [], loading: false, refreshing: false, error: null }
    })

    renderAboutPage()

    const companySection = document.querySelector('.about-company')
    const profilesSection = document.querySelector('.about-items')
    expect(companySection).not.toBeNull()
    expect(profilesSection).not.toBeNull()

    // Company details section must appear above the personal profiles section
    expect(companySection.compareDocumentPosition(profilesSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const img = companySection.querySelector('.about-company-image')
    expect(img).not.toBeNull()
    expect(img.getAttribute('src')).toBe(`${WIX_MEDIA_BASE}/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg`)
    expect(img.getAttribute('alt')).toBe('L’Écrin Maison antique showroom display')

    expect(screen.getByRole('heading', { level: 3, name: "About L'Écrin Maison" })).toBeDefined()
    expect(screen.getByText('Who are we?')).toBeDefined()
    expect(screen.getByText('Our Heritage')).toBeDefined()
    expect(screen.getByText('Curated European antiques and tableware.')).toBeDefined()
    expect(screen.queryByText('Draft Title')).toBeNull()
    expect(screen.getByText('Jane Doe')).toBeDefined()
  })

  it('falls back to title for image alt text when imageAltText is omitted', () => {
    vi.spyOn(useWixContentModule, 'useWixContent').mockImplementation((fetchFn) => {
      if (fetchFn === fetchAboutLEcrinMaison) {
        return {
          data: [
            {
              _id: 'pub-2',
              _publishStatus: 'PUBLISHED',
              title: "About L'Écrin Maison",
              image: 'wix:image://v1/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg/lecrinbox.jpeg',
              aboutDetails: { plainText: 'Plain text company story' },
            },
          ],
          loading: false,
          refreshing: false,
          error: null,
        }
      }
      return { data: [], loading: false, refreshing: false, error: null }
    })

    renderAboutPage()

    const img = document.querySelector('.about-company-image')
    expect(img.getAttribute('alt')).toBe("About L'Écrin Maison")
    expect(screen.getByText('Plain text company story')).toBeDefined()
    expect(document.querySelector('.about-empty')).toBeNull()
  })

  it('omits the company section gracefully when AboutLEcrinMaison fails or is empty while personal profiles still render', () => {
    vi.spyOn(useWixContentModule, 'useWixContent').mockImplementation((fetchFn) => {
      if (fetchFn === fetchAboutLEcrinMaison) {
        return { data: [], loading: false, refreshing: false, error: 'WDE0025' }
      }
      return {
        data: [{ _id: 'owner-1', ownerName: 'Jane Doe', ownerBio: '<p>Bio</p>' }],
        loading: false,
        refreshing: false,
        error: null,
      }
    })

    renderAboutPage()

    expect(document.querySelector('.about-company')).toBeNull()
    expect(document.querySelector('.about-error')).toBeNull()
    expect(screen.getByText('Jane Doe')).toBeDefined()
  })
})
