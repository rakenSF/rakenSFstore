import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import Icon from '../components/Icon'
import Loader from '../components/Loader'
import ProductCard from '../components/ProductCard'
import { PaymentLogo } from '../components/PaymentPanel'
import ProductGallery from '../components/ProductGallery'
import Stars from '../components/Stars'
import { FAQ, WHATSAPP_NUMBER } from '../config/store'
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
  const navigate = useNavigate()
  const options = useApi('/checkout/options')
  const methods = options.data?.payment_methods ?? []

  const [variantId, setVariantId] = useState(null)
  const [qty, setQty] = useState(1)
  const [qtyNote, setQtyNote] = useState('')
  const [tab, setTab] = useState('description')
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [adding, setAdding] = useState(false)

  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants.find((v) => v.stock > 0) ?? product.variants[0]
  const categorySlug = product.category?.parent?.slug ?? product.category?.slug
  const inStock = variant?.stock > 0
  const discount =
    variant?.compare_price > variant?.price ? Math.round((1 - variant.price / variant.compare_price) * 100) : null
  const favorite = isFavorite(product.slug)

  const addToCart = async (goToCheckout = false) => {
    setAdding(true)
    setMsg({})
    try {
      await add(variant.id, Number(qty) || 1)
      if (goToCheckout) return navigate('/checkout')
      setMsg({ type: 'success', text: 'Producto agregado al carrito.' })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setAdding(false)
    }
  }

  const changeQty = (delta) => {
    setQtyNote('')
    setQty((q) => Math.max(1, Math.min((Number(q) || 0) + delta, variant?.stock || 1)))
  }

  // Cantidad escrita a mano: si pasa del stock disponible, se ajusta al máximo que hay.
  const typeQty = (text) => {
    const digits = text.replace(/\D/g, '')
    if (digits === '') {
      setQty('')
      return
    }
    const max = variant?.stock || 1
    const wanted = Number(digits)
    if (wanted > max) {
      setQty(max)
      setQtyNote(`Solo hay ${max} ${max === 1 ? 'unidad disponible' : 'unidades disponibles'}. Ajustamos la cantidad.`)
    } else {
      setQty(Math.max(1, wanted))
      setQtyNote('')
    }
  }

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
                      setQtyNote('')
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
              <button type="button" onClick={() => changeQty(-1)} disabled={Number(qty) <= 1} aria-label="Quitar uno">
                <Icon name="minus" size={16} />
              </button>
              <input
                className="qty-input"
                type="text"
                inputMode="numeric"
                value={qty}
                onChange={(e) => typeQty(e.target.value)}
                onBlur={() => qty === '' && setQty(1)}
                onFocus={(e) => e.target.select()}
                disabled={!inStock}
                aria-label="Cantidad"
              />
              <button type="button" onClick={() => changeQty(1)} disabled={!inStock || Number(qty) >= variant.stock} aria-label="Agregar uno">
                <Icon name="plus" size={16} />
              </button>
            </div>
            <button type="button" className="btn btn-lg buy-btn" disabled={!inStock || adding} onClick={() => addToCart()}>
              <Icon name="cart" size={20} /> {adding ? 'Agregando…' : 'Agregar al carrito'}
            </button>
          </div>
          {qtyNote && (
            <p className="qty-note" role="status">
              <Icon name="alert" size={15} /> {qtyNote}
            </p>
          )}
          <button type="button" className="btn btn-lg btn-block buy-now" disabled={!inStock || adding} onClick={() => addToCart(true)}>
            Comprar ahora <Icon name="arrowRight" size={18} />
          </button>

          <div className="product-secondary">
            <button type="button" className={`link-btn fav-link${favorite ? ' on' : ''}`} onClick={() => toggle(product.slug)}>
              <Icon name="heart" size={18} /> {favorite ? 'En tus favoritos' : 'Agregar a favoritos'}
            </button>
            <a
              className="link-btn wa-link"
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hola, quiero consultar por: ${product.name} (SKU ${variant?.sku ?? ''})`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="whatsapp" size={18} /> Consultar por WhatsApp
            </a>
          </div>

          <Alert type={msg.type}>{msg.text}</Alert>
          {msg.type === 'success' && (
            <Link to="/carrito" className="btn btn-ghost btn-block">
              Ir al carrito <Icon name="arrowRight" size={16} />
            </Link>
          )}

          {methods.length > 0 && (
            <div className="product-pay">
              <span className="small muted">Paga con</span>
              {methods.map((m) => (
                <PaymentLogo key={m.key} method={m} />
              ))}
            </div>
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
            <div className="description-text">
              <h3>Descripción del producto</h3>
              <p>{product.description || 'Pronto agregaremos la descripción de este producto.'}</p>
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
