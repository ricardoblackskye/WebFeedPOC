import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { useWixContent } from '../hooks/useWixContent'
import { fetchJournalPosts, fetchJournalCategories } from '../services/wixContentService'
import {
  normalizeJournalPosts,
  findJournalPostBySlug,
  formatJournalDate,
  richContentContainsImage,
} from '../utils/journalPosts'
import WixRichContent from '../components/WixRichContent'
import JournalCategoryTags from '../components/JournalCategoryTags'
import { SITE_NAME } from '../utils/structuredData'
import { toAbsoluteUrl } from '../utils/wixSeo'
import './JournalPage.css'

const fetchJournalPostsStable = fetchJournalPosts
const fetchJournalCategoriesStable = fetchJournalCategories

function JournalDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { data: rawPosts, loading, error } = useWixContent(fetchJournalPostsStable)
  const { data: rawCategories } = useWixContent(fetchJournalCategoriesStable)

  const posts = useMemo(
    () => normalizeJournalPosts(rawPosts, rawCategories),
    [rawPosts, rawCategories]
  )
  const post = useMemo(() => findJournalPostBySlug(posts, slug), [posts, slug])
  const dateLabel = post ? formatJournalDate(post.publishedDate) : ''

  const handleSelectCategory = (category) => {
    navigate(`/journal?category=${encodeURIComponent(category.slug)}`)
  }

  return (
    <div className="journal-page">
      <Helmet>
        <title>{post ? `${post.title} | The Journal | ${SITE_NAME}` : `The Journal | ${SITE_NAME}`}</title>
        <meta
          name="description"
          content={post?.excerpt || `Read journal stories from ${SITE_NAME}.`}
        />
        {post && <link rel="canonical" href={toAbsoluteUrl(`/journal/${encodeURIComponent(post.slug)}`)} />}
      </Helmet>

      <nav className="journal-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">›</span>
        <Link to="/journal">The Journal</Link>
        {post && (
          <>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{post.title}</span>
          </>
        )}
      </nav>

      {loading && (
        <div className="journal-loading" aria-label="Loading journal entry">
          <div className="skeleton journal-skeleton-title" />
          <div className="skeleton journal-skeleton-text" />
          <div className="skeleton journal-skeleton-text" />
          <div className="skeleton journal-skeleton-text short" />
        </div>
      )}

      {!loading && error && (
        <div className="journal-error" role="alert">
          <h3>Unable to load journal entry</h3>
          <p>We couldn&apos;t load this journal entry right now. Please try again later.</p>
          <p className="journal-back-wrap">
            <Link to="/journal" className="journal-back-link">← Back to The Journal</Link>
          </p>
        </div>
      )}

      {!loading && !error && !post && (
        <div className="journal-not-found">
          <h2 className="journal-detail-title">Journal entry not found</h2>
          <p>The journal entry you are looking for could not be found.</p>
          <p className="journal-back-wrap">
            <Link to="/journal" className="journal-back-link">← Back to The Journal</Link>
          </p>
        </div>
      )}

      {!loading && !error && post && (
        <article className="journal-featured" aria-labelledby="journal-detail-title">
          {post.coverImage &&
            post.coverImageDisplayed &&
            !richContentContainsImage(post.richContent, post.coverImage) && (
            <img
              src={post.coverImage}
              alt={post.title || 'Journal cover'}
              className="journal-cover-image"
            />
          )}

          <header className="journal-post-header">
            <h2 id="journal-detail-title" className="journal-detail-title">
              {post.title}
            </h2>
            {(dateLabel || post.timeToRead) && (
              <p className="journal-post-meta">
                {dateLabel && <time dateTime={post.publishedDate}>{dateLabel}</time>}
                {dateLabel && post.timeToRead && <span aria-hidden="true"> · </span>}
                {post.timeToRead && <span>{post.timeToRead} min read</span>}
              </p>
            )}
          </header>

          <WixRichContent
            content={post.richContent}
            plainFallback={post.plainContent || post.excerpt}
            className="journal-body"
          />

          <JournalCategoryTags
            categories={post.categories}
            onSelectCategory={handleSelectCategory}
          />

          <footer className="journal-detail-footer">
            <Link to="/journal" className="journal-back-link">← Back to The Journal</Link>
          </footer>
        </article>
      )}
    </div>
  )
}

export default JournalDetailPage
