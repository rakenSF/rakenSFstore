import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import { formatMoney } from '../utils/format'
import Icon from './Icon'
import ProductImage from './ProductImage'
import Stars from './Stars'

export default function ProductCard({ product, layout = 'grid' }) {
  const { add } = useCart()
  const { isFavorite, toggle } = useFavorites()
  const navigate = useNavigate()
  const [state, setState] = useState({ busy: false, done: false, error: '' })

  const url = `/producto/${product.slug}`
  const outOfStock = product.total_stock === 0
  const favorite = isFavorite(product.slug)

  // El listado no trae variantes: se consulta el producto y, si tiene una sola
  // variante disponible, se agrega directo; si hay que elegir, se abre el detalle.
  const addToCart = async () => {
    setState({ busy: true, done: false, error: '' })
    try {
      const { data } = await api.get(`/products/${product.slug}`)
      const available = data.variants.filter((v) => v.stock > 0)
      if (available.length !== 1) return navigate(url)
      await add(available[0].id, 1)
      setState({ busy: false, done: true, error: '' })
      setTimeout(() => setState((s) => ({ ...s, done: false })), 2000)
    } catch (e) {
      setState({ busy: false, done: false, error: errorMessage(e) })
    }
  }

  return (
    <article className={`product-card${layout === 'list' ? ' product-card-list' : ''}`}>
      {product.discount_percent > 0 && <span className="discount-badge">-{product.discount_percent}%</span>}
      <button
        type="button"
        className={`fav-btn${favorite ? ' on' : ''}`}
        onClick={() => toggle(product.slug)}
        aria-pressed={favorite}
        aria-label={favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
      >
        <Icon name="heart" size={18} />
      </button>

      <Link to={url} className="product-card-img">
        <ProductImage src={product.image} alt={product.name} category={product.category?.slug} />
        {outOfStock && <span className="tag tag-muted">Agotado</span>}
      </Link>

      <div className="product-card-body">
        {product.brand && <span className="product-card-brand">{product.brand.name}</span>}
        <Link to={url} className="product-card-name">
          {product.name}
        </Link>
        {product.reviews_count > 0 && <Stars rating={product.rating} count={product.reviews_count} />}
        <div className="product-card-prices">
          <strong className="product-card-price">{formatMoney(product.min_price)}</strong>
          {product.compare_price && <s className="compare-price">{formatMoney(product.compare_price)}</s>}
        </div>

        <button type="button" className="btn btn-block add-btn" onClick={addToCart} disabled={outOfStock || state.busy}>
          <Icon name={state.done ? 'check' : 'cart'} size={18} />
          {outOfStock ? 'Agotado' : state.busy ? 'Agregando…' : state.done ? 'Agregado' : 'Agregar al carrito'}
        </button>
        {state.error && <span className="small text-danger">{state.error}</span>}
      </div>
    </article>
  )
}
