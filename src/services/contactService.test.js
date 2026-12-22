import { describe, it, expect } from 'vitest'
import { validateContactForm, submitContactForm } from './contactService'

describe('validateContactForm', () => {
  it('returns errors for empty required fields', () => {
    const errors = validateContactForm({ name: '', email: '', subject: '', message: '' })
    expect(errors.name).toBeDefined()
    expect(errors.email).toBeDefined()
    expect(errors.subject).toBeDefined()
    expect(errors.message).toBeDefined()
  })

  it('rejects invalid email and short messages', () => {
    const errors = validateContactForm({
      name: 'Alice',
      email: 'not-an-email',
      subject: 'Question',
      message: 'Hi'
    })
    expect(errors.name).toBeUndefined()
    expect(errors.subject).toBeUndefined()
    expect(errors.email).toMatch(/valid email/i)
    expect(errors.message).toMatch(/10 characters/i)
  })

  it('returns an empty object for valid input', () => {
    const errors = validateContactForm({
      name: 'Alice',
      email: 'alice@antiques.co.uk',
      subject: 'Clock enquiry',
      message: 'Is the Georgian bracket clock still available for viewing?'
    })
    expect(errors).toEqual({})
  })
})

describe('submitContactForm', () => {
  it('resolves with confirmation metadata for valid payloads', async () => {
    const result = await submitContactForm({
      name: 'Alice',
      email: 'alice@antiques.co.uk',
      subject: 'Clock enquiry',
      message: 'Is the Georgian bracket clock still available for viewing?'
    })
    expect(result.ok).toBe(true)
    expect(typeof result.submittedAt).toBe('string')
  })

  it('rejects invalid payloads', async () => {
    await expect(
      submitContactForm({ name: '', email: 'bad', subject: '', message: '' })
    ).rejects.toThrow(/invalid contact form/i)
  })
})
