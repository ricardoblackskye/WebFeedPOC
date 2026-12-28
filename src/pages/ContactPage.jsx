import { useState, useRef } from 'react'
import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import { useWixContent } from '../hooks/useWixContent'
import { fetchFooterPages, fetchAboutUs } from '../services/wixContentService'
import { validateContactForm, submitContactForm } from '../services/contactService'
import { resolveWixImageUrl, isValidEmail } from '../utils/helpers'
import { SITE_NAME } from '../utils/structuredData'
import { findPublishedFooterPage, extractRichContent } from './FooterContentPage'
import './ContactPage.css'

const FIELD_ORDER = ['firstName', 'lastName', 'phone', 'email', 'subject', 'message']

const INITIAL_FORM = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  subject: '',
  message: '',
}

function ContactPage({ onSubmit = submitContactForm }) {
  const { data: footerItems } = useWixContent(fetchFooterPages)
  const { data: aboutItems } = useWixContent(fetchAboutUs)

  const cmsItem = findPublishedFooterPage(footerItems, 'Contact Us')
  const validEmailEntry = Array.isArray(aboutItems)
    ? aboutItems.find(
        (entry) => typeof entry?.contactEmail === 'string' && isValidEmail(entry.contactEmail.trim())
      )
    : null
  const contactEmail = validEmailEntry ? validEmailEntry.contactEmail.trim() : null
  const cmsImageUrl = resolveWixImageUrl(cmsItem?.image)
  const { html: cmsHtml, plainText: cmsPlainText } = extractRichContent(cmsItem?.content)

  const [values, setValues] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [submittedFirstName, setSubmittedFirstName] = useState(null)

  const fieldRefs = {
    firstName: useRef(null),
    lastName: useRef(null),
    phone: useRef(null),
    email: useRef(null),
    subject: useRef(null),
    message: useRef(null),
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev }
        delete next[name]
        return next
      })
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setSubmitError(null)

    const validationErrors = validateContactForm(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      const firstInvalid = FIELD_ORDER.find((key) => validationErrors[key])
      if (firstInvalid && fieldRefs[firstInvalid]?.current) {
        fieldRefs[firstInvalid].current.focus()
      }
      return
    }

    const payload = {
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      subject: values.subject.trim(),
      message: values.message.trim(),
    }

    setSubmitting(true)
    try {
      await onSubmit(payload)
      setSubmittedFirstName(payload.firstName)
      setValues(INITIAL_FORM)
      setErrors({})
    } catch (err) {
      setSubmitError(err?.message || 'Unable to send your message right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = () => {
    setSubmittedFirstName(null)
    setSubmitError(null)
    setErrors({})
    setValues(INITIAL_FORM)
  }

  return (
    <div className="contact-page">
      <Helmet>
        <title>Contact Us | {SITE_NAME}</title>
        <meta name="description" content={`Get in touch with ${SITE_NAME} about our antique pieces, orders, or enquiries.`} />
        <link rel="canonical" href="/contact" />
      </Helmet>

      <h2 className="contact-heading">Contact Us</h2>

      {cmsImageUrl && (
        <img
          src={cmsImageUrl}
          alt={(typeof cmsItem?.imageAltText === 'string' && cmsItem.imageAltText.trim()) || 'Contact Us'}
          className="contact-hero-image"
        />
      )}

      {cmsHtml && (
        <div
          className="contact-intro"
          dangerouslySetInnerHTML={{ __html: cmsHtml }}
        />
      )}

      {!cmsHtml && cmsPlainText && (
        <div className="contact-intro">
          <p>{cmsPlainText}</p>
        </div>
      )}

      {submittedFirstName ? (
        <div className="contact-confirmation" role="status">
          <h3>Message Received</h3>
          <p>Thank you, {submittedFirstName}. We have recorded your enquiry and will respond as soon as possible.</p>
          <button type="button" onClick={handleReset}>
            Send another message
          </button>
        </div>
      ) : (
        <form className="contact-form" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <div className="contact-submit-error" role="alert">
              {submitError}
            </div>
          )}

          <div className="contact-field">
            <label htmlFor="contact-first-name">First name</label>
            <input
              ref={fieldRefs.firstName}
              id="contact-first-name"
              name="firstName"
              type="text"
              autoComplete="given-name"
              required
              value={values.firstName}
              onChange={handleChange}
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? 'contact-first-name-error' : undefined}
            />
            {errors.firstName && (
              <span id="contact-first-name-error" className="contact-field-error">
                {errors.firstName}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-last-name">Last name</label>
            <input
              ref={fieldRefs.lastName}
              id="contact-last-name"
              name="lastName"
              type="text"
              autoComplete="family-name"
              required
              value={values.lastName}
              onChange={handleChange}
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? 'contact-last-name-error' : undefined}
            />
            {errors.lastName && (
              <span id="contact-last-name-error" className="contact-field-error">
                {errors.lastName}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-phone">Phone</label>
            <input
              ref={fieldRefs.phone}
              id="contact-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={values.phone}
              onChange={handleChange}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
            />
            {errors.phone && (
              <span id="contact-phone-error" className="contact-field-error">
                {errors.phone}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-email">Email</label>
            <input
              ref={fieldRefs.email}
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={handleChange}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'contact-email-error' : undefined}
            />
            {errors.email && (
              <span id="contact-email-error" className="contact-field-error">
                {errors.email}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-subject">Subject</label>
            <input
              ref={fieldRefs.subject}
              id="contact-subject"
              name="subject"
              type="text"
              required
              value={values.subject}
              onChange={handleChange}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
            />
            {errors.subject && (
              <span id="contact-subject-error" className="contact-field-error">
                {errors.subject}
              </span>
            )}
          </div>

          <div className="contact-field">
            <label htmlFor="contact-message">Message</label>
            <textarea
              ref={fieldRefs.message}
              id="contact-message"
              name="message"
              rows={5}
              required
              value={values.message}
              onChange={handleChange}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? 'contact-message-error' : undefined}
            />
            {errors.message && (
              <span id="contact-message-error" className="contact-field-error">
                {errors.message}
              </span>
            )}
          </div>

          <button type="submit" className="contact-submit-btn" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send Message'}
          </button>
        </form>
      )}

      {contactEmail && (
        <p className="contact-fallback">
          Prefer email? Write directly to{' '}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      )}
    </div>
  )
}

ContactPage.propTypes = {
  onSubmit: PropTypes.func,
}

export default ContactPage
