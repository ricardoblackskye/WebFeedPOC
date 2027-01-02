import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const read = (relPath) => readFileSync(path.resolve(process.cwd(), relPath), 'utf8')

describe("L'Écrin Maison brand assets & index.html (#415)", () => {
  const expectedSvgs = [
    'public/favicon.svg',
    'public/images/logo-seal.svg',
    'public/images/logo-seal-dark.svg',
    'public/images/leaf-flourish.svg'
  ]

  it.each(expectedSvgs)('provides valid SVG asset %s using official palette colours', (svgPath) => {
    expect(existsSync(path.resolve(process.cwd(), svgPath))).toBe(true)
    const svg = read(svgPath)
    expect(svg).toMatch(/<svg[\s\S]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
    expect(svg).toMatch(/#b2945b/i)
  })

  it("wires /favicon.svg and L'Écrin Maison metadata in index.html", () => {
    const html = read('index.html')
    expect(html).toContain('href="/favicon.svg"')
    expect(html).not.toContain('/vite.svg')
    expect(html).toContain("L'Écrin Maison")
  })
})

describe("L'Écrin Maison palette & typography tokens in src/index.css (#415)", () => {
  const indexCss = read('src/index.css')

  it('defines all five official palette swatches on :root', () => {
    expect(indexCss).toMatch(/--color-forest-slate:\s*#2a332e/i)
    expect(indexCss).toMatch(/--color-gold:\s*#b2945b/i)
    expect(indexCss).toMatch(/--color-linen:\s*#efe9dc/i)
    expect(indexCss).toMatch(/--color-charcoal:\s*#1c1e1f/i)
    expect(indexCss).toMatch(/--color-stone:\s*#d8d1c4/i)
  })

  it('uses Raw Natural Linen as the default canvas and loads Display Serif + Tracked Sans fonts', () => {
    expect(indexCss).toMatch(/Cormorant\+Garamond/)
    expect(indexCss).toMatch(/Montserrat/)
    expect(indexCss).toMatch(/--color-bg:\s*var\(--color-linen\)/)
    expect(indexCss).toMatch(/background-color:\s*var\(--color-bg\)/)
  })
})

describe('Warm Stone tile surface & dark-ink tokens (#417)', () => {
  const indexCss = read('src/index.css')

  it('sets --color-surface to Warm Stone and defines invariant --color-tile-* tokens', () => {
    expect(indexCss).toMatch(/--color-surface:\s*var\(--color-stone\)/)
    expect(indexCss).toMatch(/--color-surface-subtle:\s*rgb\(42 51 46 \/ 8%\)/)
    expect(indexCss).toMatch(/--color-tile-text:\s*var\(--color-charcoal\)/)
    expect(indexCss).toMatch(/--color-tile-heading:\s*var\(--color-forest-slate\)/)
    expect(indexCss).toMatch(/--color-tile-muted:\s*#4a4f4c/i)
    expect(indexCss).toMatch(/--color-tile-accent:\s*#5c4300/i)
    expect(indexCss).toMatch(/--color-tile-border:\s*#bfb6a6/i)
    expect(indexCss).toMatch(/--color-border:\s*var\(--color-tile-border\)/)
  })

  it('keeps --color-surface Warm Stone in dark mode (does not flip back to dark slate)', () => {
    const darkBlockMatch = indexCss.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{[\s\S]*$/)
    expect(darkBlockMatch).not.toBeNull()
    const darkBlock = darkBlockMatch[0]
    expect(darkBlock).not.toMatch(/--color-surface\s*:/)
    expect(darkBlock).not.toMatch(/--color-surface-subtle\s*:/)
  })

  it('uses the header navy and light ink on .app-footer (#420) and orders .footer-nav a before .app-nav a:hover', () => {
    const appCss = read('src/App.css')
    const footerBlock = appCss.match(/\.app-footer\s*\{[^}]*\}/)?.[0] ?? ''
    const footerNavLinkBlock = appCss.match(/\.footer-nav a\s*\{[^}]*\}/)?.[0] ?? ''

    expect(footerBlock).toMatch(/background-color:\s*var\(--color-header-bar\)/)
    expect(footerBlock).toMatch(/color:\s*var\(--color-linen\)/)
    expect(footerBlock).not.toMatch(/var\(--color-surface\)/)

    expect(footerNavLinkBlock).toMatch(/color:\s*var\(--color-linen\)/)
    expect(footerNavLinkBlock).not.toMatch(/var\(--color-tile-heading\)/)

    const footerNavIndex = appCss.indexOf('.footer-nav a {')
    const appNavHoverIndex = appCss.indexOf('.app-nav a:hover')
    expect(footerNavIndex).toBeGreaterThan(-1)
    expect(appNavHoverIndex).toBeGreaterThan(footerNavIndex)
  })

  it('uses Warm Stone surface and dark ink on CategoryFilter and SortControls tiles', () => {
    const categoryCss = read('src/components/CategoryFilter.css')
    const categoryFilterBlock = categoryCss.match(/\.category-filter\s*\{[^}]*\}/)?.[0] ?? ''
    const productsHeadingBlock = categoryCss.match(/\.products-section h2:has\(> \.product-count\)\s*\{[^}]*\}/)?.[0] ?? ''
    const categoryCountBlock = categoryCss.match(/\.category-count\s*\{[^}]*\}/)?.[0] ?? ''

    expect(categoryFilterBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(productsHeadingBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(categoryCountBlock).not.toMatch(/var\(--color-linen\)/)

    const sortCss = read('src/components/SortControls.css')
    const sortControlsBlock = sortCss.match(/\.sort-controls\s*\{[^}]*\}/)?.[0] ?? ''
    expect(sortControlsBlock).toMatch(/background:\s*var\(--color-surface\)/)
  })

  it('uses Warm Stone surface without linen text on order header tiles', () => {
    const confirmationCss = read('src/components/OrderConfirmation.css')
    const orderHeaderBlock = confirmationCss.match(/\.order-header\s*\{[^}]*\}/)?.[0] ?? ''
    const orderHeaderH1Block = confirmationCss.match(/\.order-header h1\s*\{[^}]*\}/)?.[0] ?? ''

    expect(orderHeaderBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(orderHeaderBlock).not.toMatch(/color:\s*var\(--color-linen\)/)
    expect(orderHeaderH1Block).not.toMatch(/color:\s*var\(--color-linen\)/)

    const historyCss = read('src/pages/OrderHistory.css')
    const orderCardHeaderBlock = historyCss.match(/\.order-card-header\s*\{[^}]*\}/)?.[0] ?? ''
    const orderCardHeaderH3Block = historyCss.match(/\.order-card-header h3\s*\{[^}]*\}/)?.[0] ?? ''

    expect(orderCardHeaderBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(orderCardHeaderBlock).not.toMatch(/color:\s*var\(--color-linen\)/)
    expect(orderCardHeaderH3Block).not.toMatch(/color:\s*var\(--color-linen\)/)
  })

  it('removes dark-mode pastel overrides from ProductCard, Cart, and ProductModal tiles', () => {
    const tileCssFiles = [
      'src/components/ProductCard.css',
      'src/components/Cart.css',
      'src/components/ProductModal.css'
    ]
    for (const file of tileCssFiles) {
      const css = read(file)
      expect(css).not.toMatch(/@media\s*\(prefers-color-scheme:\s*dark\)/)
      expect(css).not.toMatch(/#fca5a5/i)
      expect(css).not.toMatch(/#86efac/i)
    }
  })

  it('uses dark tile ink on ContactPage form fields', () => {
    const contactCss = read('src/pages/ContactPage.css')
    const fieldBlock = contactCss.match(/\.contact-field input,\s*\.contact-field textarea\s*\{[^}]*\}/)?.[0] ?? ''
    expect(fieldBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
  })

  it('uses var(--color-linen) midpoint on AboutPage and FooterContentPage shimmer gradients', () => {
    const aboutCss = read('src/pages/AboutPage.css')
    const aboutSkeletonBlock = aboutCss.match(/\.about-loading \.skeleton\s*\{[^}]*\}/)?.[0] ?? ''
    expect(aboutSkeletonBlock).toMatch(/var\(--color-linen\)\s*50%/)
    expect(aboutSkeletonBlock).not.toMatch(/var\(--color-stone\)\s*50%/)
    expect(aboutCss).not.toMatch(/rgb\(239 233 220 \/ 12%\)/)

    const footerPageCss = read('src/pages/FooterContentPage.css')
    const footerSkeletonBlock = footerPageCss.match(/\.footer-skeleton\s*\{[^}]*\}/)?.[0] ?? ''
    expect(footerSkeletonBlock).toMatch(/var\(--color-linen\)\s*50%/)
    expect(footerSkeletonBlock).not.toMatch(/var\(--color-stone\)\s*50%/)
    expect(footerPageCss).not.toMatch(/rgb\(239 233 220 \/ 12%\)/)
  })
})
describe('Blue header bar, hero and curated antiques row (#420)', () => {
  const indexCss = read('src/index.css')
  const appCss = read('src/App.css')
  const appJsx = read('src/App.jsx')
  const landingCss = read('src/components/HomeLanding.css')
  const landingJsx = read('src/components/HomeLanding.jsx')
  const headerDefaults = read('src/data/headerJewelBox.js')
  const curatedData = read('src/data/curatedAntiques.js')

  it('defines the client-specified navy #122438 and the quote-band cream on :root', () => {
    expect(indexCss).toMatch(/--color-header-bar:\s*#122438/i)
    expect(indexCss).toMatch(/--color-quote-band:\s*#f6f2e7/i)
  })

  it('paints the bar and the hero navy, the archive band cream and the curated row stone', () => {
    const header = appCss.match(/\.app-header\s*\{[^}]*\}/)?.[0] ?? ''
    expect(header).toMatch(/background-color:\s*var\(--color-header-bar\)/)

    const hero = landingCss.match(/\.home-hero\s*\{[^}]*\}/)?.[0] ?? ''
    expect(hero).toMatch(/background-color:\s*var\(--color-header-bar\)/)

    const band = landingCss.match(/\.archive-band\s*\{[^}]*\}/)?.[0] ?? ''
    expect(band).toMatch(/background-color:\s*var\(--color-quote-band\)/)

    const curated = landingCss.match(/\.curated-section\s*\{[^}]*\}/)?.[0] ?? ''
    expect(curated).toMatch(/background-color:\s*var\(--color-stone\)/)
  })

  it('puts the gold wordmark in the bar and renames the nav labels', () => {
    expect(appJsx).toContain('/images/brand-wordmark-gold.png')
    expect(appJsx).toContain('app-header-bar')
    expect(appJsx).toContain('Shop collection')
    expect(appJsx).toContain('Curated antiques')
    expect(appJsx).toContain('Textiles')
    expect(appJsx).toContain('Our Story')
    expect(appJsx).toContain('The Journal')
    expect(appJsx).toContain('Basket (')
    expect(appJsx).not.toContain('>About<')
    expect(appJsx).not.toContain('>Architecture<')
  })

  it('provides the gold wordmark variant and every mock image on disk', () => {
    const assets = [
      'public/images/brand-wordmark.png',
      'public/images/brand-wordmark-gold.png',
      'public/images/mock/hero-living-archive.svg',
      'public/images/mock/tile-textile-archive.svg',
      'public/images/mock/tile-earthenware.svg'
    ]
    for (const asset of assets) {
      expect(existsSync(path.resolve(process.cwd(), asset))).toBe(true)
    }
  })

  it('carries the hero copy, the CTA to the products and the two archive tiles from the mock', () => {
    const landingAndDefaults = landingJsx + '\n' + headerDefaults
    expect(landingAndDefaults).toContain('01 / The Living Archive')
    expect(landingAndDefaults).toContain('Curated Antiques, French Stoneware')
    expect(landingAndDefaults).toContain('Rare Objects of Sanctuary')
    expect(landingAndDefaults).toContain('Explore the new collection')
    expect(landingAndDefaults).toContain('An écrin is a jewel box')
    expect(landingAndDefaults).toContain('id="textile-archive"')
    expect(landingAndDefaults).toContain('id="curated-antiques"')
    expect(landingAndDefaults).toContain('The Textile Archive')
    expect(landingAndDefaults).toMatch(/Earthenware &(amp;)? Clay/)
    expect(landingAndDefaults).toContain('18th Century French Linen')
  })

  it('matches the footer tile to the header navy with light ink and gold hover (#420)', () => {
    const footerHover = appCss.match(/\.footer-nav a:hover,\s*\.footer-nav a:focus-visible\s*\{[^}]*\}/)?.[0] ?? ''
    expect(footerHover).toMatch(/color:\s*var\(--color-gold-light\)/)

    const footerSep = appCss.match(/\.footer-nav-sep\s*\{[^}]*\}/)?.[0] ?? ''
    expect(footerSep).toMatch(/color:\s*var\(--color-gold-light\)/)
  })

  it('draws the thin gold outline frame around the hero and the archive band (#420)', () => {
    const frame = landingCss.match(/\.home-frame-outline\s*\{[^}]*\}/)?.[0] ?? ''
    expect(frame).toMatch(/border:\s*1px solid rgb\(203 177 126/)
    expect(frame).toMatch(/border-radius:\s*10px/)
    expect(frame).toMatch(/inset:\s*0\.9rem var\(--frame-inset\) calc\(var\(--archive-pad-bottom\) - var\(--frame-gap-below-tiles\)\) var\(--frame-inset\)/)
    expect(landingJsx).toContain('className="home-frame-outline"')
    expect(landingJsx).toContain('className="home-frame"')
    expect(landingJsx).toMatch(/home-frame-outline[^>]*aria-hidden="true"/)
  })

  it('mocks the curated antiques row with items whose mock images exist', () => {
    const names = [
      '19th Century Stoneware Pitcher',
      'Directoire Brass Candlesticks',
      'Aged Terracotta Amphora',
      'Handwoven Linen Throw'
    ]
    for (const name of names) expect(curatedData).toContain(name)
    const images = [...curatedData.matchAll(/image: '([^']+)'/g)].map((m) => m[1])
    expect(images.length).toBeGreaterThanOrEqual(5)
    for (const img of images) {
      expect(existsSync(path.resolve(process.cwd(), 'public' + img))).toBe(true)
    }
  })
})

