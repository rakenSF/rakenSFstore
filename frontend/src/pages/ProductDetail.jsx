import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import Icon from '../components/Icon'
import Loader from '../components/Loader'
import ProductCard from '../components/ProductCard'
import ProductGallery from '../components/ProductGallery'
import Stars from '../components/Stars'
import { FAQ, iconForCategory } from '../config/store'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import useApi from '../hooks/useApi'
import useSuggestedProducts from '../hooks/useSuggestedProducts'
import { formatDate, formatMoney } from '../utils/format'

const TABS = [
  { key: 'description', label: 'Descripción' },
  { key: 'specs', label: 'Especificaciones' },
  { key: 'reviews', label: 'Opiniones' },
  { key: 'faq', label: 'Preguntas frecuentes' },
]

function RelatedProducts({ product }) {
  const { items } = useSuggestedProducts({ category: product.category?.slug, parent: product.category?.parent?.slug, exclude: [product.id] })
  if (items.length === 0) return null

  return (
    <section className="section">
      <div className="section-head section-title">
        <h2>Productos relacionados</h2>
        <Link to={`/catalogo?category=${product.category?.parent?.slug ?? product.category?.slug}`}>
          Ver todos <Icon name="arrowRight" size={16} />
        </Link>
      </div>
      <div className="grid grid-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const { data: product, loading, error } = useApi(`/products/${slug}`)

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!product) return null

  // key: al navegar a otro producto se reinicia el estado (variante, cantidad, pestaña).
  return <ProductView key={product.id} product={product} />
}

