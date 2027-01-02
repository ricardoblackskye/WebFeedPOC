import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useWixContent } from '../hooks/useWixContent'
import { fetchJournalPosts, fetchJournalCategories } from '../services/wixContentService'
import {
  normalizeJournalPosts,
  formatJournalDate,
  richContentContainsImage,
  filterJournalPostsByCategory,
} from '../utils/journalPosts'
import WixRichContent from '../components/WixRichContent'
import JournalCategoryTags from '../components/JournalCategoryTags'
import Pagination from '../components/Pagination'
import { SITE_NAME } from '../utils/structuredData'
import { toAbsoluteUrl } from '../utils/wixSeo'
import './JournalPage.css'

const fetchJournalPostsStable = fetchJournalPosts
const fetchJournalCategoriesStable = fetchJournalCategories
const PREVIOUS_PER_PAGE = 10

function JournalPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: rawPosts, loading, error, refreshing } = useWixContent(fetchJournalPostsStable)
  const { data: rawCategories } = useWixContent(fetchJournalCategoriesStable)
  const [currentPage, setCurrentPage] = useState(1)

  const posts = useMemo(
    () => normalizeJournalPosts(rawPosts, rawCategories),
    [rawPosts, rawCategories]
  )
  const latestPost = posts[0] || null
  const previousPosts = posts.slice(1)

  const activeCategorySlug = (searchParams.get('category') || '').trim()
  const activeCategoryLabel = useMemo(() => {
    if (!activeCategorySlug) return ''
    const target = activeCategorySlug.toLowerCase()
    for (const post of posts) {
      const match = post.categories?.find((c) => c.slug.toLowerCase() === target)
      if (match) return match.label
    }
    const rawMatch = Array.isArray(rawCategories)
      ? rawCategories.find((c) => String(c?.slug || '').toLowerCase() === target)
      : null
    return rawMatch?.label || activeCategorySlug
  }, [activeCategorySlug, posts, rawCategories])

  const filteredPrevious = useMemo(
    () => filterJournalPostsByCategory(previousPosts, activeCategorySlug),
    [previousPosts, activeCategorySlug]
  )

  const totalPages = Math.max(1, Math.ceil(filteredPrevious.length / PREVIOUS_PER_PAGE))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * PREVIOUS_PER_PAGE
  const visiblePrevious = filteredPrevious.slice(startIndex, startIndex + PREVIOUS_PER_PAGE)

  const latestDate = latestPost ? formatJournalDate(latestPost.publishedDate) : ''

  const handleSelectCategory = (category) => {
    const nextParams = new URLSearchParams(searchParams)
    const isSame = activeCategorySlug.toLowerCase() === category.slug.toLowerCase()

    if (isSame) {
      nextParams.delete('category')
    } else {
      nextParams.set('category', category.slug)
    }

    setSearchParams(nextParams)
    setCurrentPage(1)

    if (!isSame && typeof document !== 'undefined') {
      const archiveEl = document.getElementById('previous-journals-heading')
      if (archiveEl && typeof archiveEl.scrollIntoView === 'function') {
        archiveEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
  }

  const handleClearFilter = () => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('category')
    setSearchParams(nextParams)
    setCurrentPage(1)
  }

  return (
    <div className="journal-page">
      <Helmet>
        <title>The Journal | {SITE_NAME}</title>
        <meta
          name="description"
          content={`Stories, provenance notes, and curatorial essays from ${SITE_NAME}.`}
        />
        <link rel="canonical" href={toAbsoluteUrl('/journal')} />
      </Helmet>

      <h2 className="journal-heading">
        The Journal
        {refreshing && <span className="journal-refreshing" aria-live="polite">Updating…</span>}
      </h2>

      {loading && (
        <div className="journal-loading" aria-label="Loading journal entries">
          <div className="skeleton journal-skeleton-title" />
          <div className="skeleton journal-skeleton-text" />
          <div className="skeleton journal-skeleton-text" />
          <div className="skeleton journal-skeleton-text short" />
        </div>
      )}

      {!loading && error && (
        <div className="journal-error" role="alert">
          <h3>Unable to load The Journal</h3>
          <p>We couldn&apos;t load the journal entries right now. Please try again later.</p>
          {import.meta.env.DEV && (
            <details className="journal-debug">
              <summary>Debug: error details</summary>
              <pre>{error}</pre>
            </details>
          )}
        </div>
      )}

      {!loading && !error && !latestPost && (
        <p className="journal-empty">No journal entries available yet.</p>
      )}

      {!loading && !error && latestPost && (
        <article className="journal-featured" aria-labelledby="journal-featured-title">
          {latestPost.coverImage &&
            latestPost.coverImageDisplayed &&
            !richContentContainsImage(latestPost.richContent, latestPost.coverImage) && (
            <img
              src={latestPost.coverImage}
              alt={latestPost.title || 'Journal cover'}
              className="journal-cover-image"
            />
          )}

          <header className="journal-post-header">
            <h3 id="journal-featured-title" className="journal-featured-title">
              {latestPost.title}
            </h3>
            {(latestDate || latestPost.timeToRead) && (
              <p className="journal-post-meta">
                {latestDate && <time dateTime={latestPost.publishedDate}>{latestDate}</time>}
                {latestDate && latestPost.timeToRead && <span aria-hidden="true"> · </span>}
                {latestPost.timeToRead && <span>{latestPost.timeToRead} min read</span>}
              </p>
            )}
          </header>

          <WixRichContent
            content={latestPost.richContent}
            plainFallback={latestPost.plainContent || latestPost.excerpt}
            className="journal-body"
          />

          <JournalCategoryTags
            categories={latestPost.categories}
            activeSlug={activeCategorySlug}
            onSelectCategory={handleSelectCategory}
          />
        </article>
      )}

      {!loading && !error && previousPosts.length > 0 && (
        <section className="journal-archive" aria-labelledby="previous-journals-heading">
          <div className="journal-archive-header">
            <h3 id="previous-journals-heading" className="journal-archive-heading">
              Previous Journals
            </h3>
            {activeCategorySlug && (
              <div className="journal-active-filter">
                <span>Filtered by: <strong>{activeCategoryLabel}</strong></span>
                <button
                  type="button"
                  className="journal-clear-filter"
                  onClick={handleClearFilter}
                >
                  Clear filter
                </button>
              </div>
            )}
          </div>

          {visiblePrevious.length === 0 ? (
            <div className="journal-filter-empty">
              <p className="journal-filter-empty-text">No previous journals in &ldquo;{activeCategoryLabel}&rdquo;.</p>
              <button
                type="button"
                className="journal-clear-filter"
                onClick={handleClearFilter}
              >
                Show all
              </button>
            </div>
          ) : (
            <div className="journal-table-wrap">
              <table className="journal-table" aria-labelledby="previous-journals-heading">
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Date</th>
                    <th scope="col">Excerpt</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePrevious.map((post) => {
                    const postUrl = `/journal/${encodeURIComponent(post.slug)}`
                    const dateLabel = formatJournalDate(post.publishedDate)
                    return (
                      <tr
                        key={post.id || post.slug}
                        className="journal-table-row"
                        onClick={() => navigate(postUrl)}
                      >
                        <td className="journal-col-title">
                          <Link
                            to={postUrl}
                            className="journal-row-link"
                            onClick={(event) => event.stopPropagation()}
                          >
                            {post.title}
                          </Link>
                        </td>
                        <td className="journal-col-date">
                          {dateLabel ? <time dateTime={post.publishedDate}>{dateLabel}</time> : '—'}
                        </td>
                        <td className="journal-col-excerpt">
                          {post.excerpt || '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </section>
      )}
    </div>
  )
}

export default JournalPage
