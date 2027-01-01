import PropTypes from 'prop-types'
import ProductCard from './ProductCard'
import './ProductList.css'

function ProductList({ products, onAddToCart, isSaved, onToggleSave }) {
  return (
    <div className="product-list">
      {products.map(product => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
          isSaved={typeof isSaved === 'function' ? isSaved(product.id) : undefined}
          onToggleSave={onToggleSave}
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
}

export default ProductList
