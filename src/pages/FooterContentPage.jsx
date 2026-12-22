import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import { useWixContent } from '../hooks/useWixContent'
import { fetchFooterPages } from '../services/wixContentService'
import { resolveWixImageUrl } from '../utils/helpers'
import { SITE_NAME } from '../utils/structuredData'
import './FooterContentPage.css'

const fetchFooterPagesStable = fetchFooterPages

export const FOOTER_CMS_ROUTES = [
  {
    path: 'terms-and-conditions',
    pageTitle: 'Terms and Conditions',
    canonicalPath: '/terms-and-conditions',
    fallbackDescription: 'Terms and conditions for shopping with Antiques Marketplace.',
  },
  {
    path: 'privacy',
    pageTitle: 'Privacy',
    canonicalPath: '/privacy',
    fallbackDescription: 'How Antiques Marketplace collects and protects your privacy.',
  },
  {
    path: 'returns-policy',
    pageTitle: 'Returns Policy',
    canonicalPath: '/returns-policy',
    fallbackDescription: 'Returns and refunds policy for Antiques Marketplace orders.',
  },
]

export function findPublishedFooterPage(items, pageTitle) {
  if (!Array.isArray(items) || typeof pageTitle !== 'string' || !pageTitle.trim()) return null
  const target = pageTitle.trim().toLowerCase()
  return (
    items.find((item) => {
      if (!item || typeof item.title !== 'string') return false
      const status = typeof item._publishStatus === 'string' ? item._publishStatus.trim().toUpperCase() : null
      if (status && status !== 'PUBLISHED') return false
      return item.title.trim().toLowerCase() === target
    }) ?? null
  )
}

export function extractRichContent(rawContent) {
  if (typeof rawContent === 'string') {
    return { html: rawContent.trim() ? rawContent : null, plainText: null }
  }
  if (rawContent && typeof rawContent === 'object') {
    if (typeof rawContent.html === 'string' && rawContent.html.trim()) {
      return { html: rawContent.html, plainText: null }
    }
    if (typeof rawContent.plainText === 'string' && rawContent.plainText.trim()) {
      return { html: null, plainText: rawContent.plainText }
    }
  }
  return { html: null, plainText: null }
}

function FooterContentPage({ pageTitle, canonicalPath, fallbackDescription = '' }) {
  const { data: items, loading, error, refreshing } = useWixContent(fetchFooterPagesStable)
  const item = findPublishedFooterPage(items, pageTitle)

  const displayTitle = item?.title?.trim() || pageTitle
  const description = typeof item?.description === 'string' ? item.description.trim() : ''
  const metaDescription = description || fallbackDescription || `${displayTitle} for ${SITE_NAME}.`
  const showDescription = Boolean(description) && description.toLowerCase() !== displayTitle.toLowerCase()
  const { html: bodyHtml, plainText: bodyPlainText } = extractRichContent(item?.content)
  const imageUrl = resolveWixImageUrl(item?.image)
  const imageAlt = (typeof item?.imageAltText === 'string' && item.imageAltText.trim()) || displayTitle

  return (
    <div className="footer-content-page">
      <Helmet>
        <title>{displayTitle} | {SITE_NAME}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalPath} />
      </Helmet>

      <h2 className="footer-page-heading">
        {displayTitle}
        {refreshing && <span className="footer-page-refreshing" aria-live="polite">Updating…</span>}
      </h2>

      {loading && (
        <div className="footer-page-loading" aria-label="Loading content">
          <div className="footer-skeleton footer-skeleton-title" />
          <div className="footer-skeleton footer-skeleton-text" />
          <div className="footer-skeleton footer-skeleton-text" />
          <div className="footer-skeleton footer-skeleton-text short" />
        </div>
      )}

      {!loading && error && (
        <div className="footer-page-error" role="alert">
          <h3>Unable to load content</h3>
          <p>We couldn&apos;t load this page right now. Please try again later.</p>
          {import.meta.env.DEV && (
            <details className="footer-page-debug">
              <summary>Debug: error details</summary>
              <pre>{error}</pre>
            </details>
          )}
        </div>
      )}

      {!loading && !error && !item && (
        <p className="footer-page-empty">No content available yet.</p>
      )}

      {!loading && !error && item && (
        <article className="footer-page-article">
          {imageUrl && (
            <img
              src={imageUrl}
              alt={imageAlt}
              className="footer-page-image"
            />
          )}

          {showDescription && (
            <p className="footer-page-description">{description}</p>
          )}

          {bodyHtml && (
            <div
              className="footer-page-body"
              dangerouslySetInnerHTML={{ __html: bodyHtml }}
            />
          )}

          {!bodyHtml && bodyPlainText && (
            <div className="footer-page-body">
              <p>{bodyPlainText}</p>
            </div>
          )}
        </article>
      )}
    </div>
  )
}

FooterContentPage.propTypes = {
  pageTitle: PropTypes.string.isRequired,
  canonicalPath: PropTypes.string.isRequired,
  fallbackDescription: PropTypes.string,
}

export default FooterContentPage
