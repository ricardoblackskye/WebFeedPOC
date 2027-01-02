import { describe, it, expect } from 'vitest'
import { extractWixSeo, toAbsoluteUrl } from './wixSeo'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

describe('extractWixSeo', () => {
  it('extracts title, meta name tags, and og property tags', () => {
    const ogImageUrl = `${WIX_MEDIA_BASE}/chair.jpg`
    const seoData = {
      tags: [
        {
          type: 'title',
          children: 'Custom SEO Title',
          disabled: false
        },
        {
          type: 'meta',
          props: {
            name: 'description',
            content: 'Discover the elegance of the Mid Century Slimline Nest/ Trio Teak Coffee Table C.1950.'
          },
          children: '',
          custom: false,
          disabled: false
        },
        {
          type: 'meta',
          props: {
            name: 'keywords',
            content: 'antiques, teak, coffee table'
          },
          disabled: false
        },
        {
          type: 'meta',
          props: {
            name: 'robots',
            content: 'index, follow'
          },
          disabled: false
        },
        {
          type: 'meta',
          props: {
            property: 'og:title',
            content: 'Custom OG Title'
          },
          disabled: false
        },
        {
          type: 'meta',
          props: {
            property: 'og:description',
            content: 'Custom OG Description'
          },
          disabled: false
        },
        {
          type: 'meta',
          props: {
            property: 'og:image',
            content: ogImageUrl
          },
          disabled: false
        }
      ]
    }

    expect(extractWixSeo(seoData)).toEqual({
      title: 'Custom SEO Title',
      description: 'Discover the elegance of the Mid Century Slimline Nest/ Trio Teak Coffee Table C.1950.',
      keywords: 'antiques, teak, coffee table',
      robots: 'index, follow',
      ogTitle: 'Custom OG Title',
      ogDescription: 'Custom OG Description',
      ogImage: ogImageUrl
    })
  })

  it('ignores disabled tags and empty or whitespace-only content', () => {
    const seoData = {
      tags: [
        {
          type: 'title',
          children: 'Disabled Title',
          disabled: true
        },
        {
          type: 'meta',
          props: {
            name: 'description',
            content: '   '
          },
          disabled: false
        },
        {
          type: 'meta',
          props: {
            name: 'keywords',
            content: ''
          },
          disabled: false
        },
        {
          type: 'meta',
          props: {
            property: 'og:title',
            content: 'Disabled OG Title'
          },
          disabled: true
        },
        {
          type: 'meta',
          props: {
            property: 'og:description',
            content: '  Valid OG Description  '
          },
          disabled: false
        }
      ]
    }

    expect(extractWixSeo(seoData)).toEqual({
      ogDescription: 'Valid OG Description'
    })
  })

  it('returns null when seoData is missing, has no tags, or yields no populated fields', () => {
    expect(extractWixSeo(null)).toBeNull()
    expect(extractWixSeo(undefined)).toBeNull()
    expect(extractWixSeo({})).toBeNull()
    expect(extractWixSeo({ tags: [] })).toBeNull()
    expect(extractWixSeo({
      tags: [
        { type: 'title', children: '   ', disabled: false },
        { type: 'meta', props: { name: 'description', content: 'Ignored' }, disabled: true },
        { type: 'meta', props: { name: 'unknown', content: 'Something' }, disabled: false }
      ]
    })).toBeNull()
  })
})

describe('toAbsoluteUrl', () => {
  it('resolves root path to site root URL', () => {
    expect(toAbsoluteUrl('/')).toBe('https://www.lecrinmaison.co.uk/')
  })

  it('resolves leading-slash relative path', () => {
    expect(toAbsoluteUrl('/products/chair')).toBe('https://www.lecrinmaison.co.uk/products/chair')
  })

  it('resolves relative path without leading slash', () => {
    expect(toAbsoluteUrl('products/chair')).toBe('https://www.lecrinmaison.co.uk/products/chair')
  })

  it('returns absolute URL unchanged', () => {
    expect(toAbsoluteUrl('https://www.lecrinmaison.co.uk/about')).toBe('https://www.lecrinmaison.co.uk/about')
  })

  it('resolves empty string to site root URL', () => {
    expect(toAbsoluteUrl('')).toBe('https://www.lecrinmaison.co.uk/')
  })
})
