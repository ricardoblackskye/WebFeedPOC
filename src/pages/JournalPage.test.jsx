import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import * as wixContentHook from '../hooks/useWixContent'
import JournalPage from './JournalPage'
import JournalDetailPage from './JournalDetailPage'

function makeRawPost(index, overrides = {}) {
  const day = String(28 - index).padStart(2, '0')
  return {
    _id: `post-${index}`,
    title: `Journal Entry ${index}`,
    slug: `journal-entry-${index}`,
    publishedDate: `2026-12-${day}T12:00:00.000Z`,
    coverImage: 'wix:image://v1/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg/img.jpeg',
    coverImageDisplayed: true,
    excerpt: `Excerpt for entry ${index}`,
    plainContent: `Plain body for entry ${index}`,
    richContent: {
      nodes: [
        {
          type: 'PARAGRAPH',
          id: `p-${index}`,
          nodes: [
            { type: 'TEXT', id: '', textData: { text: `Full rich body for entry ${index}`, decorations: [] } },
          ],
        },
      ],
    },
    timeToRead: 2,
    ...overrides,
  }
}

function renderJournalRoutes(initialEntry = '/journal') {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/journal/:slug" element={<JournalDetailPage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  )
}

describe('JournalPage and JournalDetailPage (#432)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('displays the latest post in full and hides the Previous Journals table when only 1 post exists', () => {
    const singlePost = [
      makeRawPost(1, {
        title: "L'Écrin Maison",
        slug: 'l-écrin-maison',
        excerpt: 'This is my first Journal',
      }),
    ]

    vi.spyOn(wixContentHook, 'useWixContent').mockReturnValue({
      data: singlePost,
      loading: false,
      error: null,
      refreshing: false,
    })

    renderJournalRoutes('/journal')

    expect(screen.getByRole('heading', { level: 2, name: 'The Journal' })).toBeDefined()
    expect(screen.getByRole('heading', { level: 3, name: "L'Écrin Maison" })).toBeDefined()
    expect(screen.getByText('Full rich body for entry 1')).toBeDefined()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByText('Previous Journals')).toBeNull()
  })

  it('paginates Previous Journals at max 10 rows per page and navigates to /journal/:slug on row click', () => {
    const twelvePosts = Array.from({ length: 12 }, (_, idx) => makeRawPost(idx + 1))

    vi.spyOn(wixContentHook, 'useWixContent').mockReturnValue({
      data: twelvePosts,
      loading: false,
      error: null,
      refreshing: false,
    })

    renderJournalRoutes('/journal')

    // Latest post (Entry 1) is featured at the top
    expect(screen.getByRole('heading', { level: 3, name: 'Journal Entry 1' })).toBeDefined()
    expect(screen.getByText('Full rich body for entry 1')).toBeDefined()

    // Previous Journals table shows 10 rows on page 1 (Entries 2..11)
    const table = screen.getByRole('table', { name: /Previous Journals/i })
    const tbody = table.querySelector('tbody')
    expect(within(tbody).getAllByRole('row')).toHaveLength(10)
    expect(within(tbody).queryByText('Journal Entry 1')).toBeNull()
    expect(within(tbody).getByText('Journal Entry 2')).toBeDefined()
    expect(within(tbody).getByText('Journal Entry 11')).toBeDefined()
    expect(within(tbody).queryByText('Journal Entry 12')).toBeNull()

    // Go to page 2 -> shows the remaining 1 row (Entry 12)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(within(tbody).getAllByRole('row')).toHaveLength(1)
    expect(within(tbody).getByText('Journal Entry 12')).toBeDefined()

    // Clicking the row navigates to /journal/journal-entry-12
    fireEvent.click(within(tbody).getAllByRole('row')[0])
    expect(screen.getByRole('heading', { level: 2, name: 'Journal Entry 12' })).toBeDefined()
    expect(screen.getByText('Full rich body for entry 12')).toBeDefined()
    expect(screen.getByRole('link', { name: /Back to The Journal/i }).getAttribute('href')).toBe('/journal')
  })

  it('loads a detail page for an encoded non-ASCII slug and shows not-found for unknown slugs', () => {
    const posts = [
      makeRawPost(1, {
        title: "L'Écrin Maison",
        slug: 'l-écrin-maison',
      }),
    ]

    vi.spyOn(wixContentHook, 'useWixContent').mockReturnValue({
      data: posts,
      loading: false,
      error: null,
      refreshing: false,
    })

    const { unmount } = renderJournalRoutes(`/journal/${encodeURIComponent('l-écrin-maison')}`)
    expect(screen.getByRole('heading', { level: 2, name: "L'Écrin Maison" })).toBeDefined()
    expect(screen.getByText('Full rich body for entry 1')).toBeDefined()
    unmount()

    renderJournalRoutes('/journal/does-not-exist')
    expect(screen.getByText(/Journal entry not found/i)).toBeDefined()
    expect(screen.getByRole('link', { name: /Back to The Journal/i })).toBeDefined()
  })

  it('renders inline images in richContent without duplicating coverImage above the post title', () => {
    const postWithInlineImages = [
      makeRawPost(1, {
        title: "L'Écrin Maison",
        slug: 'l-écrin-maison',
        coverImage: 'wix:image://v1/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg/img.jpeg',
        coverImageDisplayed: true,
        richContent: {
          nodes: [
            {
              type: 'IMAGE',
              id: 'img-1',
              imageData: {
                altText: 'First inline image',
                image: { src: { id: '77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg' } },
              },
            },
            {
              type: 'IMAGE',
              id: 'img-2',
              imageData: {
                altText: 'Second inline image',
                image: { src: { id: '77cdd2_7b6f16ea1e3f4ea98f49c452ac6cbb78~mv2.webp' } },
              },
            },
          ],
        },
      }),
    ]

    vi.spyOn(wixContentHook, 'useWixContent').mockReturnValue({
      data: postWithInlineImages,
      loading: false,
      error: null,
      refreshing: false,
    })

    renderJournalRoutes('/journal')

    expect(document.querySelector('.journal-cover-image')).toBeNull()
    expect(screen.getByAltText('First inline image')).toBeDefined()
    expect(screen.getByAltText('Second inline image')).toBeDefined()
  })

  it('renders SVG category tags at the bottom of posts and filters Previous Journals on click', () => {
    const rawCategories = [
      { _id: 'cat-home', label: 'Homeware', slug: 'homeware' },
      { _id: 'cat-tex', label: 'Textiles', slug: 'textiles' },
    ]
    const posts = [
      makeRawPost(1, { title: 'Featured Homeware Post', categories: ['cat-home', 'cat-tex'] }),
      makeRawPost(2, { title: 'Previous Homeware Post', categories: ['cat-home'] }),
      makeRawPost(3, { title: 'Previous Textiles Post', categories: ['cat-tex'] }),
    ]

    vi.spyOn(wixContentHook, 'useWixContent').mockImplementation((fn) => {
      if (fn?.name === 'fetchJournalCategories') {
        return { data: rawCategories, loading: false, error: null, refreshing: false }
      }
      return { data: posts, loading: false, error: null, refreshing: false }
    })

    renderJournalRoutes('/journal')

    const homewareBtn = screen.getByRole('button', { name: 'Homeware' })
    expect(homewareBtn.querySelector('svg')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Textiles' }).querySelector('svg')).not.toBeNull()

    // Before filtering, both previous posts are visible
    const tbody = screen.getByRole('table', { name: /Previous Journals/i }).querySelector('tbody')
    expect(within(tbody).getAllByRole('row')).toHaveLength(2)

    // Click "Homeware" -> filters table to only the Homeware previous post
    fireEvent.click(homewareBtn)
    expect(within(tbody).getAllByRole('row')).toHaveLength(1)
    expect(within(tbody).getByText('Previous Homeware Post')).toBeDefined()
    expect(within(tbody).queryByText('Previous Textiles Post')).toBeNull()
    expect(screen.getByText(/Filtered by:/i)).toBeDefined()

    // Click "Clear filter" -> restores both previous posts
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }))
    expect(within(tbody).getAllByRole('row')).toHaveLength(2)
  })

  it('clicking a category tag on JournalDetailPage navigates to /journal filtered by that category', () => {
    const rawCategories = [{ _id: 'cat-home', label: 'Homeware', slug: 'homeware' }]
    const posts = [
      makeRawPost(1, { title: 'Latest Post', slug: 'latest-post', categories: [] }),
      makeRawPost(2, { title: 'Homeware Story', slug: 'homeware-story', categories: ['cat-home'] }),
      makeRawPost(3, { title: 'Uncategorised Story', slug: 'other-story', categories: [] }),
    ]

    vi.spyOn(wixContentHook, 'useWixContent').mockImplementation((fn) => {
      if (fn?.name === 'fetchJournalCategories') {
        return { data: rawCategories, loading: false, error: null, refreshing: false }
      }
      return { data: posts, loading: false, error: null, refreshing: false }
    })

    renderJournalRoutes('/journal/homeware-story')

    const homewareBtn = screen.getByRole('button', { name: 'Homeware' })
    expect(homewareBtn.querySelector('svg')).not.toBeNull()
    fireEvent.click(homewareBtn)

    // Now on /journal with Homeware filter active
    const tbody = screen.getByRole('table', { name: /Previous Journals/i }).querySelector('tbody')
    expect(within(tbody).getAllByRole('row')).toHaveLength(1)
    expect(within(tbody).getByText('Homeware Story')).toBeDefined()
    expect(within(tbody).queryByText('Uncategorised Story')).toBeNull()
  })
})
