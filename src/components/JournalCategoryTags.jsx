import PropTypes from 'prop-types'

function TagIcon() {
  return (
    <svg
      className="journal-category-icon"
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 2.5h4.7a1 1 0 0 1 .7.3l5.3 5.3a1 1 0 0 1 0 1.4l-3.7 3.7a1 1 0 0 1-1.4 0L2.8 7.9a1 1 0 0 1-.3-.7V2.5Z" />
      <circle cx="5.5" cy="5.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  )
}

/**
 * Renders clickable SVG-tagged category pills at the bottom of a journal post (#432).
 */
function JournalCategoryTags({ categories, activeSlug = '', onSelectCategory }) {
  if (!Array.isArray(categories) || categories.length === 0) return null

  return (
    <div className="journal-categories" aria-label="Journal categories">
      {categories.map((category) => {
        const isActive = Boolean(activeSlug) && category.slug.toLowerCase() === activeSlug.toLowerCase()
        return (
          <button
            key={category.id || category.slug}
            type="button"
            className={`journal-category-tag ${isActive ? 'is-active' : ''}`.trim()}
            aria-pressed={isActive}
            onClick={() => onSelectCategory(category)}
          >
            <TagIcon />
            <span>{category.label}</span>
          </button>
        )
      })}
    </div>
  )
}

JournalCategoryTags.propTypes = {
  categories: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      label: PropTypes.string.isRequired,
      slug: PropTypes.string.isRequired,
    })
  ),
  activeSlug: PropTypes.string,
  onSelectCategory: PropTypes.func.isRequired,
}

export default JournalCategoryTags
