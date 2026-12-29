import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import WixRichContent from './WixRichContent'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

describe('WixRichContent (#432)', () => {
  it('renders paragraphs, headings, inline Wix images, lists, blockquotes, and text decorations safely', () => {
    const richContent = {
      nodes: [
        {
          type: 'HEADING',
          id: 'h1',
          headingData: { level: 1 },
          nodes: [{ type: 'TEXT', id: '', textData: { text: 'Section Heading', decorations: [] } }],
        },
        {
          type: 'PARAGRAPH',
          id: 'p1',
          nodes: [
            { type: 'TEXT', id: '', textData: { text: 'Bold', decorations: [{ type: 'BOLD' }] } },
            { type: 'TEXT', id: '', textData: { text: ' and ', decorations: [] } },
            {
              type: 'TEXT',
              id: '',
              textData: {
                text: 'Safe Link',
                decorations: [{ type: 'LINK', linkData: { link: { url: 'https://www.lecrinmaison.co.uk/about' } } }],
              },
            },
            {
              type: 'TEXT',
              id: '',
              textData: {
                text: 'Unsafe Link',
                decorations: [{ type: 'LINK', linkData: { link: { url: 'javascript:alert(1)' } } }],
              },
            },
          ],
        },
        {
          type: 'IMAGE',
          id: 'img1',
          imageData: {
            altText: 'Antique box',
            image: { src: { id: '77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg' }, width: 2048, height: 2048 },
            containerData: { alignment: 'CENTER', width: { custom: '276' } },
          },
        },
        {
          type: 'BULLETED_LIST',
          id: 'ul1',
          nodes: [
            {
              type: 'LIST_ITEM',
              id: 'li1',
              nodes: [
                {
                  type: 'PARAGRAPH',
                  id: 'lip1',
                  nodes: [{ type: 'TEXT', id: '', textData: { text: 'Bullet point', decorations: [] } }],
                },
              ],
            },
          ],
        },
        {
          type: 'BLOCKQUOTE',
          id: 'bq1',
          nodes: [
            {
              type: 'PARAGRAPH',
              id: 'bqp1',
              nodes: [{ type: 'TEXT', id: '', textData: { text: 'Quoted thought', decorations: [] } }],
            },
          ],
        },
        { type: 'DIVIDER', id: 'hr1', nodes: [] },
      ],
    }

    render(<WixRichContent content={richContent} />)

    // Heading level 1 is clamped to h3 so the page preserves a single h1
    expect(screen.getByRole('heading', { level: 3, name: 'Section Heading' })).toBeDefined()
    expect(document.querySelector('strong')?.textContent).toBe('Bold')

    const safeLink = screen.getByRole('link', { name: 'Safe Link' })
    expect(safeLink.getAttribute('href')).toBe('https://www.lecrinmaison.co.uk/about')
    expect(screen.queryByRole('link', { name: 'Unsafe Link' })).toBeNull()
    expect(screen.getByText(/Unsafe Link/)).toBeDefined()

    const img = screen.getByAltText('Antique box')
    expect(img.getAttribute('src')).toBe(`${WIX_MEDIA_BASE}/77cdd2_4c621d09b82846eba2330ff31cfa6cb7~mv2.jpeg`)

    expect(screen.getByText('Bullet point')).toBeDefined()
    expect(screen.getByText('Quoted thought')).toBeDefined()
    expect(document.querySelector('hr')).not.toBeNull()
  })

  it('falls back to plainFallback paragraphs when richContent has no nodes', () => {
    render(<WixRichContent content={null} plainFallback={'First line\n\nSecond line'} />)

    expect(screen.getByText('First line')).toBeDefined()
    expect(screen.getByText('Second line')).toBeDefined()
  })
})
