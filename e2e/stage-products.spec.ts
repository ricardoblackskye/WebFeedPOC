import { test, expect } from '@playwright/test'
import { waitForLoadingToFinish, revealPrimaryNav } from './helpers'

// 1x1 transparent PNG
const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

test.describe('Stage a Room (#436)', () => {
  test('header "Stage a Room" link navigates to /stage-products and preserves single h1', async ({ page }) => {
    await page.route('**/api/stage-room', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ used: 0, limit: 5, remaining: 5 })
        })
        return
      }
      await route.continue()
    })

    await page.goto('/')
    await waitForLoadingToFinish(page)
    await revealPrimaryNav(page)

    const stageLink = page.locator('.app-nav-right a[href="/stage-products"]')
    await expect(stageLink).toBeVisible()
    await expect(stageLink).toContainText('Stage a Room')

    await stageLink.click()
    await expect(page).toHaveURL(/\/stage-products$/)
    await expect(page).toHaveTitle(/Stage a Room/)
    await expect(page.getByRole('heading', { level: 2, name: 'Stage a Room' })).toBeVisible()
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('.stage-instructions')).toBeVisible()
  })

  test('save item from shop, upload room photo, and stage products via /api/stage-room', async ({ page }) => {
    await page.route('**/api/stage-room', async (route) => {
      const method = route.request().method()
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ used: 0, limit: 5, remaining: 5 })
        })
        return
      }
      if (method === 'POST') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            imageBase64: TINY_PNG_BASE64,
            mimeType: 'image/png',
            used: 1,
            limit: 5,
            remaining: 4
          })
        })
        return
      }
      await route.continue()
    })

    await page.goto('/')
    await waitForLoadingToFinish(page)

    const firstSaveBtn = page.locator('.product-card .save-item-btn').first()
    await expect(firstSaveBtn).toBeVisible()
    await firstSaveBtn.click()
    await expect(firstSaveBtn).toHaveAttribute('aria-pressed', 'true')

    await revealPrimaryNav(page)
    await page.locator('.app-nav-right a[href="/stage-products"]').click()
    await expect(page).toHaveURL(/\/stage-products$/)

    // Saved item appears with checkbox
    const firstCheckbox = page.locator('.stage-product-list input[type="checkbox"]').first()
    await expect(firstCheckbox).toBeVisible()
    await firstCheckbox.check()

    // Upload a room photo
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: 'room.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG_BASE64, 'base64')
    })

    await expect(page.getByAltText(/uploaded room preview/i)).toBeVisible()

    const addProductsBtn = page.getByRole('button', { name: /^add products$/i })
    await expect(addProductsBtn).toBeEnabled()
    await addProductsBtn.click()

    await expect(page.getByAltText(/staged room result/i)).toBeVisible({ timeout: 15000 })
    await expect(page.locator('.stage-quota-badge')).toContainText('4 of 5')
  })
})
