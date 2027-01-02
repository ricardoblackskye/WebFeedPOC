import { useState } from 'react'
import PropTypes from 'prop-types'
import { useParams, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { stripHtml } from '../utils/helpers'
import { generateProductSchema, generateBreadcrumbSchema, SITE_NAME } from '../utils/structuredData'
import { toAbsoluteUrl } from '../utils/wixSeo'
import { isRoomStagingEnabled } from '../utils/featureFlags'
import { useSavedProducts } from '../hooks/useSavedProducts'
import StockIndicator from './StockIndicator'
import ImageModal from './ImageModal'
import './ProductPage.css'

function getDisplayImages(product) {
  if (product.images?.length > 0) return product.images
  if (product.image) return [product.image]
  return []
}

function getAvailabilitySchema(stock) {
  if (!stock?.trackInventory) return 'https://schema.org/InStock'
  if (!stock.inStock || stock.quantity === 0) return 'https://schema.org/OutOfStock'
  if (stock.quantity <= 5) return 'https://schema.org/LimitedAvailability'
  return 'https://schema.org/InStock'
}

function ProductPage({ products, onAddToCart, isSaved, onToggleSave, promotion }) {
  const { slug } = useParams()
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [addedToCart, setAddedToCart] = useState(false)
  const [modalIndex, setModalIndex] = useState(null)
  const fallbackSaved = useSavedProducts()

  const product = products.find(p => p.slug === slug)

  if (!product) {
    return (
      <div className="product-page-not-found">
        <Helmet>
          <title>Product Not Found | {SITE_NAME}</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <h2>Product Not Found</h2>
        <p>The product you're looking for doesn't exist or has been removed.</p>
        <Link to="/" className="back-link">← Back to all products</Link>
      </div>
    )
  }

  const displayImages = getDisplayImages(product)

  const plainDescription = stripHtml(product.description)
  const pageTitle = product.seo?.title || `${product.name} | ${SITE_NAME}`
  const metaDescription = product.seo?.description || plainDescription.substring(0, 155)
  const ogTitle = product.seo?.ogTitle || product.seo?.title || product.name
  const ogDescription = product.seo?.ogDescription || metaDescription
  const ogImage = product.seo?.ogImage || product.image
  const canonicalUrl = toAbsoluteUrl(`/products/${product.slug}`)

  const productSchema = generateProductSchema(product)
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: product.category || 'Products', url: product.category ? `/category/${encodeURIComponent(product.category)}` : '/' },
    { name: product.name },
  ])

  // Check if product is available for purchase
  const isOutOfStock = product.stock?.trackInventory && (!product.stock?.inStock || product.stock?.quantity === 0)

  const availabilitySchema = getAvailabilitySchema(product.stock)

  let cartButtonLabel = 'Add to Cart'
  if (isOutOfStock) cartButtonLabel = 'Out of Stock'
  else if (addedToCart) cartButtonLabel = '✓ Added to Cart'

  const handleAddToCart = () => {
    if (isOutOfStock) return
    onAddToCart(product)
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  let saved
  if (typeof isSaved === 'function') {
    saved = Boolean(isSaved(product.id))
  } else if (typeof isSaved === 'boolean') {
    saved = isSaved
  } else {
    saved = fallbackSaved.isSaved(product.id)
  }

  const handleToggleSave = () => {
    if (typeof onToggleSave === 'function') {
      onToggleSave(product)
    } else {
      fallbackSaved.toggleSaved(product)
    }
  }

  const handleImageClick = (index) => {
    setModalIndex(index)
  }

  const handleCloseModal = () => {
    setModalIndex(null)
  }

  const handleModalNavigate = (newIndex) => {
    setModalIndex(newIndex)
  }

  const handleThumbnailClick = (index) => {
    setSelectedImageIndex(index)
    setModalIndex(index)
  }

  return (
    <div className="product-page">
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={metaDescription} />
        {product.seo?.keywords && <meta name="keywords" content={product.seo.keywords} />}
        {product.seo?.robots && <meta name="robots" content={product.seo.robots} />}
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={ogTitle} />
        <meta property="og:description" content={ogDescription} />
        <meta property="og:type" content="product" />
        <meta property="og:url" content={canonicalUrl} />
        {ogImage && <meta property="og:image" content={ogImage} />}
        <meta property="product:price:amount" content={product.price} />
        <meta property="product:price:currency" content="GBP" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={ogTitle} />
        <meta name="twitter:description" content={ogDescription} />
        {ogImage && <meta name="twitter:image" content={ogImage} />}
        <script type="application/ld+json">{JSON.stringify(productSchema)}</script>
        <script type="application/ld+json">{JSON.stringify(breadcrumbSchema)}</script>
      </Helmet>

      <nav aria-label="Breadcrumb" className="breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          {product.category && (
            <li><Link to={`/category/${encodeURIComponent(product.category)}`}>{product.category}</Link></li>
          )}
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>

      <article className="product-page-content" itemScope itemType="https://schema.org/Product">
        <div className="product-page-gallery">
          {displayImages.length > 0 ? (
            <>
              <img
                src={displayImages[selectedImageIndex]}
                alt={product.name}
                className="product-page-main-image"
                width="600"
                height="600"
                itemProp="image"
                onClick={() => handleImageClick(selectedImageIndex)}
                style={{ cursor: 'pointer' }}
              />
              {displayImages.length > 1 && (
                <div className="product-page-thumbnails">
                  {displayImages.map((imageUrl, index) => (
                    <button
                      type="button"
                      key={imageUrl}
                      className={`product-page-thumb product-image-trigger ${index === selectedImageIndex ? 'active' : ''}`}
                      onClick={() => handleThumbnailClick(index)}
                      aria-label={`View ${product.name} full size`}
                    >
                      <img
                        src={imageUrl}
                        alt=""
                        width="80"
                        height="80"
                        loading="lazy"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="product-page-no-image">No Image Available</div>
          )}
        </div>

        <div className="product-page-details">
          <h1 itemProp="name">{product.name}</h1>

          <div className="product-page-price" itemProp="offers" itemScope itemType="https://schema.org/Offer">
            <span itemProp="price" content={product.price}>£{product.price.toFixed(2)}</span>
            <meta itemProp="priceCurrency" content="GBP" />
            <meta itemProp="availability" content={availabilitySchema} />
          </div>

          {promotion?.productMessage && (
            <p className="product-page-promo-note" role="status">
              {promotion.productMessage}
            </p>
          )}

          {product.sku && (
            <div className="product-page-sku">
              SKU: <span itemProp="sku">{product.sku}</span>
            </div>
          )}

          {product.stock && <StockIndicator stock={product.stock} />}

          <div className="product-page-description" itemProp="description">
            <h2>Description</h2>
            <div dangerouslySetInnerHTML={{ __html: product.description }} />
          </div>

          {product.category && (
            <div className="product-page-meta">
              <strong>Category:</strong>{' '}
              <Link to={`/category/${encodeURIComponent(product.category)}`} itemProp="category">
                {product.category}
              </Link>
            </div>
          )}

          {product.condition && (
            <div className="product-page-meta">
              <strong>Condition:</strong> {product.condition}
            </div>
          )}

          {product.era && (
            <div className="product-page-meta">
              <strong>Era:</strong> {product.era}
            </div>
          )}

          {product.dimensions && (
            <div className="product-page-meta">
              <strong>Dimensions:</strong> {product.dimensions}
            </div>
          )}

          {product.material && (
            <div className="product-page-meta">
              <strong>Material:</strong> {product.material}
            </div>
          )}

          <div className="product-page-actions">
            <button
              className={`product-page-add-to-cart ${addedToCart ? 'added' : ''} ${isOutOfStock ? 'disabled' : ''}`}
              onClick={handleAddToCart}
              disabled={isOutOfStock}
            >
              {cartButtonLabel}
            </button>
            {isRoomStagingEnabled() && (
              <button
                type="button"
                className={`product-page-save-btn${saved ? ' saved' : ''}`}
                aria-pressed={saved}
                onClick={handleToggleSave}
              >
                {saved ? 'Saved' : 'Save item'}
              </button>
            )}
          </div>

          <Link to="/" className="product-page-back">← Continue Shopping</Link>
        </div>
      </article>

      {modalIndex !== null && displayImages.length > 0 && (
        <ImageModal
          images={displayImages}
          currentIndex={modalIndex}
          onClose={handleCloseModal}
          onNavigate={handleModalNavigate}
          productName={product.name}
        />
      )}
    </div>
  )
}

ProductPage.propTypes = {
  products: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    name: PropTypes.string.isRequired,
    slug: PropTypes.string.isRequired,
    description: PropTypes.string,
    price: PropTypes.number.isRequired,
    image: PropTypes.string,
    images: PropTypes.arrayOf(PropTypes.string),
    category: PropTypes.string,
    sku: PropTypes.string,
    stock: PropTypes.shape({
      trackInventory: PropTypes.bool,
      inStock: PropTypes.bool,
      quantity: PropTypes.number,
    }),
    condition: PropTypes.string,
    era: PropTypes.string,
    dimensions: PropTypes.string,
    material: PropTypes.string,
    seo: PropTypes.shape({
      title: PropTypes.string,
      description: PropTypes.string,
      keywords: PropTypes.string,
      robots: PropTypes.string,
      ogTitle: PropTypes.string,
      ogDescription: PropTypes.string,
      ogImage: PropTypes.string,
    }),
  })).isRequired,
  onAddToCart: PropTypes.func.isRequired,
  isSaved: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),
  onToggleSave: PropTypes.func,
  promotion: PropTypes.shape({
    id: PropTypes.string,
    title: PropTypes.string,
    bannerText: PropTypes.string,
    productMessage: PropTypes.string,
    badgeLabel: PropTypes.string,
  }),
}

export default ProductPage