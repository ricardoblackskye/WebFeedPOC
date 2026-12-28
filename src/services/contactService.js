import { isValidEmail } from '../utils/helpers'

const MIN_MESSAGE_LENGTH = 10
const FALLBACK_SUBMIT_ERROR = 'Unable to send your message right now. Please try again.'

export function validateContactForm (values) {
  const errors = {}
  const read = (key) => (typeof values?.[key] === 'string' ? values[key].trim() : '')
  const firstName = read('firstName')
  const lastName = read('lastName')
  const phone = read('phone')
  const email = read('email')
  const subject = read('subject')
  const message = read('message')

  if (!firstName) {
    errors.firstName = 'Please enter your first name.'
  }

  if (!lastName) {
    errors.lastName = 'Please enter your last name.'
  }

  if (!phone) {
    errors.phone = 'Please enter your phone number.'
  }

  if (!email || !isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.'
  }

  if (!subject) {
    errors.subject = 'Please enter a subject.'
  }

  if (message.length < MIN_MESSAGE_LENGTH) {
    errors.message = `Please enter a message of at least ${MIN_MESSAGE_LENGTH} characters.`
  }

  return errors
}

/**
 * Contact Us submission boundary.
 * Posts the six fields to /api/wix-contact, which creates the Wix Forms
 * submission on the content site. The response error message is shown on the
 * page, so the handler's wording is user-facing.
 */
export async function submitContactForm (payload) {
  const errors = validateContactForm(payload)
  if (Object.keys(errors).length > 0) {
    throw new Error('Invalid contact form submission')
  }

  let response
  try {
    response = await fetch('/api/wix-contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    })
  } catch {
    throw new Error(FALLBACK_SUBMIT_ERROR)
  }
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || FALLBACK_SUBMIT_ERROR)
  }

  return {
    ok: true,
    submittedAt: data?.submittedAt || new Date().toISOString()
  }
}
