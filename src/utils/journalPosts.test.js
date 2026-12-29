import { describe, it, expect } from 'vitest'
import {
  normalizeJournalPosts,
  findJournalPostBySlug,
  formatJournalDate,
  richContentContainsImage,
  filterJournalPostsByCategory
} from './journalPosts'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

describe('journalPosts utilities (#432)', () => {
  it('sorts posts newest-first by publishedDate and normalizes Wix fields', () => {
    const rawPosts = [
      {
        _id: 'old-1',
        title: 'Older Journal',
        slug: 'older-journal',
        publishedDate: '2026-11-01T10:00:00.000Z',
        excerpt: 'Older excerpt',
        plainContent: 'Older body',
        timeToRead: 3
      },
      {
        _id: 'new-1',
        uuid: 'b1276297-8522-448b-a06e-d3e83b5574cb',
        title: "L'Écrin Maison",
        slug: 'l-écrin-maison',
        publishedDate: '2026-12-28T15:47:23.160Z',
        coverImage: 'wix:image://v1/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg/img.jpeg#originWidth=2048&originHeight=2048',
        coverImageDisplayed: true,
        excerpt: 'This is my first Journal',
        plainContent: 'This is my first Journal',
        richContent: { nodes: [{ type: 'PARAGRAPH', nodes: [] }] },
        timeToRead: 1
      }
    ]

    const posts = normalizeJournalPosts(rawPosts)
    expect(posts).toHaveLength(2)
    expect(posts[0]).toEqual({
      id: 'new-1',
      title: "L'Écrin Maison",
      slug: 'l-écrin-maison',
      publishedDate: '2026-12-28T15:47:23.160Z',
      coverImage: `${WIX_MEDIA_BASE}/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg`,
      coverImageDisplayed: true,
      excerpt: 'This is my first Journal',
      plainContent: 'This is my first Journal',
      richContent: { nodes: [{ type: 'PARAGRAPH', nodes: [] }] },
      timeToRead: 1,
      categories: []
    })
    expect(posts[1].id).toBe('old-1')
  })

  it('finds posts by decoded or encoded non-ASCII slug', () => {
    const posts = normalizeJournalPosts([
      { _id: '1', title: "L'Écrin Maison", slug: 'l-écrin-maison', publishedDate: '2026-12-28T15:47:23.160Z' }
    ])

    expect(findJournalPostBySlug(posts, 'l-écrin-maison')?.id).toBe('1')
    expect(findJournalPostBySlug(posts, encodeURIComponent('l-écrin-maison'))?.id).toBe('1')
    expect(findJournalPostBySlug(posts, 'missing-slug')).toBeNull()
    expect(findJournalPostBySlug([], 'l-écrin-maison')).toBeNull()
  })

  it('formats valid ISO dates and returns empty string for invalid dates', () => {
    expect(formatJournalDate('2026-12-28T15:47:23.160Z')).toMatch(/28 December 2026/)
    expect(formatJournalDate('not-a-date')).toBe('')
    expect(formatJournalDate(null)).toBe('')
  })

  it('returns empty array for invalid input', () => {
    expect(normalizeJournalPosts(null)).toEqual([])
    expect(normalizeJournalPosts([])).toEqual([])
  })

  it('detects when coverImage already appears as an inline IMAGE node in richContent', () => {
    const coverUrl = `${WIX_MEDIA_BASE}/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg`
    const richContent = {
      nodes: [
        {
          type: 'IMAGE',
          id: 'img-1',
          imageData: {
            image: { src: { id: '77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg' } }
          }
        }
      ]
    }

    expect(richContentContainsImage(richContent, coverUrl)).toBe(true)
    expect(richContentContainsImage(richContent, `${WIX_MEDIA_BASE}/other-image.webp`)).toBe(false)
    expect(richContentContainsImage(null, coverUrl)).toBe(false)
  })

  it('resolves category IDs from Blog/Categories and filters posts by category slug', () => {
    const rawCategories = [
      { _id: 'cat-home', label: 'Homeware', slug: 'homeware' },
      { _id: 'cat-tex', label: 'Textiles', slug: 'textiles' }
    ]
    const rawPosts = [
      { _id: '1', title: 'Post A', publishedDate: '2026-12-28T10:00:00.000Z', categories: ['cat-home', 'unknown-id'] },
      { _id: '2', title: 'Post B', publishedDate: '2026-12-27T10:00:00.000Z', categories: ['cat-tex'] },
      { _id: '3', title: 'Post C', publishedDate: '2026-12-26T10:00:00.000Z', categories: [] }
    ]

    const posts = normalizeJournalPosts(rawPosts, rawCategories)
    expect(posts[0].categories).toEqual([{ id: 'cat-home', label: 'Homeware', slug: 'homeware' }])
    expect(posts[1].categories).toEqual([{ id: 'cat-tex', label: 'Textiles', slug: 'textiles' }])
    expect(posts[2].categories).toEqual([])

    expect(filterJournalPostsByCategory(posts, 'homeware').map((p) => p.id)).toEqual(['1'])
    expect(filterJournalPostsByCategory(posts, 'textiles').map((p) => p.id)).toEqual(['2'])
    expect(filterJournalPostsByCategory(posts, '').map((p) => p.id)).toEqual(['1', '2', '3'])
  })
})
