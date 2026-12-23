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
})
