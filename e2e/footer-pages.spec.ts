import { test, expect, type Page } from '@playwright/test'
import { waitForLoadingToFinish } from './helpers'

async function waitForFooterPageReady (page: Page): Promise<void> {
  await page.waitForFunction(
    () => !document.querySelector('[aria-label="Loading content"]'),
    { timeout: 15000 }
  )
}

test.describe('Footer navigation & CMS pages', () => {
  test('footer renders all four menu links above the copyright line on home page', async ({ page }) => {
    await page.goto('/')
    await waitForLoadingToFinish(page)

    const footerNav = page.locator('footer.app-footer nav[aria-label="Footer navigation"]')
    await expect(footerNav).toBeVisible()
    await expect(footerNav.locator('a[href="/terms-and-conditions"]')).toContainText('Terms and Conditions')
    await expect(footerNav.locator('a[href="/privacy"]')).toContainText('Privacy')
    await expect(footerNav.locator('a[href="/returns-policy"]')).toContainText('Returns Policy')
    await expect(footerNav.locator('a[href="/contact"]')).toContainText('Contact Us')
  })

  const cmsPages = [
    { path: '/terms-and-conditions', title: 'Terms and Conditions' },
    { path: '/privacy', title: 'Privacy' },
    { path: '/returns-policy', title: 'Returns Policy' }
  ]

  for (const { path, title } of cmsPages) {
    test(`navigates to ${title} (${path}) and renders heading plus content/empty/error state`, async ({ page }) => {
      await page.goto(path)
      await waitForFooterPageReady(page)

      await expect(page).toHaveTitle(new RegExp(title))
      await expect(page.locator('h1')).toHaveCount(1)
      await expect(page.locator('.footer-page-heading')).toContainText(title)

      const hasArticle = await page.locator('.footer-page-article').isVisible().catch(() => false)
      const hasEmpty = await page.locator('.footer-page-empty').isVisible().catch(() => false)
      const hasError = await page.locator('.footer-page-error').isVisible().catch(() => false)
      expect(hasArticle || hasEmpty || hasError).toBe(true)
    })
  }

  test('Contact Us page validates input and submits a valid enquiry', async ({ page }) => {
    const postedBodies: Array<Record<string, unknown>> = []
    await page.route('**/api/wix-contact', async (route) => {
      postedBodies.push(route.request().postDataJSON())
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true, submittedAt: '2026-12-28T12:00:00.000Z' })
      })
    })

    await page.goto('/contact')

    await expect(page).toHaveTitle(/Contact Us/)
    await expect(page.locator('h1')).toHaveCount(1)

    await page.getByRole('button', { name: /send message/i }).click()
    await expect(page.locator('#contact-first-name')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#contact-last-name')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#contact-phone')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true')

    await page.locator('#contact-first-name').fill('Jane')
    await page.locator('#contact-last-name').fill('Doe')
    await page.locator('#contact-phone').fill('+44 7700 900123')
    await page.locator('#contact-email').fill('jane@antiques.co.uk')
    await page.locator('#contact-subject').fill('Antique mirror enquiry')
    await page.locator('#contact-message').fill('Could you provide dimensions and delivery details?')

    await page.getByRole('button', { name: /send message/i }).click()
    await expect(page.getByRole('status')).toContainText('Thank you, Jane')

    expect(postedBodies).toHaveLength(1)
    expect(postedBodies[0]).toEqual({
      firstName: 'Jane',
      lastName: 'Doe',
      phone: '+44 7700 900123',
      email: 'jane@antiques.co.uk',
      subject: 'Antique mirror enquiry',
      message: 'Could you provide dimensions and delivery details?'
    })
  })
})
