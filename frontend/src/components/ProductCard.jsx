import { Link } from 'react-router-dom'
import { formatMoney } from '../utils/format'

export default function ProductCard({ product }) {
  const outOfStock = product.total_stock === 0

  return (
    <Link to={`/producto/${product.slug}`} className="product-card">
      <div className="product-card-img">
        {product.image ? <img src={product.image} alt={product.name} loading="lazy" /> : <div className="img-placeholder" />}
        {outOfStock && <span className="tag tag-muted">Agotado</span>}
      </div>
      <div className="product-card-body">
        <span className="muted small">{product.brand?.name ?? product.category?.name}</span>
        <h3>{product.name}</h3>
        <div className="product-card-footer">
          <strong>Desde {formatMoney(product.min_price)}</strong>
          {product.reviews_count > 0 && (
            <span className="small" title={`${product.reviews_count} reseñas`}>
              ★ {product.rating}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
