/**
 * Wix Contact Form API
 * POST /api/wix-contact - create a Wix Forms submission on the content site.
 *
 * The handler validates the six fields the contact page collects, obtains an
 * anonymous visitor token for the content site (OAuthStrategy), and creates
 * the submission through the Wix Forms Form Submissions API. The site
 * manager's alert email comes from the Wix Forms notification automation
 * attached to the form; nothing here sends email.
 */

import { createClient, OAuthStrategy } from '@wix/sdk'

const SUBMISSIONS_URL = 'https://www.wixapis.com/form-submission-service/v4/submissions'
const MIN_MESSAGE_LENGTH = 10
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UNAVAILABLE_MESSAGE = 'Unable to send your message right now. Please try again.'

// Wix Forms form on the content site (schema read 28 Dec 2026, form updatedDate
// 2026-12-28T11:56:00.415Z). Targets are field `target`s from Get Form; see
// WIX-API-INTEGRATION.md to re-read them if a field is recreated.
export const WIX_CONTACT_FORM = {
  formId: 'a5525783-de5c-4f36-9e11-f6083bf02f8c',
  fields: {
    firstName: 'first_name_59c9',
    lastName: 'last_name_4fa3',
    phone: 'phone_b23a',
    email: 'email_e5f9',
    subject: 'subject',
    message: 'long_answer_4fa2'
  }
}

const FIELD_NAMES_BY_TARGET = Object.fromEntries(
  Object.entries(WIX_CONTACT_FORM.fields).map(([field, target]) => [target, field])
)

function readText (value) {
  return typeof value === 'string' ? value.trim() : ''
}

function validatePayload (body) {
  const values = {}
  for (const field of Object.keys(WIX_CONTACT_FORM.fields)) {
    values[field] = readText(body?.[field])
  }

  const errors = {}
  if (!values.firstName) errors.firstName = 'Please enter your first name.'
  if (!values.lastName) errors.lastName = 'Please enter your last name.'
  if (!values.phone) errors.phone = 'Please enter your phone number.'
  if (!values.email || !EMAIL_PATTERN.test(values.email)) errors.email = 'Please enter a valid email address.'
  if (!values.subject) errors.subject = 'Please enter a subject.'
  if (values.message.length < MIN_MESSAGE_LENGTH) {
    errors.message = `Please enter a message of at least ${MIN_MESSAGE_LENGTH} characters.`
  }

  return { values, errors }
}

// Wix validation errors name the field by its `target` in errorPath. Never
// show Wix's errorMessage (unlocalised debug wording); use our own text.
function mapValidationErrors (data) {
  const errors = data?.details?.validationError?.fieldViolations?.[0]?.data?.errors
  if (!Array.isArray(errors) || errors.length === 0) {
    return null
  }

  const fieldErrors = {}
  for (const error of errors) {
    const field = FIELD_NAMES_BY_TARGET[error?.errorPath]
    if (!field) continue
    fieldErrors[field] = error?.errorType === 'REQUIRED_VALUE_ERROR'
      ? 'Please fill in this field.'
      : 'Please check this field.'
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : null
}

export default async function handler (req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { values, errors } = validatePayload(req.body)
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ error: 'Invalid contact form submission', fieldErrors: errors })
  }

  const env = req.env ?? {}
  const clientId = env.WIX_CONTENT_CLIENT_ID ?? process.env.WIX_CONTENT_CLIENT_ID
  if (!clientId) {
    console.error('WIX_CONTENT_CLIENT_ID environment variable not set')
    return res.status(500).json({ error: 'Wix contact form not configured' })
  }

  const submissions = {}
  for (const [field, target] of Object.entries(WIX_CONTACT_FORM.fields)) {
    submissions[target] = values[field]
  }

  try {
    const wixClient = createClient({ auth: OAuthStrategy({ clientId }) })
    const tokens = await wixClient.auth.generateVisitorTokens()

    const response = await fetch(SUBMISSIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: tokens.accessToken.value
      },
      body: JSON.stringify({
        submission: {
          formId: WIX_CONTACT_FORM.formId,
          submissions
        }
      })
    })

    const data = await response.json().catch(() => null)

    if (!response.ok) {
      const fieldErrors = mapValidationErrors(data)
      if (fieldErrors) {
        return res.status(422).json({ error: 'Please check the highlighted fields.', fieldErrors })
      }
      console.error('Wix contact form submission failed', response.status)
      return res.status(502).json({ error: UNAVAILABLE_MESSAGE })
    }

    const submission = data?.submission
    const status = submission?.status
    // Wix creates visitor-token submissions with status PENDING even though
    // they are stored and visible (verified 28 Dec); only reject when there
    // is no submission or Wix explicitly rejects it.
    if (!submission || (status !== 'CONFIRMED' && status !== 'PENDING')) {
      console.error('Wix contact form submission not accepted', status)
      return res.status(502).json({ error: UNAVAILABLE_MESSAGE })
    }

    return res.status(200).json({
      ok: true,
      submittedAt: new Date().toISOString(),
      submissionId: submission.id
    })
  } catch (error) {
    console.error('Wix contact form submission error:', error?.message || error)
    return res.status(502).json({ error: UNAVAILABLE_MESSAGE })
  }
}
