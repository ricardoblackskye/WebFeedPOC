import { test, expect } from '@playwright/test'

test.describe('Contact Us API (#428)', () => {
  test('serves the Wix contact handler in local development', async ({ request }) => {
    const response = await request.post('/api/wix-contact', {
      data: {
        firstName: '',
        lastName: '',
        phone: '',
        email: '',
        subject: '',
        message: ''
      }
    })

    expect(response.status()).toBe(400)
    const body = await response.json()
    expect(body.error).toBe('Invalid contact form submission')
    expect(Object.keys(body.fieldErrors).sort()).toEqual([
      'email',
      'firstName',
      'lastName',
      'message',
      'phone',
      'subject'
    ])
  })
})
