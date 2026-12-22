import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import { useWixContent } from '../hooks/useWixContent'
import { fetchFooterPages } from '../services/wixContentService'
import { resolveWixImageUrl } from '../utils/helpers'
import { SITE_NAME } from '../utils/structuredData'
import './FooterContentPage.css'

const fetchFooterPagesStable = fetchFooterPages

export function findPublishedFooterPage(items, pageTitle) {
  if (!Array.isArray(items) || !pageTitle) return null
  const target = pageTitle.trim().toLowerCase()
  return (
    items.find((item) => {
      if (!item || typeof item.title !== 'string') return false
      const status = typeof item._publishStatus === 'string' ? item._publishStatus.toUpperCase() : null
      if (status && status !== 'PUBLISHED') return false
      return item.title.trim().toLowerCase() === target
    }) ?? null
  )
}

function extractRichContent(rawContent) {
  if (typeof rawContent === 'string') return rawContent
  if (rawContent && typeof rawContent === 'object') {
    return rawContent.html || rawContent.plainText || null
  }
  return null
}

function FooterContentPage({ pageTitle, canonicalPath, fallbackDescription = '' }) {
  const { data: items, loading, error, refreshing } = useWixContent(fetchFooterPagesStable)
  const item = findPublishedFooterPage(items, pageTitle)

  const displayTitle = item?.title?.trim() || pageTitle
  const description = typeof item?.description === 'string' ? item.description.trim() : ''
  const metaDescription = description || fallbackDescription || `${displayTitle} for ${SITE_NAME}.`
  const showDescription = Boolean(description) && description.toLowerCase() !== displayTitle.toLowerCase()
  const bodyHtml = extractRichContent(item?.content)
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
