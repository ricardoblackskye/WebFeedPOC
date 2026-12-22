import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import FooterContentPage, { findPublishedFooterPage } from './FooterContentPage'
import * as contentHook from '../hooks/useWixContent'

function renderPage(props = {}) {
  return render(
    <HelmetProvider>
      <FooterContentPage
        pageTitle="Privacy"
        canonicalPath="/privacy"
        fallbackDescription="Read our privacy policy."
        {...props}
      />
    </HelmetProvider>
  )
}

describe('findPublishedFooterPage', () => {
  it('matches published items case-insensitively and skips drafts', () => {
    const items = [
      { _id: '1', _publishStatus: 'DRAFT', title: 'Privacy', content: '<p>Draft</p>' },
      { _id: '2', _publishStatus: 'PUBLISHED', title: '  privacy  ', content: '<p>Live</p>' },
    ]
    const match = findPublishedFooterPage(items, 'Privacy')
    expect(match?._id).toBe('2')
  })

  it('allows items without _publishStatus field', () => {
    const items = [{ _id: '3', title: 'Returns Policy', content: '<p>Returns</p>' }]
    expect(findPublishedFooterPage(items, 'Returns Policy')?._id).toBe('3')
  })
})

describe('FooterContentPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('renders a loading skeleton while fetching', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [],
      loading: true,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(screen.getByLabelText('Loading content')).toBeDefined()
    expect(screen.getByRole('heading', { level: 2, name: 'Privacy' })).toBeDefined()
  })

  it('renders an alert when fetching fails', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [],
      loading: false,
      refreshing: false,
      error: 'CMS offline',
    })

    renderPage()

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Unable to load content')
  })

  it('renders empty state when no matching published item exists', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [{ _id: '1', _publishStatus: 'PUBLISHED', title: 'Returns Policy', content: 'Returns' }],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(screen.getByText('No content available yet.')).toBeDefined()
  })

  it('renders matched CMS title, resolved Wix image with alt text, description, and rich HTML content', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [
        {
          _id: 'fp-2',
          _publishStatus: 'PUBLISHED',
          title: 'Privacy',
          description: 'How we protect your personal information.',
          content: '<p>This is the <strong>privacy</strong> page.</p>',
          image: 'wix:image://v1/priv123~mv2.jpg/priv.jpg',
          imageAltText: 'Privacy illustration',
        },
      ],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(screen.getByRole('heading', { level: 2, name: 'Privacy' })).toBeDefined()
    expect(screen.getByText('How we protect your personal information.')).toBeDefined()
    expect(screen.getByText('privacy')).toBeDefined()

    const img = screen.getByRole('img', { name: 'Privacy illustration' })
    const expectedSrc = ['https:', '', 'static.wixstatic.com', 'media', 'priv123~mv2.jpg'].join('/')
    expect(img.getAttribute('src')).toBe(expectedSrc)
  })

  it('does not repeat description paragraph when description equals title', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [
        {
          _id: 'fp-2',
          _publishStatus: 'PUBLISHED',
          title: 'Privacy',
          description: 'Privacy',
          content: '<p>Body text</p>',
        },
      ],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    expect(document.querySelector('.footer-page-description')).toBeNull()
    expect(screen.getByText('Body text')).toBeDefined()
  })

  it('renders plainText content safely as literal text without HTML injection', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [
        {
          _id: 'fp-3',
          _publishStatus: '  published  ',
          title: 'Privacy',
          content: { plainText: 'Terms <draft> & conditions' },
        },
      ],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    const body = document.querySelector('.footer-page-body')
    expect(body).not.toBeNull()
    expect(body.querySelector('draft')).toBeNull()
    const paragraph = body.querySelector('p')
    expect(paragraph).not.toBeNull()
    expect(paragraph.textContent).toBe('Terms <draft> & conditions')
  })

  it('falls back to plainText when html is whitespace-only', () => {
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [
        {
          _id: 'fp-4',
          _publishStatus: 'PUBLISHED',
          title: 'Privacy',
          content: { html: '   ', plainText: 'Fallback text' },
        },
      ],
      loading: false,
      refreshing: false,
      error: null,
    })

    renderPage()

    const body = document.querySelector('.footer-page-body')
    expect(body).not.toBeNull()
    const paragraph = body.querySelector('p')
    expect(paragraph).not.toBeNull()
    expect(paragraph.textContent).toBe('Fallback text')
  })
})
