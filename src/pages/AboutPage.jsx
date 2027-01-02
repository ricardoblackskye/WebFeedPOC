import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import { useWixContent } from '../hooks/useWixContent'
import { fetchAboutUs, fetchAboutLEcrinMaison } from '../services/wixContentService'
import { extractRichContent } from './FooterContentPage'
import { resolveWixImageUrl } from '../utils/helpers'
import { SITE_NAME } from '../utils/structuredData'
import { toAbsoluteUrl } from '../utils/wixSeo'
import './AboutPage.css'

// Stable references so useWixContent keeps consistent query keys across renders
const fetchAboutUsStable = fetchAboutUs
const fetchAboutLEcrinMaisonStable = fetchAboutLEcrinMaison

function findFirstPublishedItem(items) {
  if (!Array.isArray(items) || items.length === 0) return null
  return items.find((item) => {
    if (!item || typeof item !== 'object') return false
    const status = typeof item._publishStatus === 'string'
      ? item._publishStatus.trim().toUpperCase()
      : ''
    return !status || status === 'PUBLISHED'
  }) ?? null
}

function AboutPage() {
  const {
    data: companyItems,
    loading: companyLoading,
    error: companyError,
    refreshing: companyRefreshing,
  } = useWixContent(fetchAboutLEcrinMaisonStable)
  const {
    data: items,
    loading: aboutLoading,
    error: aboutError,
    refreshing: aboutRefreshing,
  } = useWixContent(fetchAboutUsStable)

  const companyItem = findFirstPublishedItem(companyItems)
  const loading = companyLoading && aboutLoading
  const refreshing = companyRefreshing || aboutRefreshing
  const pageError = !companyItem && items.length === 0 ? (aboutError || companyError) : null
  const isEmpty = !loading && !pageError && !companyItem && items.length === 0

  return (
    <div className="about-page">
      <Helmet>
        <title>About Us | {SITE_NAME}</title>
        <meta name="description" content={`Learn more about ${SITE_NAME} — our story, our passion for curated antiques, tableware, and objects of sanctuary, and the team behind the collection.`} />
        <link rel="canonical" href={toAbsoluteUrl('/about')} />
      </Helmet>

      <h2 className="about-heading">
        About Us
        {refreshing && <span className="about-refreshing" aria-live="polite">Updating…</span>}
      </h2>

      {loading && (
        <div className="about-loading" aria-label="Loading content">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-text" />
          <div className="skeleton skeleton-text" />
          <div className="skeleton skeleton-text short" />
          <div className="skeleton skeleton-text" />
          <div className="skeleton skeleton-text short" />
        </div>
      )}

      {!loading && pageError && (
        <div className="about-error" role="alert">
          <h2>Unable to load content</h2>
          <p>We couldn&apos;t load this page right now. Please try again later.</p>
          {import.meta.env.DEV && (
            <details className="about-debug" style={{ marginTop: '1rem' }}>
              <summary>Debug: error details</summary>
              <pre>{pageError}</pre>
            </details>
          )}
        </div>
      )}

      {isEmpty && (
        <p className="about-empty">No content available yet.</p>
      )}

      {!companyLoading && companyItem && (
        <AboutCompany item={companyItem} />
      )}

      {!aboutLoading && items.length > 0 && (
        <div className="about-items">
          {items.map((item, index) => (
            <AboutItem key={item?._id ?? index} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}

function AboutCompany({ item }) {
  const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : null
  const description = typeof item.description === 'string' && item.description.trim()
    ? item.description.trim()
    : null
  const imageUrl = resolveWixImageUrl(item.image)
  const imageAlt = (typeof item.imageAltText === 'string' && item.imageAltText.trim()) ||
    title ||
    `About ${SITE_NAME}`
  const { html: detailsHtml, plainText: detailsPlainText } = extractRichContent(item.aboutDetails)

  if (!title && !description && !imageUrl && !detailsHtml && !detailsPlainText) {
    return null
  }

  return (
    <section
      className="about-company"
      aria-labelledby={title ? 'about-company-title' : undefined}
      aria-label={title ? undefined : `About ${SITE_NAME}`}
    >
      {imageUrl && (
        <img
          src={imageUrl}
          alt={imageAlt}
          className="about-company-image"
        />
      )}

      {title && (
        <h3 id="about-company-title" className="about-company-title">
          {title}
        </h3>
      )}

      {description && (
        <p className="about-company-description">{description}</p>
      )}

      {detailsHtml && (
        <div
          className="about-company-body"
          dangerouslySetInnerHTML={{ __html: detailsHtml }}
        />
      )}

      {!detailsHtml && detailsPlainText && (
        <div className="about-company-body">
          <p>{detailsPlainText}</p>
        </div>
      )}
    </section>
  )
}

AboutCompany.propTypes = {
  item: PropTypes.shape({
    _id: PropTypes.string,
    _publishStatus: PropTypes.string,
    title: PropTypes.string,
    description: PropTypes.string,
    image: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
    imageAltText: PropTypes.string,
    aboutDetails: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        html: PropTypes.string,
        plainText: PropTypes.string,
      }),
    ]),
  }).isRequired,
}

function AboutItem({ item }) {
  const ownerName = typeof item.ownerName === 'string' ? item.ownerName : null

  // ownerBio may be a plain string, HTML string, or a Wix rich-text object
  let ownerBio = null
  if (typeof item.ownerBio === 'string') {
    ownerBio = item.ownerBio
  } else if (item.ownerBio && typeof item.ownerBio === 'object') {
    ownerBio = item.ownerBio.html || item.ownerBio.plainText || null
  }

  const imageUrl = resolveWixImageUrl(item.ownerPhoto)

  const contactEmail = typeof item.contactEmail === 'string' ? item.contactEmail : null

  let foundingYear = null
  if (item.foundingDate) {
    const d = item.foundingDate instanceof Date ? item.foundingDate : new Date(item.foundingDate)
    if (!Number.isNaN(d.getFullYear())) foundingYear = d.getFullYear()
  }

  return (
    <article className="about-item">
      {imageUrl && (
        <img
          src={imageUrl}
          alt={ownerName || 'Owner photo'}
          className="about-owner-photo"
        />
      )}

      {ownerName && <h3 className="about-owner-name">{ownerName}</h3>}

      {(foundingYear || contactEmail) && (
        <dl className="about-meta">
          {foundingYear && (<><dt>Est.</dt><dd>{foundingYear}</dd></>)}
          {contactEmail && (<><dt>Contact</dt><dd><a href={`mailto:${contactEmail}`}>{contactEmail}</a></dd></>)}
        </dl>
      )}

      {ownerBio && (
        <details className="about-bio">
          <summary>Read bio</summary>
          <div
            className="about-item-body"
            dangerouslySetInnerHTML={{ __html: ownerBio }}
          />
        </details>
      )}

      {!ownerName && !ownerBio && !imageUrl && (
        <p className="about-empty">
          Content fields: <strong>{Object.keys(item).join(', ')}</strong>
        </p>
      )}
    </article>
  )
}

AboutItem.propTypes = {
  item: PropTypes.shape({
    _id: PropTypes.string,
    ownerName: PropTypes.string,
    ownerBio: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        html: PropTypes.string,
        plainText: PropTypes.string,
      }),
    ]),
    ownerPhoto: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
    contactEmail: PropTypes.string,
    foundingDate: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
  }).isRequired,
}

export default AboutPage
