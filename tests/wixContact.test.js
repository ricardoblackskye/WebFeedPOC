import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import handler, { WIX_CONTACT_FORM } from '../api/wix-contact.js'

const wixMocks = vi.hoisted(() => {
  const generateVisitorTokens = vi.fn()
  const createClient = vi.fn(() => ({ auth: { generateVisitorTokens } }))
  const OAuthStrategy = vi.fn((config) => ({ type: 'oauth', ...config }))
  return { generateVisitorTokens, createClient, OAuthStrategy }
})

vi.mock('@wix/sdk', () => ({
  createClient: wixMocks.createClient,
  OAuthStrategy: wixMocks.OAuthStrategy
}))

const CONTENT_CLIENT_ID = 'content-site-client-id'
const SUBMISSIONS_URL = 'https://www.wixapis.com/form-submission-service/v4/submissions'
const UNAVAILABLE = 'Unable to send your message right now. Please try again.'

const VALID_PAYLOAD = {
  firstName: 'Jane',
  lastName: 'Doe',
  phone: '+44 7700 900123',
  email: 'jane@antiques.co.uk',
  subject: 'Antique mirror enquiry',
  message: 'Could you provide dimensions and delivery details?'
}

function createRes () {
  const res = {
    statusCode: null,
    body: null,
    status (code) { res.statusCode = code; return res },
    json (payload) { res.body = payload; return res }
  }
  return res
}

function createWixResponse ({ status = 200, body = {} } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  }
}

const originalClientId = process.env.WIX_CONTENT_CLIENT_ID

