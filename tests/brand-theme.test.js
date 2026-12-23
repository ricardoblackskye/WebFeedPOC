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

  it('uses Warm Stone and dark tile ink on .app-footer and orders .footer-nav a before .app-nav a:hover', () => {
    const appCss = read('src/App.css')
    const footerBlock = appCss.match(/\.app-footer\s*\{[^}]*\}/)?.[0] ?? ''
    const footerNavLinkBlock = appCss.match(/\.footer-nav a\s*\{[^}]*\}/)?.[0] ?? ''

    expect(footerBlock).toMatch(/background-color:\s*var\(--color-surface\)/)
    expect(footerBlock).toMatch(/color:\s*var\(--color-tile-text\)/)
    expect(footerBlock).not.toMatch(/var\(--color-forest-slate\)/)

    expect(footerNavLinkBlock).toMatch(/color:\s*var\(--color-tile-heading\)/)
    expect(footerNavLinkBlock).not.toMatch(/var\(--color-linen\)/)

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
