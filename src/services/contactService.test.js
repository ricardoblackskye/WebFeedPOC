import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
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
  let fetchMock

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('posts the six fields to /api/wix-contact and resolves the confirmation metadata', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, submittedAt: '2026-12-28T12:00:00.000Z' })
    })

    const result = await submitContactForm(VALID_FORM)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/wix-contact')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'content-type': 'application/json' })
    expect(JSON.parse(init.body)).toEqual(VALID_FORM)
    expect(result).toEqual({ ok: true, submittedAt: '2026-12-28T12:00:00.000Z' })
  })

  it('throws the error message the endpoint returns', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({
        error: 'Please check the highlighted fields.',
        fieldErrors: { phone: 'Please check this field.' }
      })
    })

    await expect(submitContactForm(VALID_FORM)).rejects.toThrow('Please check the highlighted fields.')
  })

  it('falls back to a generic message when the response is not JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError('Unexpected token <')
      }
    })

    await expect(submitContactForm(VALID_FORM)).rejects.toThrow(/unable to send your message right now/i)
  })

  it('hides network failures behind the generic message', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(submitContactForm(VALID_FORM)).rejects.toThrow(/unable to send your message right now/i)
  })

  it('rejects an invalid payload without calling the endpoint', async () => {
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
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
