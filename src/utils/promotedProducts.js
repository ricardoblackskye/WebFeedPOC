export const PROMOTIONS_CATEGORY = 'promotions'

function isPromotionsLabel (value) {
  return typeof value === 'string' && value.trim().toLowerCase() === PROMOTIONS_CATEGORY
}

export function filterPromotedProducts (products) {
  if (!Array.isArray(products)) return []

  return products.filter((product) => {
    if (!product || typeof product !== 'object') return false
    if (Array.isArray(product.categories) && product.categories.some(isPromotionsLabel)) {
      return true
    }
    return isPromotionsLabel(product.category)
  })
}
