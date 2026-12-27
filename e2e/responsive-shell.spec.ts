import { test, expect, type Page } from '@playwright/test'

/** Assert no horizontal overflow on the current page. */
async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => (document.scrollingElement?.scrollWidth ?? 0) > (document.scrollingElement?.clientWidth ?? 0)
  )
  expect(overflow, 'page should not have a horizontal scrollbar').toBe(false)
}

/** Count the resolved grid tracks of the product list. */
async function productGridTracks(page: Page): Promise<number> {
  await page.waitForSelector('.product-card', { timeout: 15000 })
  return page.locator('.product-list').evaluate(
    (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length
  )
}

// ---- Mobile 320px ----
test.describe('Mobile shell (320px)', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('no horizontal overflow', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await expectNoHorizontalScroll(page)
  })

  test('header font <= 2rem and nav collapsed into hamburger', async ({ page }) => {
    await page.goto('/')
    const fs = await page.locator('.app-header h1').evaluate(
      (el) => parseFloat(getComputedStyle(el).fontSize)
    )
    expect(fs, 'h1 should be <= 2rem (32px) at 320px').toBeLessThanOrEqual(32)

    const toggle = page.locator('.nav-toggle')
    await expect(toggle, 'hamburger toggle should be visible on mobile').toBeVisible()
    await expect(page.locator('#primary-nav'), 'nav hidden until toggled').toBeHidden()

    await toggle.click()
    await expect(page.locator('#primary-nav'), 'nav shown after toggle').toBeVisible()
  })

  test('product grid is 1-column', async ({ page }) => {
    await page.goto('/')
    expect(await productGridTracks(page), 'grid should be 1 column at 320px').toBe(1)
  })
})

// ---- Tablet 768px ----
test.describe('Tablet shell (768px)', () => {
  test.use({ viewport: { width: 768, height: 1024 } })

  test('nav shown inline, grid 2-column, no overflow', async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await expect(page.locator('.nav-toggle'), 'no hamburger at tablet width').toBeHidden()
    await expect(page.locator('#primary-nav'), 'inline nav shown at tablet width').toBeVisible()

    await expectNoHorizontalScroll(page)

    expect(await productGridTracks(page), 'grid should be 2 columns at 768px').toBe(2)
  })
})

// ---- Boundary correctness (no off-by-one between tiers) ----
// Reviewer flagged a possible off-by-one at 480px between the phone (≤479)
// and tablet (480–768) tiers, and at 640px for the hamburger. These tests pin
// the behaviour at the exact boundaries.
test.describe('Breakpoint boundaries', () => {
  test('exactly 480px → 2-column grid (not phone 1-col)', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 800 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    expect(
      await productGridTracks(page),
      'at the 480px boundary the tablet tier (2-col) must win'
    ).toBe(2)
  })

  test('hamburger is inclusive at 640px; inline nav resumes at 641px', async ({ page }) => {
    // Boundary check: `width <= 640px` is inclusive, so 640px is collapsed
    // (hamburger visible, inline nav hidden) and 641px is inline. This proves
    // the breakpoint is contiguous with no off-by-one gap.
    await page.setViewportSize({ width: 640, height: 800 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')
    await expect(
      page.locator('.nav-toggle'),
      'at exactly 640px (inclusive) the hamburger is shown'
    ).toBeVisible()
    await expect(page.locator('#primary-nav'), 'at 640px the inline nav is hidden').toBeHidden()

    await page.setViewportSize({ width: 641, height: 800 })
    await page.waitForLoadState('networkidle')
    await expect(
      page.locator('#primary-nav'),
      'at 641px the inline nav resumes'
    ).toBeVisible()
    await expect(page.locator('.nav-toggle'), 'at 641px the hamburger is hidden').toBeHidden()
  })
})

// ---- Desktop 1280px (preserved) ----
test.describe('Desktop shell (1280px)', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('header restored to 3.5rem, grid auto-fill', async ({ page }) => {
    await page.goto('/')

    const fs = await page.locator('.app-header h1').evaluate(
      (el) => parseFloat(getComputedStyle(el).fontSize)
    )
    expect(fs, 'h1 should be ~3.5rem (56px) on desktop').toBeCloseTo(56, 0)

    await expect(page.locator('.nav-toggle'), 'no hamburger on desktop').toBeHidden()
    await expect(page.locator('#primary-nav'), 'inline nav shown on desktop').toBeVisible()
  })
})

