import { useRef, useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import PropTypes from 'prop-types'
import SectionLink from './SectionLink'
import { DEFAULT_HEADER_JEWEL_BOX } from '../data/headerJewelBox'
import { generateSlug } from '../utils/helpers'
import './HomeLanding.css'

/**
 * The home page's editorial top (#420 / #423 / #425 / #426):
 * the Living Archive hero, the curator's-note band with its two archive tiles
 * (wired to Wix `HeaderJewelBox` via `headerContent` / `headerLoading`),
 * and the Curated Antiques recent-acquisitions arrow carousel (wired to
 * `'Promotions'` products via `curatedItems`, hidden when empty).
 */
function HomeLanding({
  curatedItems = [],
  headerContent = DEFAULT_HEADER_JEWEL_BOX,
  headerLoading = false,
}) {
  const safeCuratedItems = Array.isArray(curatedItems) ? curatedItems : []
  const hasCuratedItems = safeCuratedItems.length > 0
  const content = headerContent || DEFAULT_HEADER_JEWEL_BOX
  const captionLines = typeof content.tile1Caption === 'string' && content.tile1Caption.trim().length > 0
    ? content.tile1Caption.split('\n')
    : null

  const trackRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const { scrollLeft, scrollWidth, clientWidth } = el
    setCanScrollLeft(scrollLeft > 1)
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 1)
  }, [])

  useEffect(() => {
    updateScrollState()
    const el = trackRef.current
    if (!el) return undefined

    window.addEventListener('resize', updateScrollState)
    let observer
    if (typeof globalThis.ResizeObserver === 'function') {
      observer = new globalThis.ResizeObserver(updateScrollState)
      observer.observe(el)
    }

    return () => {
      window.removeEventListener('resize', updateScrollState)
      if (observer) observer.disconnect()
    }
  }, [curatedItems, updateScrollState])

  const scrollTrack = (direction) => {
    const el = trackRef.current
    if (!el) return
    const firstCard = el.querySelector('.curated-card')
    const cardWidth = firstCard ? firstCard.getBoundingClientRect().width : 0
    const computedGap = Number.parseFloat(globalThis.getComputedStyle(el).columnGap || '0') || 0
    const step = cardWidth > 0
      ? cardWidth + computedGap
      : Math.max(el.clientWidth * 0.75, 240)
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <>
      <div className="home-frame" aria-busy={headerLoading ? 'true' : undefined}>
        <div className="home-frame-outline" aria-hidden="true" />
        <section className="home-hero" aria-labelledby="home-hero-title">
          <div className="home-hero-inner">
            <div className="home-hero-copy">
              <h2 id="home-hero-title" className="home-hero-title">
                L&apos;Écrin Maison
              </h2>
              <p className="home-hero-kicker">01 / The Living Archive</p>
              <p className="home-hero-tagline">
                Curated Antiques, French Stoneware
                <br />
                &amp; Rare Objects of Sanctuary
              </p>
              <SectionLink className="home-hero-cta" id="products">
                Explore the new collection
                <span aria-hidden="true"> &#8594;</span>
              </SectionLink>
            </div>
            <figure className="home-hero-figure">
              {headerLoading ? (
                <div className="header-tile-skeleton header-hero-skeleton" aria-hidden="true" />
              ) : (
                <img
                  src={content.heroImage}
                  alt={content.heroImageAlt}
                  width="800"
                  height="600"
                />
              )}
            </figure>
          </div>
        </section>

        <section className="archive-band" aria-label="From the curator's note">
          <div className="archive-band-inner">
            <blockquote className="archive-quote">
              {headerLoading ? (
                <div className="header-quote-skeleton" aria-hidden="true">
                  <span className="header-tile-skeleton header-quote-line" />
                  <span className="header-tile-skeleton header-quote-line short" />
                </div>
              ) : (
                <p>{content.description}</p>
              )}
            </blockquote>
            <div className="archive-tiles">
              <figure className="archive-tile" id="textile-archive">
                <div className="archive-tile-media">
                  {headerLoading ? (
                    <div className="header-tile-skeleton archive-media-skeleton" aria-hidden="true" />
                  ) : (
                    <>
                      <img
                        src={content.tile1Image}
                        alt={content.tile1ImageAlt}
                        width="400"
                        height="400"
                      />
                      {captionLines && (
                        <figcaption className="archive-tile-caption">
                          {captionLines.map((line, index) => (
                            <span key={`${index}-${line}`}>
                              {index > 0 && <br />}
                              {line}
                            </span>
                          ))}
                        </figcaption>
                      )}
                    </>
                  )}
                </div>
                {headerLoading ? (
                  <span className="header-tile-skeleton header-label-skeleton" aria-hidden="true" />
                ) : (
                  <p className="archive-tile-label">{content.tile1Text}</p>
                )}
              </figure>
              <figure className="archive-tile">
                <div className="archive-tile-media">
                  {headerLoading ? (
                    <div className="header-tile-skeleton archive-media-skeleton" aria-hidden="true" />
                  ) : (
                    <img
                      src={content.tile2Image}
                      alt={content.tile2ImageAlt}
                      width="400"
                      height="400"
                    />
                  )}
                </div>
                {headerLoading ? (
                  <span className="header-tile-skeleton header-label-skeleton" aria-hidden="true" />
                ) : (
                  <p className="archive-tile-label">{content.tile2Text}</p>
                )}
              </figure>
            </div>
          </div>
        </section>

      </div>

      {hasCuratedItems && (
        <section
          className="curated-section"
          id="curated-antiques"
          aria-labelledby="curated-heading"
        >
          <h2 id="curated-heading" className="curated-heading">
            Curated Antiques <span aria-hidden="true">&middot;</span> Recent Acquisitions
          </h2>
          <div className="curated-carousel">
            <button
              type="button"
              className="curated-arrow curated-arrow-prev"
              aria-label="Scroll curated antiques left"
              onClick={() => scrollTrack(-1)}
              disabled={!canScrollLeft}
            >
              <span aria-hidden="true">&#8592;</span>
            </button>
            <ul
              className="curated-track"
              ref={trackRef}
              onScroll={updateScrollState}
            >
              {safeCuratedItems.map((item) => {
                const slug = item.slug || generateSlug(item.name) || item.id
                return (
                  <li key={item.id} className="curated-card">
                    <Link
                      to={`/products/${slug}`}
                      className="curated-card-link"
                    >
                      <span className="curated-thumb-wrap">
                        {item.image ? (
                          <img
                            className="curated-thumb"
                            src={item.image}
                            alt=""
                            width="64"
                            height="64"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className="curated-thumb curated-thumb-placeholder"
                            aria-hidden="true"
                          />
                        )}
                        <span className="curated-thumb-overlay" aria-hidden="true">
                          View
                        </span>
                      </span>
                      <span className="curated-name">{item.name}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            <button
              type="button"
              className="curated-arrow curated-arrow-next"
              aria-label="Scroll curated antiques right"
              onClick={() => scrollTrack(1)}
              disabled={!canScrollRight}
            >
              <span aria-hidden="true">&#8594;</span>
            </button>
          </div>
        </section>
      )}
    </>
  )
}

HomeLanding.propTypes = {
  curatedItems: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      slug: PropTypes.string,
      image: PropTypes.string,
    })
  ),
  headerContent: PropTypes.shape({
    description: PropTypes.string.isRequired,
    heroImage: PropTypes.string.isRequired,
    heroImageAlt: PropTypes.string.isRequired,
    tile1Image: PropTypes.string.isRequired,
    tile1ImageAlt: PropTypes.string.isRequired,
    tile1Text: PropTypes.string.isRequired,
    tile1Caption: PropTypes.string,
    tile2Image: PropTypes.string.isRequired,
    tile2ImageAlt: PropTypes.string.isRequired,
    tile2Text: PropTypes.string.isRequired,
    isFromWix: PropTypes.bool,
  }),
  headerLoading: PropTypes.bool,
}

export default HomeLanding
