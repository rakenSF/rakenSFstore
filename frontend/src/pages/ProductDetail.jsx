import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import useApi from '../hooks/useApi'
import { formatDate, formatMoney } from '../utils/format'

export default function ProductDetail() {
  const { slug } = useParams()
  const { data: product, loading, error } = useApi(`/products/${slug}`)
  const { user } = useAuth()
  const { add } = useCart()
  const navigate = useNavigate()

  const [variantId, setVariantId] = useState(null)
  const [qty, setQty] = useState(1)
  const [imageIdx, setImageIdx] = useState(0)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [adding, setAdding] = useState(false)

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!product) return null

  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  const image = product.images[imageIdx] ?? product.images[0]

  const addToCart = async () => {
    if (!user) return navigate('/login', { state: { from: { pathname: `/producto/${slug}` } } })
    setAdding(true)
    setMsg({})
    try {
      await add(variant.id, qty)
      setMsg({ type: 'success', text: 'Producto agregado al carrito.' })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setAdding(false)
    }
  }

  return (
    <>
      <nav className="breadcrumb small">
        <Link to="/catalogo">Catálogo</Link>
        {product.category?.parent && (
          <>
            {' / '}
            <Link to={`/catalogo?category=${product.category.parent.slug}`}>{product.category.parent.name}</Link>
          </>
        )}
        {product.category && (
          <>
            {' / '}
            <Link to={`/catalogo?category=${product.category.slug}`}>{product.category.name}</Link>
          </>
        )}
      </nav>

      <div className="product-detail">
        <div className="gallery">
          <div className="gallery-main">{image ? <img src={image.url} alt={product.name} /> : <div className="img-placeholder" />}</div>
          {product.images.length > 1 && (
            <div className="thumbs">
              {product.images.map((img, i) => (
                <button key={img.id} className={i === imageIdx ? 'active' : ''} onClick={() => setImageIdx(i)}>
                  <img src={img.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-info">
          <span className="muted">{product.brand?.name}</span>
          <h1>{product.name}</h1>
          {product.reviews_count > 0 && (
            <p className="small">
              ★ {product.rating} · {product.reviews_count} reseñas
            </p>
          )}
          <p className="price">{formatMoney(variant?.price)}</p>

          {product.variants.length > 1 && (
            <div className="field">
              <span>Opción</span>
              <div className="chips">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    className={`chip ${v.id === variant?.id ? 'chip-active' : ''}`}
                    disabled={v.stock === 0}
                    onClick={() => {
                      setVariantId(v.id)
                      setQty(1)
                    }}
                  >
                    {v.name ?? v.sku}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className={`small ${variant?.stock > 0 ? '' : 'text-danger'}`}>
            {variant?.stock > 0 ? `${variant.stock} disponibles` : 'Agotado'} · SKU {variant?.sku}
          </p>

          <div className="row">
            <input
              type="number"
              className="qty"
              min="1"
              max={Math.max(1, variant?.stock ?? 1)}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(Number(e.target.value) || 1, variant?.stock || 1)))}
              aria-label="Cantidad"
            />
            <button className="btn btn-lg" disabled={!variant || variant.stock === 0 || adding} onClick={addToCart}>
              {adding ? 'Agregando…' : 'Agregar al carrito'}
            </button>
          </div>
          <Alert type={msg.type}>{msg.text}</Alert>
          {msg.type === 'success' && <Link to="/carrito">Ir al carrito →</Link>}

          {product.description && (
            <div className="description">
              <h3>Descripción</h3>
              <p>{product.description}</p>
            </div>
          )}
        </div>
      </div>

      <section className="section">
        <h2>Reseñas</h2>
        {product.reviews.length === 0 ? (
          <p className="muted">Aún no hay reseñas. Si compraste este producto, puedes reseñarlo desde «Mis pedidos».</p>
        ) : (
          <ul className="reviews">
            {product.reviews.map((r) => (
              <li key={r.id}>
                <strong>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</strong> · {r.user?.name}
                <span className="muted small"> · {formatDate(r.created_at)}</span>
                {r.comment && <p>{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
