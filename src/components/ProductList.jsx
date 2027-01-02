import PropTypes from 'prop-types'
import ProductCard from './ProductCard'
import './ProductList.css'

function ProductList({ products, onAddToCart, isSaved, onToggleSave, promotion }) {
  return (
    <div className="product-list">
      {products.map(product => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
          isSaved={typeof isSaved === 'function' ? isSaved(product.id) : undefined}
          onToggleSave={onToggleSave}
          promotion={promotion}
        />
      ))}
    </div>
  )
}

ProductList.propTypes = {
  products: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
    })
  ).isRequired,
  onAddToCart: PropTypes.func.isRequired,
  isSaved: PropTypes.func,
  onToggleSave: PropTypes.func,
  promotion: PropTypes.shape({
    id: PropTypes.string,
    title: PropTypes.string,
    bannerText: PropTypes.string,
    productMessage: PropTypes.string,
    badgeLabel: PropTypes.string,
  }),
}

export default ProductList
