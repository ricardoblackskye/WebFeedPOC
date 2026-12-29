import { test, expect, type Page } from '@playwright/test'
import { waitForLoadingToFinish, revealPrimaryNav } from './helpers'

async function waitForJournalReady (page: Page): Promise<void> {
  await page.waitForFunction(
    () => !document.querySelector('[aria-label="Loading journal entries"]'),
    { timeout: 15000 }
  )
}

test.describe('The Journal (#432)', () => {
  test('header "The Journal" link navigates to /journal and has no UI link to /architecture', async ({ page }) => {
    await page.goto('/')
    await waitForLoadingToFinish(page)
    await revealPrimaryNav(page)

    await expect(page.locator('header a[href="/architecture"]')).toHaveCount(0)

    const journalLink = page.locator('.app-nav-right a[href="/journal"]')
    await expect(journalLink).toBeVisible()
    await expect(journalLink).toContainText('The Journal')

    await journalLink.click()
    await expect(page).toHaveURL(/\/journal$/)
    await waitForJournalReady(page)

    await expect(page).toHaveTitle(/The Journal/)
    await expect(page.locator('.journal-heading')).toContainText('The Journal')

    // Preserves single-h1 accessibility (header brand wordmark)
    await expect(page.locator('h1')).toHaveCount(1)

    // Shows featured post, empty state, or error — never a blank page
    const hasFeatured = await page.locator('.journal-featured').isVisible().catch(() => false)
    const hasEmpty = await page.locator('.journal-empty').isVisible().catch(() => false)
    const hasError = await page.locator('.journal-error').isVisible().catch(() => false)
    expect(hasFeatured || hasEmpty || hasError).toBe(true)
  })

  test('direct /architecture route remains accessible for developers', async ({ page }) => {
    await page.goto('/architecture')
    await expect(page).toHaveURL(/\/architecture$/)
    await expect(page.locator('.architecture-page')).toBeVisible()
  })
})