describe('Homepage responsive layout & carousel fixes (#423)', () => {
  const appCss = read('src/App.css')
  const landingCss = read('src/components/HomeLanding.css')
  const productListCss = read('src/components/ProductList.css')
  const productCardCss = read('src/components/ProductCard.css')
  const paginationCss = read('src/components/Pagination.css')

  it('prevents mobile horizontal overflow in .app-main, .product-list, .product-card and .pagination', () => {
    const appMainBlock = appCss.match(/\.app-main\s*\{[^}]*\}/)?.[0] ?? ''
    expect(appMainBlock).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s+350px/)

    const productsSectionBlock = appCss.match(/\.products-section\s*\{[^}]*\}/)?.[0] ?? ''
    expect(productsSectionBlock).toMatch(/min-width:\s*0/)

    expect(productListCss).toMatch(/minmax\(min\(100%,\s*280px\),\s*1fr\)/)
    expect(productListCss).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/)
    expect(productListCss).toMatch(/repeat\(2,\s*minmax\(0,\s*1fr\)\)/)

    const productCardBlock = productCardCss.match(/\.product-card\s*\{[^}]*\}/)?.[0] ?? ''
    expect(productCardBlock).toMatch(/min-width:\s*0/)

    const paginationBlock = paginationCss.match(/\.pagination\s*\{[^}]*\}/)?.[0] ?? ''
    expect(paginationBlock).toMatch(/flex-wrap:\s*wrap/)
  })

  it('stacks the header brand above a centered link row on medium viewports (641px to 1180px)', () => {
    expect(appCss).toMatch(/@media\s*\(width\s*>=\s*641px\)\s*and\s*\(width\s*<=\s*1180px\)/)
    expect(appCss).toMatch(/order:\s*-1/)
    expect(appCss).toMatch(/flex:\s*0 0 100%/)
  })

  it('centers stacked hero copy, tagline and archive quote at <= 900px', () => {
    const media900Index = landingCss.indexOf('@media (width <= 900px)')
    expect(media900Index).toBeGreaterThan(-1)
    const responsiveTail = landingCss.slice(media900Index)
    expect(responsiveTail).toMatch(/\.home-hero-copy\s*\{\s*text-align:\s*center;/)
    expect(responsiveTail).toMatch(/\.home-hero-tagline\s*\{\s*margin-inline:\s*auto;/)
    expect(responsiveTail).toMatch(/\.archive-quote\s*\{\s*text-align:\s*center;/)
  })

  it('hides the horizontal scrollbar on .curated-track and styles .curated-arrow controls', () => {
    const trackBlock = landingCss.match(/\.curated-track\s*\{[^}]*\}/)?.[0] ?? ''
    expect(trackBlock).toMatch(/scrollbar-width:\s*none/)
    expect(trackBlock).not.toMatch(/scrollbar-width:\s*thin/)
    expect(landingCss).toMatch(/\.curated-track::-webkit-scrollbar\s*\{\s*display:\s*none;/)
    expect(landingCss).toMatch(/\.curated-arrow\s*\{/)
  })
})

describe('Wix HeaderJewelBox top-tile wiring (#426)', () => {
  const landingCss = read('src/components/HomeLanding.css')
  const contentService = read('src/services/wixContentService.js')
  const headerDefaults = read('src/data/headerJewelBox.js')

  it('queries HeaderJewelBox and maps topTileMainImage, image, image2 and description fields', () => {
    expect(contentService).toContain("fetchCollection('HeaderJewelBox')")
    expect(headerDefaults).toContain('row.topTileMainImage')
    expect(headerDefaults).toContain('row.image')
    expect(headerDefaults).toContain('row.image2')
    expect(headerDefaults).toContain('row.description')
    expect(headerDefaults).toContain('row.image1Text1')
    expect(headerDefaults).toContain('row.image2Text')
  })

  it('frames .archive-tile-media img at 1 / 1 aspect-ratio so 1024x1024 Wix tiles do not clip top wall text', () => {
    const mediaImgBlock = landingCss.match(/\.archive-tile-media img\s*\{[^}]*\}/)?.[0] ?? ''
    expect(mediaImgBlock).toMatch(/aspect-ratio:\s*1\s*\/\s*1/)
  })
})

describe('Promoted products carousel wiring (#425)', () => {
  const landingCss = read('src/components/HomeLanding.css')
  const appJsx = read('src/App.jsx')

  it('wires filterPromotedProducts in App.jsx and styles curated card links and hover overlays', () => {
    expect(appJsx).toContain('filterPromotedProducts')
    expect(landingCss).toMatch(/\.curated-card-link\s*\{/)
    expect(landingCss).toMatch(/\.curated-thumb-wrap\s*\{/)
    expect(landingCss).toMatch(/\.curated-thumb-overlay\s*\{/)
    expect(landingCss).toMatch(/\.curated-card-link:hover \.curated-thumb-overlay/)
  })
})

describe('About Us top company details card (#431)', () => {
  const aboutCss = read('src/pages/AboutPage.css')
  const contentService = read('src/services/wixContentService.js')

  it('queries AboutLEcrinMaison and styles .about-company as a Warm Stone card with dark tile ink', () => {
    expect(contentService).toContain("fetchCollection('AboutLEcrinMaison')")

    const companyBlock = aboutCss.match(/\.about-company\s*\{[^}]*\}/)?.[0] ?? ''
    expect(companyBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(companyBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
    expect(companyBlock).not.toMatch(/var\(--color-linen\)/)
    expect(aboutCss).toMatch(/\.about-company-body img\s*\{[^}]*max-width:\s*100%/)
  })
})

describe('The Journal page Warm Stone styling & navigation (#432)', () => {
  const appJsx = read('src/App.jsx')
  const contentService = read('src/services/wixContentService.js')
  const journalCss = read('src/pages/JournalPage.css')

  it('routes The Journal header link to /journal with no UI link to /architecture', () => {
    expect(appJsx).toContain('<Link to="/journal">The Journal</Link>')
    expect(appJsx).not.toContain('to="/architecture"')
    expect(contentService).toContain("query('Blog/Posts')")
  })

  it('styles .journal-featured and .journal-archive as Warm Stone tiles with dark tile ink', () => {
    const featuredBlock = journalCss.match(/\.journal-featured\s*\{[^}]*\}/)?.[0] ?? ''
    const archiveBlock = journalCss.match(/\.journal-archive\s*\{[^}]*\}/)?.[0] ?? ''

    expect(featuredBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(featuredBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
    expect(featuredBlock).not.toMatch(/var\(--color-linen\)/)

    expect(archiveBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(archiveBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
    expect(archiveBlock).not.toMatch(/var\(--color-linen\)/)
  })
})

describe('Stage a Room page Warm Stone styling & routing (#436)', () => {
  const mainJsx = read('src/main.jsx')
  const entryServerJsx = read('src/entry-server.jsx')

  it('registers /stage-products in both client and SSR routers', () => {
    expect(mainJsx).toContain('path="stage-products"')
    expect(mainJsx).toContain('StageProductsPage')
    expect(entryServerJsx).toContain('path="stage-products"')
    expect(entryServerJsx).toContain('StageProductsPage')
  })

  it('styles .stage-card as a Warm Stone tile with gold top border and dark tile ink', () => {
    const stageCss = read('src/pages/StageProductsPage.css')
    const cardBlock = stageCss.match(/\.stage-card\s*\{[^}]*\}/)?.[0] ?? ''

    expect(cardBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(cardBlock).toMatch(/border-top:\s*2px solid var\(--color-gold\)/)
    expect(cardBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
    expect(cardBlock).not.toMatch(/var\(--color-linen\)/)
    expect(stageCss).toMatch(/@media\s*\(width\s*<=\s*768px\)/)
  })
})

describe('Site-wide promotion banner Warm Stone styling (#438)', () => {
  it('styles .promotion-banner as a Warm Stone surface with dark tile ink and no linen text', () => {
    const bannerCss = read('src/components/PromotionBanner.css')
    const bannerBlock = bannerCss.match(/\.promotion-banner\s*\{[^}]*\}/)?.[0] ?? ''

    expect(bannerBlock).toMatch(/background:\s*var\(--color-surface\)/)
    expect(bannerBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
    expect(bannerBlock).not.toMatch(/var\(--color-linen\)/)
    expect(bannerCss).not.toMatch(/color:\s*var\(--color-linen\)/)
  })
})

describe('Google Tag Manager integration (#441)', () => {
  it('embeds GTM-K5XX7F7J script and noscript snippet in index.html', () => {
    const html = read('index.html')
    expect(html).toContain('GTM-K5XX7F7J')
    expect(html).toContain('googletagmanager.com/gtm.js')
    expect(html).toContain('googletagmanager.com/ns.html?id=GTM-K5XX7F7J')
  })
})
