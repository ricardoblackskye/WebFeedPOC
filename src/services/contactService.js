import { isValidEmail } from '../utils/helpers'

const MIN_MESSAGE_LENGTH = 10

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