// ---- Issue #423 regressions ----
test.describe('Homepage responsive regressions (#423)', () => {
  test('mobile product detail round-trip snaps product tiles evenly inside viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/')
    await page.waitForSelector('.product-card-link', { timeout: 15000 })
    await expectNoHorizontalScroll(page)

    await page.locator('.product-card-link').first().click()
    await page.waitForSelector('.product-page', { timeout: 15000 })
    await expectNoHorizontalScroll(page)

    await page.goBack()
    await page.waitForSelector('.product-card', { timeout: 15000 })
    await expectNoHorizontalScroll(page)

    const cardBox = await page.locator('.product-card').first().boundingBox()
    expect(cardBox).not.toBeNull()
    if (cardBox) {
      expect(cardBox.x).toBeGreaterThanOrEqual(0)
      expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(375.5)
      const rightMargin = 375 - (cardBox.x + cardBox.width)
      expect(Math.abs(cardBox.x - rightMargin)).toBeLessThanOrEqual(2)
    }
  })

  test('header brand never overlaps navigation links across intermediate widths (1280px down to 320px)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    for (const width of [1280, 1220, 1181, 1180, 1100, 1024, 900, 768, 641]) {
      await page.setViewportSize({ width, height: 800 })
      await expectNoHorizontalScroll(page)

      const brandBox = await page.locator('.app-header-brand img.brand-wordmark').boundingBox()
      expect(brandBox, `brand wordmark visible at ${width}px`).not.toBeNull()

      const overlaps = await page.evaluate(() => {
        const brand = document.querySelector('.app-header-brand img.brand-wordmark')?.getBoundingClientRect()
        if (!brand) return ['missing-brand']
        const items = [...document.querySelectorAll('.app-nav a, .cart-btn')]
        if (items.length === 0) return ['missing-nav-items']
        const visibleItems = items.filter((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        })
        if (visibleItems.length === 0) return ['no-visible-nav-items']
        return visibleItems
          .filter((el) => {
            const r = el.getBoundingClientRect()
            const horizOverlap = r.left < brand.right - 0.5 && r.right > brand.left + 0.5
            const vertOverlap = r.top < brand.bottom - 0.5 && r.bottom > brand.top + 0.5
            return horizOverlap && vertOverlap
          })
          .map((el) => el.textContent?.trim() || el.className)
      })
      expect(overlaps, `no nav overlap with brand at ${width}px`).toEqual([])
    }

    const boxesOverlap = (
      a: { x: number; y: number; width: number; height: number },
      b: { x: number; y: number; width: number; height: number }
    ): boolean => {
      const horizOverlap = a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5
      const vertOverlap = a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5
      return horizOverlap && vertOverlap
    }

    for (const width of [640, 320]) {
      await page.setViewportSize({ width, height: 800 })
      await expectNoHorizontalScroll(page)

      const toggleBox = await page.locator('.nav-toggle').boundingBox()
      const brandBox = await page.locator('.app-header-brand img.brand-wordmark').boundingBox()
      const cartBox = await page.locator('.cart-btn').boundingBox()

      expect(toggleBox, `nav toggle visible at ${width}px`).not.toBeNull()
      expect(brandBox, `brand wordmark visible at ${width}px`).not.toBeNull()
      expect(cartBox, `cart button visible at ${width}px`).not.toBeNull()

      if (toggleBox && brandBox && cartBox) {
        expect(boxesOverlap(toggleBox, brandBox), `toggle and brand do not overlap at ${width}px`).toBe(false)
        expect(boxesOverlap(brandBox, cartBox), `brand and cart do not overlap at ${width}px`).toBe(false)
        expect(boxesOverlap(toggleBox, cartBox), `toggle and cart do not overlap at ${width}px`).toBe(false)
      }
    }
  })

  test('stacked hero copy is centered at <= 900px and curated antiques arrows scroll track', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 })
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    const copyAlign = await page.locator('.home-hero-copy').evaluate(
      (el) => getComputedStyle(el).textAlign
    )
    expect(copyAlign).toBe('center')

    const scrollbarWidth = await page.locator('.curated-track').evaluate(
      (el) => getComputedStyle(el).scrollbarWidth
    )
    expect(scrollbarWidth).toBe('none')

    const leftBtn = page.getByRole('button', { name: 'Scroll curated antiques left' })
    const rightBtn = page.getByRole('button', { name: 'Scroll curated antiques right' })
    await expect(leftBtn).toBeDisabled()
    await expect(rightBtn).toBeEnabled()

    await rightBtn.click()
    await expect.poll(
      () => page.locator('.curated-track').evaluate((el) => el.scrollLeft),
      { timeout: 5000 }
    ).toBeGreaterThan(0)
    await expect(leftBtn).toBeEnabled()
  })
})
