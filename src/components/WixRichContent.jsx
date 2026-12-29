import { Fragment } from 'react'
import PropTypes from 'prop-types'
import { resolveWixImageUrl } from '../utils/helpers'

const WIX_MEDIA_BASE = ['https:', '', 'static.wixstatic.com', 'media'].join('/')

function isSafeHttpUrl(url) {
  if (typeof url !== 'string') return false
  const trimmed = url.trim()
  return trimmed.startsWith('https://') || trimmed.startsWith('http://')
}

function resolveRicosImageSrc(imageData) {
  const src = imageData?.image?.src
  if (!src) return null

  if (typeof src === 'string') {
    return resolveWixImageUrl(src)
  }

  if (typeof src.url === 'string') {
    const resolved = resolveWixImageUrl(src.url)
    if (resolved) return resolved
  }

  if (typeof src.id === 'string' && src.id.trim()) {
    const cleaned = src.id.trim()
    if (cleaned.startsWith('wix:image://') || cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
      return resolveWixImageUrl(cleaned)
    }
    return `${WIX_MEDIA_BASE}/${cleaned}`
  }

  return null
}

function renderTextNode(node, key) {
  const text = node?.textData?.text
  if (typeof text !== 'string' || text.length === 0) return null

  const decorations = Array.isArray(node.textData.decorations) ? node.textData.decorations : []
  let element = text

  decorations.forEach((decoration, index) => {
    const decKey = `${key}-dec-${index}`
    switch (decoration?.type) {
      case 'BOLD':
        element = <strong key={decKey}>{element}</strong>
        break
      case 'ITALIC':
        element = <em key={decKey}>{element}</em>
        break
      case 'UNDERLINE':
        element = <u key={decKey}>{element}</u>
        break
      case 'LINK': {
        const url = decoration?.linkData?.link?.url
        if (isSafeHttpUrl(url)) {
          element = (
            <a key={decKey} href={url.trim()} target="_blank" rel="noopener noreferrer">
              {element}
            </a>
          )
        }
        break
      }
      default:
        break
    }
  })

  return <Fragment key={key}>{element}</Fragment>
}

function renderNode(node, index) {
  if (!node || typeof node !== 'object') return null
  const key = node.id ? `${node.type}-${node.id}-${index}` : `${node.type || 'node'}-${index}`
  const children = Array.isArray(node.nodes)
    ? node.nodes.map((child, childIndex) => renderNode(child, childIndex)).filter(Boolean)
    : []

  switch (node.type) {
    case 'TEXT':
      return renderTextNode(node, key)

    case 'PARAGRAPH':
      if (children.length === 0) return null
      return <p key={key}>{children}</p>

    case 'HEADING': {
      if (children.length === 0) return null
      const rawLevel = Number(node.headingData?.level) || 3
      const clampedLevel = Math.min(Math.max(rawLevel, 3), 6)
      const HeadingTag = `h${clampedLevel}`
      return <HeadingTag key={key}>{children}</HeadingTag>
    }

    case 'IMAGE': {
      const src = resolveRicosImageSrc(node.imageData)
      if (!src) return null
      const altText = typeof node.imageData?.altText === 'string' ? node.imageData.altText : ''
      const alignment = String(node.imageData?.containerData?.alignment || 'CENTER').toLowerCase()
      const customWidth = Number(node.imageData?.containerData?.width?.custom)
      const figureStyle = Number.isFinite(customWidth) && customWidth > 0
        ? { maxWidth: `${customWidth}px` }
        : undefined

      return (
        <figure key={key} className={`wix-rich-figure wix-rich-align-${alignment}`} style={figureStyle}>
          <img src={src} alt={altText} loading="lazy" />
          {node.imageData?.caption && <figcaption>{node.imageData.caption}</figcaption>}
        </figure>
      )
    }

    case 'BULLETED_LIST':
      return children.length > 0 ? <ul key={key}>{children}</ul> : null

    case 'ORDERED_LIST':
      return children.length > 0 ? <ol key={key}>{children}</ol> : null

    case 'LIST_ITEM':
      return children.length > 0 ? <li key={key}>{children}</li> : null

    case 'BLOCKQUOTE':
      return children.length > 0 ? <blockquote key={key}>{children}</blockquote> : null

    case 'DIVIDER':
      return <hr key={key} />

    default:
      return children.length > 0 ? <div key={key}>{children}</div> : null
  }
}

/**
 * Safely renders Wix Ricos richContent JSON as React elements (no dangerouslySetInnerHTML).
 * Falls back to plainFallback paragraphs when richContent is absent or empty.
 */
function WixRichContent({ content, plainFallback = '', className = '' }) {
  const nodes = Array.isArray(content?.nodes) ? content.nodes : []
  const renderedNodes = nodes.map((node, index) => renderNode(node, index)).filter(Boolean)

  if (renderedNodes.length > 0) {
    return <div className={`wix-rich-content ${className}`.trim()}>{renderedNodes}</div>
  }

  const fallbackParagraphs = typeof plainFallback === 'string'
    ? plainFallback
      .split(/\n{2,}/)
      .map((para) => para.trim())
      .filter(Boolean)
    : []

  if (fallbackParagraphs.length === 0) return null

  return (
    <div className={`wix-rich-content ${className}`.trim()}>
      {fallbackParagraphs.map((para, index) => (
        <p key={`fallback-${index}`}>{para}</p>
      ))}
    </div>
  )
}

WixRichContent.propTypes = {
  content: PropTypes.shape({
    nodes: PropTypes.arrayOf(PropTypes.object),
  }),
  plainFallback: PropTypes.string,
  className: PropTypes.string,
}

export default WixRichContent