describe('api/wix-contact handler', () => {
  let fetchMock
  let errorSpy

  beforeEach(() => {
    delete process.env.WIX_CONTENT_CLIENT_ID
    vi.clearAllMocks()
    wixMocks.generateVisitorTokens.mockResolvedValue({
      accessToken: { value: 'visitor-token' }
    })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    errorSpy.mockRestore()
    if (originalClientId === undefined) {
      delete process.env.WIX_CONTENT_CLIENT_ID
    } else {
      process.env.WIX_CONTENT_CLIENT_ID = originalClientId
    }
  })

  it('exposes the Wix Forms form and the six field targets', () => {
    expect(WIX_CONTACT_FORM.formId).toBe('a5525783-de5c-4f36-9e11-f6083bf02f8c')
    expect(WIX_CONTACT_FORM.fields).toEqual({
      firstName: 'first_name_59c9',
      lastName: 'last_name_4fa3',
      phone: 'phone_b23a',
      email: 'email_e5f9',
      subject: 'subject',
      message: 'long_answer_4fa2'
    })
  })

  it('rejects non-POST methods with 405 and does not call Wix', async () => {
    const res = createRes()
    await handler({ method: 'GET', env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)
    expect(res.statusCode).toBe(405)
    expect(res.body).toEqual({ error: 'Method not allowed' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns 400 with fieldErrors for a missing or blank payload and does not call Wix', async () => {
    const res = createRes()
    await handler(
      { method: 'POST', body: { firstName: ' ', email: 'bad' }, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } },
      res
    )
    expect(res.statusCode).toBe(400)
    expect(res.body.error).toBe('Invalid contact form submission')
    expect(Object.keys(res.body.fieldErrors).sort()).toEqual([
      'email', 'firstName', 'lastName', 'message', 'phone', 'subject'
    ])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns 500 when the content client id is not configured and does not call Wix', async () => {
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: {} }, res)
    expect(res.statusCode).toBe(500)
    expect(res.body).toEqual({ error: 'Wix contact form not configured' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('creates the Wix Forms submission with the six targets and the visitor token', async () => {
    fetchMock.mockResolvedValue(
      createWixResponse({ status: 200, body: { submission: { id: 'sub-1', status: 'CONFIRMED' } } })
    )
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(wixMocks.createClient).toHaveBeenCalledWith({
      auth: { type: 'oauth', clientId: CONTENT_CLIENT_ID }
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(SUBMISSIONS_URL)
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('visitor-token')
    expect(JSON.parse(init.body)).toEqual({
      submission: {
        formId: 'a5525783-de5c-4f36-9e11-f6083bf02f8c',
        submissions: {
          first_name_59c9: 'Jane',
          last_name_4fa3: 'Doe',
          phone_b23a: '+44 7700 900123',
          email_e5f9: 'jane@antiques.co.uk',
          subject: 'Antique mirror enquiry',
          long_answer_4fa2: 'Could you provide dimensions and delivery details?'
        }
      }
    })
    expect(res.statusCode).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.submissionId).toBe('sub-1')
    expect(typeof res.body.submittedAt).toBe('string')
  })

  it('reads the client id from process.env when req.env does not carry it', async () => {
    process.env.WIX_CONTENT_CLIENT_ID = CONTENT_CLIENT_ID
    fetchMock.mockResolvedValue(
      createWixResponse({ status: 200, body: { submission: { id: 'sub-env', status: 'CONFIRMED' } } })
    )
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: {} }, res)

    expect(wixMocks.createClient).toHaveBeenCalledWith({
      auth: { type: 'oauth', clientId: CONTENT_CLIENT_ID }
    })
    expect(res.statusCode).toBe(200)
  })

  it('maps Wix validation errors onto the website fields with 422', async () => {
    fetchMock.mockResolvedValue(createWixResponse({
      status: 400,
      body: {
        message: 'Validation failed: submission Submission does not satisfy form requirements',
        details: {
          validationError: {
            fieldViolations: [{
              ruleName: 'SUBMISSION_VALIDATION',
              field: 'submission',
              description: 'Submission does not satisfy form requirements',
              data: {
                errors: [
                  { errorPath: 'phone_b23a', errorType: 'UNKNOWN_VALUE_ERROR', errorMessage: 'phone looks wrong', params: {} },
                  { errorPath: 'first_name_59c9', errorType: 'REQUIRED_VALUE_ERROR', errorMessage: 'must have required property', params: {} }
                ]
              }
            }]
          }
        }
      }
    }))
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(res.statusCode).toBe(422)
    expect(res.body).toEqual({
      error: 'Please check the highlighted fields.',
      fieldErrors: {
        phone: 'Please check this field.',
        firstName: 'Please fill in this field.'
      }
    })
  })

  it('returns 502 when a Wix validation error cannot be mapped to a field', async () => {
    fetchMock.mockResolvedValue(createWixResponse({
      status: 400,
      body: {
        details: {
          validationError: {
            fieldViolations: [{
              data: { errors: [{ errorPath: 'unknown_target', errorType: 'UNKNOWN_VALUE_ERROR' }] }
            }]
          }
        }
      }
    }))
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(res.statusCode).toBe(502)
    expect(res.body).toEqual({ error: UNAVAILABLE })
  })

  it('returns 502 when Wix answers with an error status', async () => {
    fetchMock.mockResolvedValue(createWixResponse({ status: 500, body: { message: 'Server error' } }))
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(res.statusCode).toBe(502)
    expect(res.body).toEqual({ error: UNAVAILABLE })
  })

  it('returns 502 when the Wix request throws', async () => {
    fetchMock.mockRejectedValue(new Error('network down'))
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(res.statusCode).toBe(502)
    expect(res.body).toEqual({ error: UNAVAILABLE })
  })

  it('reports success for a PENDING submission (Wix creates it, just not confirmed yet)', async () => {
    fetchMock.mockResolvedValue(
      createWixResponse({ status: 200, body: { submission: { id: 'sub-2', status: 'PENDING' } } })
    )
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(res.statusCode).toBe(200)
    expect(res.body.ok).toBe(true)
    expect(res.body.submissionId).toBe('sub-2')
  })

  it('returns 502 when Wix rejects the submission', async () => {
    fetchMock.mockResolvedValue(
      createWixResponse({ status: 200, body: { submission: { id: 'sub-3', status: 'REJECTED' } } })
    )
    const res = createRes()
    await handler({ method: 'POST', body: VALID_PAYLOAD, env: { WIX_CONTENT_CLIENT_ID: CONTENT_CLIENT_ID } }, res)

    expect(res.statusCode).toBe(502)
    expect(res.body).toEqual({ error: UNAVAILABLE })
  })
})
