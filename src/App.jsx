import { useMemo, useState, useEffect } from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import Cart from './components/Cart'
import HomeLanding from './components/HomeLanding'
import SectionLink from './components/SectionLink'
import { useWixProducts } from './hooks/useWixProducts'
import { useWixCart } from './hooks/useWixCart'
import { useWixHeaderContent } from './hooks/useWixHeaderContent'
import { useSitePromotion } from './hooks/useSitePromotion'
import { useSavedProducts } from './hooks/useSavedProducts'
import { filterPromotedProducts } from './utils/promotedProducts'
import { isRoomStagingEnabled } from './utils/featureFlags'
import { generateOrganizationSchema, generateWebSiteSchema, SITE_NAME } from './utils/structuredData'
import { toAbsoluteUrl } from './utils/wixSeo'
import './App.css'

const FOOTER_LINKS = [
  { to: '/terms-and-conditions', label: 'Terms and Conditions' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/returns-policy', label: 'Returns Policy' },
  { to: '/contact', label: 'Contact Us' },
]

function App({ initialProducts }) {
  const { products, loading, error, refreshing } = useWixProducts(initialProducts)
  const {
    cart,
    loading: cartLoading,
    error: cartError,
    useWixBackend,
    addToCart,
    removeFromCart,
    updateQuantity,
    totals,
  } = useWixCart()
  const {
    savedProducts,
    isSaved,
    toggleSaved,
    removeSaved,
    clearSaved,
  } = useSavedProducts()

  const location = useLocation()
  const isHome = location.pathname === '/'
  const { headerContent, headerLoading } = useWixHeaderContent({ enabled: isHome })
  const { promotion } = useSitePromotion()

  const [navOpen, setNavOpen] = useState(false)
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false)

  // Close the cart drawer with the Escape key when it is open (a11y requirement).
  useEffect(() => {
    if (!cartDrawerOpen) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setCartDrawerOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [cartDrawerOpen])

  // Push SPA page_view events to Google Tag Manager dataLayer on route change (#441).
  useEffect(() => {
    if (typeof window === 'undefined') return
    const pagePath = `${location.pathname}${location.search}`
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({
      event: 'page_view',
      page_path: pagePath,
      page_location: toAbsoluteUrl(pagePath),
      page_title: typeof document !== 'undefined' ? document.title : '',
    })
  }, [location.pathname, location.search])

  // Extract unique categories from products
  const categories = useMemo(() => {
    const uniqueCategories = [...new Set(products.map(p => p.category).filter(Boolean))]
    return uniqueCategories.sort((a, b) => a.localeCompare(b))
  }, [products])

  // Get product counts per category
  const productCounts = useMemo(() => {
    const counts = { 'All': products.length }
    products.forEach(product => {
      if (product.category) {
        counts[product.category] = (counts[product.category] || 0) + 1
      }
    })
    return counts
  }, [products])

  // Promoted products for the Curated Antiques homepage carousel (#425)
  const promotedProducts = useMemo(() => filterPromotedProducts(products), [products])
  const hasPromotedProducts = promotedProducts.length > 0

  const orgSchema = generateOrganizationSchema()
  const webSiteSchema = generateWebSiteSchema()

  // Total item count (sum of line-item quantities) for the header cart badge.
  const totalCartItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0)

  return (
    <div className="app-shell">
      {refreshing && (
        <output className="refresh-bar" aria-label="Refreshing products" />
      )}
      <Helmet>
        <title>{SITE_NAME} — Curated Antiques, Tableware &amp; Rare Objects of Sanctuary</title>
        <meta name="description" content="Discover curated 18th & 19th century antiques, tableware, and objects of rare sanctuary from L'Écrin Maison." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={toAbsoluteUrl('/')} />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={`${SITE_NAME} — Curated Antiques, Tableware & Rare Objects of Sanctuary`} />
        <meta property="og:description" content="Discover curated antiques, tableware, and rare objects of sanctuary from L'Écrin Maison." />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={SITE_NAME} />
        <meta name="twitter:description" content="Curated antiques, tableware, and rare objects of sanctuary." />
        <script type="application/ld+json">{JSON.stringify(orgSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(webSiteSchema)}</script>
      </Helmet>

      <header className="app-header">
        <div className="app-header-bar">
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={navOpen}
            aria-controls="primary-nav"
            aria-label="Toggle navigation menu"
            onClick={() => setNavOpen((open) => !open)}
          >
            &#9776;
          </button>

          <nav
            id="primary-nav"
            className="app-nav app-nav-left"
            data-open={navOpen}
            aria-label="Shop navigation"
          >
            <SectionLink id="products">Shop collection</SectionLink>
            {hasPromotedProducts && (
              <SectionLink id="curated-antiques">Curated antiques</SectionLink>
            )}
            <SectionLink id="textile-archive">Textiles</SectionLink>
          </nav>

          <Link to="/" className="app-header-brand">
            <h1 className="brand-wordmark-heading">
              <img
                src="/images/brand-wordmark-gold.png"
                alt=""
                width="974"
                height="238"
                className="brand-wordmark"
                aria-hidden="true"
              />
              <span className="sr-only">L&apos;Écrin Maison</span>
            </h1>
          </Link>

          <div className="app-header-right">
            <nav
              className="app-nav app-nav-right"
              data-open={navOpen}
              aria-label="Site navigation"
            >
              <Link to="/about">Our Story</Link>
              <Link to="/journal">The Journal</Link>
              {isRoomStagingEnabled() && (
                <Link to="/stage-products">Stage a Room</Link>
              )}
            </nav>
            <button
              type="button"
              className="cart-btn"
              aria-expanded={cartDrawerOpen}
              aria-controls="cart-drawer"
              aria-label={`Cart, ${totalCartItems} item${totalCartItems === 1 ? '' : 's'}`}
              onClick={() => setCartDrawerOpen((open) => !open)}
            >
              <span aria-hidden="true">Basket (</span>
              <span className="cart-badge">{totalCartItems}</span>
              <span aria-hidden="true">)</span>
            </button>
          </div>
        </div>
      </header>

      {isHome && (
        <HomeLanding
          curatedItems={promotedProducts}
          headerContent={headerContent}
          headerLoading={headerLoading}
        />
      )}

      <div className="app">
        <main className="app-main">
          <section className="products-section" id="products">
            <Outlet
              context={{
                products,
                loading,
                error,
                categories,
                productCounts,
                addToCart,
                savedProducts,
                isSaved,
                toggleSaved,
                removeSaved,
                clearSaved,
                promotion,
              }}
            />
          </section>

          <aside className="cart-section" id="cart-drawer" data-drawer-open={cartDrawerOpen}>
            <Cart
              items={cart}
              onUpdateQuantity={updateQuantity}
              onRemoveItem={removeFromCart}
              totalPrice={totals.total}
              loading={cartLoading}
              error={cartError}
              useWixBackend={useWixBackend}
              totals={totals}
              isDrawerOpen={cartDrawerOpen}
              onCloseDrawer={() => setCartDrawerOpen(false)}
            />
          </aside>

          {/* Backdrop is a SIBLING of .cart-section (not a child) so it lives in
              the root stacking context. With z-index: 999 < the open drawer's
              z-index: 1000, the panel sits above the backdrop and its controls
              stay clickable, while the backdrop still covers the page and closes
              the drawer on click. */}
          {cartDrawerOpen && (
            <div
              className="cart-backdrop"
              aria-hidden="true"
              onClick={() => setCartDrawerOpen(false)}
            />
          )}
        </main>

        <footer className="app-footer">
          <nav className="footer-nav" aria-label="Footer navigation">
            {FOOTER_LINKS.map((link, index) => (
              <span key={link.to} className="footer-nav-item">
                {index > 0 && (
                  <span className="footer-nav-sep" aria-hidden="true">|</span>
                )}
                <Link to={link.to}>{link.label}</Link>
              </span>
            ))}
          </nav>
          <p>&copy; {new Date().getFullYear()} {SITE_NAME}. All rights reserved.</p>
        </footer>
      </div>
    </div>
  )
}

App.propTypes = {
  initialProducts: PropTypes.array,
}

export default App
