import PropTypes from 'prop-types'
import './PromotionBanner.css'

function PromotionBanner({ promotion }) {
  if (!promotion) return null

  const title = typeof promotion.title === 'string' ? promotion.title.trim() : ''
  const bannerText = typeof promotion.bannerText === 'string' ? promotion.bannerText.trim() : ''

  if (!title && !bannerText) return null

  return (
    <div className="promotion-banner" role="status">
      {title && <strong className="promotion-banner-title">{title}</strong>}
      {bannerText && <p className="promotion-banner-text">{bannerText}</p>}
    </div>
  )
}

PromotionBanner.propTypes = {
  promotion: PropTypes.shape({
    id: PropTypes.string,
    title: PropTypes.string,
    bannerText: PropTypes.string,
    productMessage: PropTypes.string,
    badgeLabel: PropTypes.string,
  }),
}

export default PromotionBanner
