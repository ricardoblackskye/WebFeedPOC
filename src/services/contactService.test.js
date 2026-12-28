import { describe, it, expect } from 'vitest'
import { validateContactForm, submitContactForm } from './contactService'

const VALID_FORM = {
  firstName: 'Jane',
  lastName: 'Doe',
  phone: '+44 7700 900123',
  email: 'jane@antiques.co.uk',
  subject: 'Antique mirror enquiry',
  message: 'Could you provide dimensions and delivery details?'
}

describe('validateContactForm', () => {
  it('returns an error for each missing required field', () => {
    const errors = validateContactForm({})
    expect(Object.keys(errors).sort()).toEqual([
      'email',
      'firstName',
      'lastName',
      'message',
      'phone',
      'subject'
    ])
  })

  it('treats whitespace-only values as missing', () => {
    const errors = validateContactForm({
      firstName: '   ',
      lastName: ' ',
      phone: '',
      email: '',
      subject: '\t',
      message: '          '
    })
    expect(errors.firstName).toBeDefined()
    expect(errors.lastName).toBeDefined()
    expect(errors.phone).toBeDefined()
    expect(errors.email).toBeDefined()
    expect(errors.subject).toBeDefined()
    expect(errors.message).toMatch(/10 characters/i)
  })

  it('rejects an invalid email and a short message', () => {
    const errors = validateContactForm({
      ...VALID_FORM,
      email: 'not-an-email',
      message: 'Hi'
    })
    expect(errors.firstName).toBeUndefined()
    expect(errors.lastName).toBeUndefined()
    expect(errors.phone).toBeUndefined()
    expect(errors.subject).toBeUndefined()
    expect(errors.email).toMatch(/valid email/i)
    expect(errors.message).toMatch(/10 characters/i)
  })

  it('returns an empty object for a complete six-field enquiry', () => {
    expect(validateContactForm(VALID_FORM)).toEqual({})
  })
})

describe('submitContactForm', () => {
  it('resolves with confirmation metadata for a valid payload', async () => {
    const result = await submitContactForm(VALID_FORM)
    expect(result.ok).toBe(true)
    expect(typeof result.submittedAt).toBe('string')
  })

  it('rejects an invalid payload', async () => {
    await expect(
      submitContactForm({
        firstName: '',
        lastName: '',
        phone: '',
        email: 'bad',
        subject: '',
        message: ''
      })
    ).rejects.toThrow(/invalid contact form/i)
  })
})
