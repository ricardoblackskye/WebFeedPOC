import { useMemo, useState, useEffect } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import PropTypes from 'prop-types'
import Cart from './components/Cart'
import { useWixProducts } from './hooks/useWixProducts'
import { useWixCart } from './hooks/useWixCart'
import { generateOrganizationSchema, generateWebSiteSchema, SITE_NAME } from './utils/structuredData'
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

  const orgSchema = generateOrganizationSchema()
  const webSiteSchema = generateWebSiteSchema()

  // Total item count (sum of line-item quantities) for the header cart badge.
  const totalCartItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0)

  return (
    <div className="app">
      {refreshing && (
        <output className="refresh-bar" aria-label="Refreshing products" />
      )}
      <Helmet>
        <title>{SITE_NAME} — Curated Antiques, Homeware &amp; Objects of Curiosity</title>
        <meta name="description" content="Discover curated 18th & 19th century antiques, homeware, and objects of curiosity from L'Écrin Maison." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="/" />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={`${SITE_NAME} — Curated Antiques, Homeware & Objects of Curiosity`} />
        <meta property="og:description" content="Discover curated antiques, homeware, and objects of curiosity from L'Écrin Maison." />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={SITE_NAME} />
        <meta name="twitter:description" content="Curated antiques, homeware, and objects of curiosity." />
        <script type="application/ld+json">{JSON.stringify(orgSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(webSiteSchema)}</script>
      </Helmet>

      <header className="app-header">
        <div className="app-header-banner">
          <Link to="/" className="app-header-link">
            <img
              src="/images/logo-seal-dark.svg"
              alt=""
              width="72"
              height="72"
              className="brand-seal"
              aria-hidden="true"
            />
            <span className="brand-title-group">
              <span className="brand-title-row">
                <img
                  src="/images/leaf-flourish.svg"
                  alt=""
                  width="24"
                  height="32"
                  className="brand-flourish brand-flourish-left"
                  aria-hidden="true"
                />
                <h1>L&apos;Écrin Maison</h1>
                <img
                  src="/images/leaf-flourish.svg"
                  alt=""
                  width="24"
                  height="32"
                  className="brand-flourish brand-flourish-right"
                  aria-hidden="true"
                />
              </span>
              <p>Curated Antiques · Homeware · Objects of Curiosity</p>
            </span>
          </Link>
          <div className="header-actions">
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
            <button
              type="button"
              className="cart-btn"
              aria-expanded={cartDrawerOpen}
              aria-controls="cart-drawer"
              aria-label={`Cart, ${totalCartItems} item${totalCartItems === 1 ? '' : 's'}`}
              onClick={() => setCartDrawerOpen((open) => !open)}
            >
              <span aria-hidden="true">&#128722;</span>
              <span className="cart-badge" aria-hidden="true">{totalCartItems}</span>
            </button>
          </div>
          <nav id="primary-nav" className="app-nav" data-open={navOpen} aria-label="Site navigation">
            <Link to="/">Shop</Link>
            <Link to="/about">About</Link>
            <Link to="/architecture">Architecture</Link>
          </nav>
        </div>
      </header>

      <main className="app-main">
        <section className="products-section">
          <Outlet context={{ products, loading, error, categories, productCounts, addToCart }} />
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
  )
}

App.propTypes = {
  initialProducts: PropTypes.array,
}

export default App
