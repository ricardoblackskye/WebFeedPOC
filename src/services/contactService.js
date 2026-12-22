import { isValidEmail } from '../utils/helpers'

const MIN_MESSAGE_LENGTH = 10

export function validateContactForm (values) {
  const errors = {}
  const name = typeof values?.name === 'string' ? values.name.trim() : ''
  const email = typeof values?.email === 'string' ? values.email.trim() : ''
  const subject = typeof values?.subject === 'string' ? values.subject.trim() : ''
  const message = typeof values?.message === 'string' ? values.message.trim() : ''

  if (!name) {
    errors.name = 'Please enter your name.'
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
 * Isolated Contact Us submission boundary.
 * Currently validates and acknowledges client-side; replace the body with a
 * Wix Backend POST (e.g. /api/wix-contact or Wix Forms) without changing UI code.
 */
export async function submitContactForm (payload) {
  const errors = validateContactForm(payload)
  if (Object.keys(errors).length > 0) {
    throw new Error('Invalid contact form submission')
  }

  return {
    ok: true,
    submittedAt: new Date().toISOString()
  }
}
