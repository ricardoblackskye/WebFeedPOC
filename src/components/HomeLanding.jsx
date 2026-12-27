import { useRef, useState, useEffect, useCallback } from 'react'
import PropTypes from 'prop-types'
import SectionLink from './SectionLink'
import { CURATED_ANTIQUES_MOCK } from '../data/curatedAntiques'
import './HomeLanding.css'

/**
 * The home page's editorial top (#420 / #423):
 * the Living Archive hero, the curator's-note band with its two archive tiles,
 * and the Curated Antiques recent-acquisitions arrow carousel.
 *
 * `curatedItems` is the seam for the store catalogue: it defaults to the
 * mock list so the row can be reviewed before the Wix products feed it.
 */
function HomeLanding({ curatedItems = CURATED_ANTIQUES_MOCK }) {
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
      <div className="home-frame">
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
              <img
                src="/images/mock/hero-living-archive.svg"
                alt="A terracotta urn and two candlesticks on a stone ledge beside a sunlit window"
                width="800"
                height="600"
              />
            </figure>
          </div>
        </section>

        <section className="archive-band" aria-label="From the curator's note">
          <div className="archive-band-inner">
            <blockquote className="archive-quote">
              <p>
                &ldquo;An écrin is a jewel box&mdash;a sanctuary for things that
                endure.&rdquo;
              </p>
            </blockquote>
            <div className="archive-tiles">
              <figure className="archive-tile" id="textile-archive">
                <div className="archive-tile-media">
                  <img
                    src="/images/mock/tile-textile-archive.svg"
                    alt="Folded 18th century French linen and hemp textiles"
                    width="400"
                    height="400"
                  />
                  <figcaption className="archive-tile-caption">
                    18th Century French Linen
                    <br />
                    &amp; Hemp Textiles
                  </figcaption>
                </div>
                <p className="archive-tile-label">02 &middot; The Textile Archive</p>
              </figure>
              <figure className="archive-tile">
                <div className="archive-tile-media">
                  <img
                    src="/images/mock/tile-earthenware.svg"
                    alt="Terracotta amphora on a pale stone ledge"
                    width="400"
                    height="400"
                  />
                </div>
                <p className="archive-tile-label">03 &middot; Earthenware &amp; Clay</p>
              </figure>
            </div>
          </div>
        </section>

      </div>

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
            {curatedItems.map((item) => (
              <li key={item.id} className="curated-card">
                <img
                  className="curated-thumb"
                  src={item.image}
                  alt=""
                  width="64"
                  height="64"
                  aria-hidden="true"
                />
                <span className="curated-name">{item.name}</span>
              </li>
            ))}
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
    </>
  )
}

HomeLanding.propTypes = {
  curatedItems: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      image: PropTypes.string.isRequired,
    })
  ),
}

export default HomeLanding
