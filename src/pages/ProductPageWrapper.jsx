import { useOutletContext } from 'react-router-dom'
import ProductPage from '../components/ProductPage'

function ProductPageWrapper() {
  const { products, addToCart, isSaved, toggleSaved, promotion } = useOutletContext()
  return (
    <ProductPage
      products={products}
      onAddToCart={addToCart}
      isSaved={isSaved}
      onToggleSave={toggleSaved}
      promotion={promotion}
    />
  )
}

export default ProductPageWrapper