function ProductView({ product }) {
  const { add } = useCart()
  const { isFavorite, toggle } = useFavorites()

  const [variantId, setVariantId] = useState(null)
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('description')
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [adding, setAdding] = useState(false)

  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  const categorySlug = product.category?.parent?.slug ?? product.category?.slug
  const inStock = variant?.stock > 0
  const discount =
    variant?.compare_price > variant?.price ? Math.round((1 - variant.price / variant.compare_price) * 100) : null
  const favorite = isFavorite(product.slug)

  const addToCart = async () => {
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

  const changeQty = (delta) => setQty((q) => Math.max(1, Math.min(q + delta, variant?.stock || 1)))

  return (
    <>
      <nav className="breadcrumb small" aria-label="Ruta">
        <Link to="/">Inicio</Link>
        <Icon name="chevronRight" size={14} />
        {product.category?.parent && (
          <>
            <Link to={`/catalogo?category=${product.category.parent.slug}`}>{product.category.parent.name}</Link>
            <Icon name="chevronRight" size={14} />
          </>
        )}
        {product.category && (
          <>
            <Link to={`/catalogo?category=${product.category.slug}`}>{product.category.name}</Link>
            <Icon name="chevronRight" size={14} />
          </>
        )}
        <span>{product.name}</span>
      </nav>

      <div className="product-detail">
        <ProductGallery images={product.images} name={product.name} category={categorySlug} discount={discount} />

        <div className="product-info">
          {product.brand && <span className="product-brand">{product.brand.name}</span>}
          <h1>{product.name}</h1>
          {product.reviews_count > 0 && (
            <button type="button" className="link-plain" onClick={() => setTab('reviews')}>
              <Stars rating={product.rating} count={product.reviews_count} />
              <span className="muted small"> opiniones</span>
            </button>
          )}
          <p className={`stock-status ${inStock ? 'in' : 'out'}`}>
            <Icon name={inStock ? 'checkCircle' : 'close'} size={16} /> {inStock ? 'En stock' : 'Agotado'}
            {inStock && variant.stock <= 5 && <span className="muted"> · ¡Solo quedan {variant.stock}!</span>}
          </p>

          <div className="price-block">
            <span className="price">{formatMoney(variant?.price)}</span>
            {discount && (
              <>
                <s className="compare-price">{formatMoney(variant.compare_price)}</s>
                <span className="discount-pill">-{discount}%</span>
              </>
            )}
          </div>

          {product.highlights?.length > 0 && (
            <ul className="highlights">
              {product.highlights.map((h) => (
                <li key={h}>
                  <Icon name="checkCircle" size={18} /> {h}
                </li>
              ))}
            </ul>
          )}

          {product.variants.length > 1 && (
            <div className="field">
              <span>Opción: {variant?.name}</span>
              <div className="chips">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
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

          <div className="buy-row">
            <div className="qty-stepper" role="group" aria-label="Cantidad">
              <button type="button" onClick={() => changeQty(-1)} disabled={qty <= 1} aria-label="Quitar uno">
                <Icon name="minus" size={16} />
              </button>
              <span aria-live="polite">{qty}</span>
              <button type="button" onClick={() => changeQty(1)} disabled={!inStock || qty >= variant.stock} aria-label="Agregar uno">
                <Icon name="plus" size={16} />
              </button>
            </div>
            <button type="button" className="btn btn-lg buy-btn" disabled={!inStock || adding} onClick={addToCart}>
              <Icon name="cart" size={20} /> {adding ? 'Agregando…' : 'Agregar al carrito'}
            </button>
          </div>
          <button type="button" className={`link-btn fav-link${favorite ? ' on' : ''}`} onClick={() => toggle(product.slug)}>
            <Icon name="heart" size={18} /> {favorite ? 'En tus favoritos' : 'Agregar a favoritos'}
          </button>

          <Alert type={msg.type}>{msg.text}</Alert>
          {msg.type === 'success' && (
            <Link to="/carrito" className="btn btn-ghost btn-block">
              Ir al carrito <Icon name="arrowRight" size={16} />
            </Link>
          )}

          <p className="small muted sku">SKU: {variant?.sku}</p>
        </div>
      </div>

      <section className="product-tabs">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={tab === t.key ? 'active' : ''}
              onClick={() => setTab(t.key)}
            >
              {t.label}
              {t.key === 'reviews' && ` (${product.reviews_count ?? 0})`}
            </button>
          ))}
        </div>

        <div className="tab-panel" role="tabpanel">
          {tab === 'description' && (
            <div className="description-layout">
              <div>
                <h3>Descripción del producto</h3>
                <p>{product.description || 'Pronto agregaremos la descripción de este producto.'}</p>
              </div>
              <aside className="description-promo">
                <Icon name={iconForCategory(categorySlug)} size={48} />
                <span>
                  <strong>Garantía oficial</strong>
                  <br />
                  Producto original {product.brand && `de ${product.brand.name}`}
                </span>
              </aside>
            </div>
          )}

          {tab === 'specs' &&
            (product.specs?.length > 0 ? (
              <table className="specs-table">
                <tbody>
                  {product.brand && (
                    <tr>
                      <th>Marca</th>
                      <td>{product.brand.name}</td>
                    </tr>
                  )}
                  {product.specs.map((s) => (
                    <tr key={`${s.name}-${s.value}`}>
                      <th>{s.name}</th>
                      <td>{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">Este producto aún no tiene especificaciones registradas.</p>
            ))}

          {tab === 'reviews' &&
            (product.reviews.length === 0 ? (
              <p className="muted">Aún no hay opiniones. Si compraste este producto, puedes opinar desde «Mis pedidos».</p>
            ) : (
              <ul className="reviews">
                {product.reviews.map((r) => (
                  <li key={r.id}>
                    <Stars rating={r.rating} />
                    <strong> {r.user?.name}</strong>
                    <span className="muted small"> · {formatDate(r.created_at)}</span>
                    {r.comment && <p>{r.comment}</p>}
                  </li>
                ))}
              </ul>
            ))}

          {tab === 'faq' && (
            <div className="faq">
              {FAQ.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          )}
        </div>
      </section>

      <RelatedProducts product={product} />
    </>
  )
}
