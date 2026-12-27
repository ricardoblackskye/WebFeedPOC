import { useLocation } from 'react-router-dom'
import PropTypes from 'prop-types'

/**
 * In-page jump link that works from any route (#420).
 *
 * On the home route it scrolls to the target section in place (no reload, and
 * the browser URL keeps its current hash); from any other route the plain
 * href="/#<id>" lets the router load the home page directly at that section.
 */
function SectionLink({ id, className, children }) {
  const location = useLocation()

  const handleClick = (event) => {
    if (location.pathname !== '/') return
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()
    target.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  return (
    <a href={`/#${id}`} className={className} onClick={handleClick}>
      {children}
    </a>
  )
}

SectionLink.propTypes = {
  id: PropTypes.string.isRequired,
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
}

export default SectionLink
