import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { HelmetProvider } from 'react-helmet-async'
import ContactPage from './ContactPage'
import * as contentHook from '../hooks/useWixContent'

function renderContact(props = {}) {
  return render(
    <HelmetProvider>
      <ContactPage {...props} />
    </HelmetProvider>
  )
}

describe('ContactPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(contentHook, 'useWixContent').mockReturnValue({
      data: [],
      loading: false,
      refreshing: false,
      error: null,
    })
  })

  it('renders the Contact Us heading and accessible form fields', () => {
    renderContact()

    expect(screen.getByRole('heading', { level: 2, name: 'Contact Us' })).toBeDefined()
    expect(screen.getByLabelText(/name/i)).toBeDefined()
    expect(screen.getByLabelText(/email/i)).toBeDefined()
    expect(screen.getByLabelText(/subject/i)).toBeDefined()
    expect(screen.getByLabelText(/message/i)).toBeDefined()
    expect(screen.getByRole('button', { name: /send message/i })).toBeDefined()
  })

  it('shows inline validation errors on empty submit and focuses first invalid field', () => {
    renderContact()

    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    const nameInput = screen.getByLabelText(/name/i)
    expect(nameInput.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(nameInput)
    expect(screen.getByText(/please enter your name/i)).toBeDefined()
    expect(screen.getByText(/please enter a valid email/i)).toBeDefined()
  })

  it('submits valid form data, displays confirmation status, and allows reset', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ ok: true, submittedAt: '2026-12-22T20:00:00Z' })
    renderContact({ onSubmit })

    fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Jane Doe' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'jane@antiques.co.uk' } })
    fireEvent.change(screen.getByLabelText(/subject/i), { target: { value: 'Delivery query' } })
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: 'Could you confirm UK delivery options for antique furniture?' },
    })

    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'Jane Doe',
        email: 'jane@antiques.co.uk',
        subject: 'Delivery query',
        message: 'Could you confirm UK delivery options for antique furniture?',
      })
      expect(screen.getByRole('status').textContent).toContain('Thank you, Jane Doe')
    })

    fireEvent.click(screen.getByRole('button', { name: /send another message/i }))
    expect(screen.getByLabelText(/name/i).value).toBe('')
  })

  it('displays an alert when submission throws an error', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Service unavailable'))
    renderContact({ onSubmit })

    fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Jane Doe' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'jane@antiques.co.uk' } })
    fireEvent.change(screen.getByLabelText(/subject/i), { target: { value: 'Delivery query' } })
    fireEvent.change(screen.getByLabelText(/message/i), {
      target: { value: 'Could you confirm UK delivery options for antique furniture?' },
    })

    fireEvent.click(screen.getByRole('button', { name: /send message/i }))

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Service unavailable')
    })
  })

  it('renders mailto fallback when AboutUs CMS contains contactEmail', () => {
    vi.spyOn(contentHook, 'useWixContent').mockImplementation((fn) => {
      if (fn.name === 'fetchAboutUs') {
        return {
          data: [{ _id: 'about-1', contactEmail: 'hello@antiques.co.uk' }],
          loading: false,
          refreshing: false,
          error: null,
        }
      }
      return { data: [], loading: false, refreshing: false, error: null }
    })

    renderContact()

    const emailLink = screen.getByRole('link', { name: 'hello@antiques.co.uk' })
    expect(emailLink.getAttribute('href')).toBe('mailto:hello@antiques.co.uk')
  })

  it('skips empty or invalid contactEmail entries in favor of a valid trimmed one', () => {
    vi.spyOn(contentHook, 'useWixContent').mockImplementation((fn) => {
      if (fn.name === 'fetchAboutUs') {
        return {
          data: [
            { _id: 'about-1', contactEmail: '' },
            { _id: 'about-2', contactEmail: '   ' },
            { _id: 'about-3', contactEmail: 'not-an-email' },
            { _id: 'about-4', contactEmail: '  hello@antiques.co.uk  ' },
          ],
          loading: false,
          refreshing: false,
          error: null,
        }
      }
      return { data: [], loading: false, refreshing: false, error: null }
    })

    renderContact()

    const emailLink = screen.getByRole('link', { name: 'hello@antiques.co.uk' })
    expect(emailLink.getAttribute('href')).toBe('mailto:hello@antiques.co.uk')
  })

  it('renders plainText CMS intro safely as literal text without HTML injection', () => {
    vi.spyOn(contentHook, 'useWixContent').mockImplementation((fn) => {
      if (fn.name === 'fetchFooterPages') {
        return {
          data: [
            {
              _id: 'fp-contact',
              _publishStatus: 'PUBLISHED',
              title: 'Contact Us',
              content: { plainText: 'Questions about <antiques> & orders' },
            },
          ],
          loading: false,
          refreshing: false,
          error: null,
        }
      }
      return { data: [], loading: false, refreshing: false, error: null }
    })

    renderContact()

    const intro = document.querySelector('.contact-intro')
    expect(intro).not.toBeNull()
    expect(intro.querySelector('antiques')).toBeNull()
    const paragraph = intro.querySelector('p')
    expect(paragraph).not.toBeNull()
    expect(paragraph.textContent).toBe('Questions about <antiques> & orders')
  })
})
