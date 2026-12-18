import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import Icon from '../components/Icon'
import { PaymentLogo } from '../components/PaymentPanel'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import useApi from '../hooks/useApi'
import useCouponDiscount from '../hooks/useCouponDiscount'
import useSuggestedProducts from '../hooks/useSuggestedProducts'
import { formatMoney } from '../utils/format'

const FLOW = ['Carrito', 'Datos de envío', 'Pago', 'Confirmación']

/** Productos sugeridos para completar la compra (misma categoría, que no estén en el carrito). */
function Suggestions({ category, exclude }) {
  const { items } = useSuggestedProducts({ category, exclude })
  if (items.length === 0) return null
  return (
    <section className="section cart-suggestions">
      <div className="section-head section-title">
        <h2>Completa tu compra</h2>
        <Link to="/catalogo">
          Ver catálogo <Icon name="arrowRight" size={16} />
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

export default function Cart() {
  const { cart, update, remove, coupon, setCoupon } = useCart()
  const { isFavorite, toggle } = useFavorites()
  const options = useApi('/checkout/options')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [couponOpen, setCouponOpen] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [couponError, setCouponError] = useState('')
  const [zone, setZone] = useState('local')
  const couponPreview = useCouponDiscount(coupon?.code, cart.subtotal)

  const run = async (itemId, fn) => {
    setBusy(itemId)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  if (cart.items.length === 0) {
    return (
      <>
        <div className="empty cart-empty">
          <Icon name="cart" size={64} />
          <h1>Tu carrito está vacío</h1>
          <p>Descubre nuestras cámaras, accesorios UGREEN y mucho más.</p>
          <div className="row">
            <Link to="/catalogo" className="btn btn-lg">
              Ir al catálogo
            </Link>
            <Link to="/favoritos" className="btn btn-lg btn-ghost">
              <Icon name="heart" size={18} /> Ver mis favoritos
            </Link>
          </div>
        </div>
        <Suggestions exclude={[]} />
      </>
    )
  }

  const applyCoupon = async (e) => {
    e.preventDefault()
    setCouponError('')
    try {
      const { data } = await api.post('/coupons/check', { code: couponInput, subtotal: cart.subtotal })
      setCoupon({ code: data.code })
      setCouponInput('')
      setCouponOpen(false)
    } catch (err) {
      setCoupon(null)
      setCouponError(errorMessage(err))
    }
  }

  const clearCart = () => {
    if (!confirm('¿Quitar todos los productos del carrito?')) return
    run('all', async () => {
      for (const item of cart.items) await remove(item.id)
    })
  }

  const unavailable = cart.items.some((i) => !i.available)
  const savings = cart.items.reduce(
    (sum, i) => sum + (i.variant.compare_price > i.variant.price ? (i.variant.compare_price - i.variant.price) * i.quantity : 0),
    0,
  )
  const shipping = options.data?.shipping
  const methods = options.data?.payment_methods ?? []
  const shippingCost = shipping ? (zone === 'local' ? shipping.local_cost : shipping.province_cost) : 0
  const total = Math.max(0, cart.subtotal - couponPreview.discount) + shippingCost

  return (
    <>
      <ol className="cart-flow" aria-label="Pasos de la compra">
        {FLOW.map((label, i) => (
          <li key={label} className={i === 0 ? 'current' : ''} aria-current={i === 0 ? 'step' : undefined}>
            <span>{i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="cart-layout">
        <section className="card cart-card">
          <div className="cart-title">
            <h1>
              <Icon name="cart" size={26} /> Mi carrito <span className="muted">({cart.items_count} {cart.items_count === 1 ? 'producto' : 'productos'})</span>
            </h1>
            <button type="button" className="link-btn small text-danger" onClick={clearCart} disabled={Boolean(busy)}>
              <Icon name="trash" size={14} /> Vaciar carrito
            </button>
          </div>
          <Alert>{error}</Alert>

          <ul className="cart-items">
            {cart.items.map((item) => {
              const { variant, product } = item
              const off = variant.compare_price > variant.price ? Math.round((1 - variant.price / variant.compare_price) * 100) : 0
              const fav = isFavorite(product.slug)
              return (
                <li key={item.id} className={`cart-item${busy === item.id || busy === 'all' ? ' busy' : ''}${item.available ? '' : ' unavailable'}`}>
                  <Link to={`/producto/${product.slug}`} className="cart-item-thumb">
                    <ProductImage src={product.image} alt="" category={product.category} size="sm" />
                    {off > 0 && <span className="cart-item-off">-{off}%</span>}
                  </Link>

                  <div className="cart-item-body">
                    <Link to={`/producto/${product.slug}`} className="cart-item-name">
                      {product.name}
                    </Link>
                    <span className="muted small">
                      {variant.name ? `${variant.name} · ` : ''}SKU {variant.sku}
                    </span>
                    <div className="cart-item-price">
                      <strong>{formatMoney(variant.price)}</strong>
                      {off > 0 && <s className="muted small">{formatMoney(variant.compare_price)}</s>}
                    </div>
                    {!item.available ? (
                      <span className="cart-item-alert">Solo quedan {variant.stock}. Ajusta la cantidad para continuar.</span>
                    ) : (
                      variant.stock <= 5 && <span className="cart-item-low">¡Últimas {variant.stock} unidades!</span>
                    )}
                    <div className="cart-item-links">
                      <button type="button" className={`link-btn small${fav ? ' is-fav' : ''}`} onClick={() => toggle(product.slug)}>
                        <Icon name="heart" size={14} /> {fav ? 'En favoritos' : 'Guardar en favoritos'}
                      </button>
                      <button type="button" className="link-btn small" onClick={() => run(item.id, () => remove(item.id))}>
                        <Icon name="trash" size={14} /> Eliminar
                      </button>
                    </div>
                  </div>

                  <div className="cart-item-side">
                    <div className="qty-stepper" role="group" aria-label={`Cantidad de ${product.name}`}>
                      <button
                        type="button"
                        disabled={item.quantity <= 1 || Boolean(busy)}
                        onClick={() => run(item.id, () => update(item.id, item.quantity - 1))}
                        aria-label="Quitar uno"
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        disabled={item.quantity >= variant.stock || Boolean(busy)}
                        onClick={() => run(item.id, () => update(item.id, item.quantity + 1))}
                        aria-label="Agregar uno"
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                    <strong className="cart-item-total">{formatMoney(item.line_total)}</strong>
                    {off > 0 && <span className="cart-item-save">Ahorras {formatMoney((variant.compare_price - variant.price) * item.quantity)}</span>}
                  </div>
                </li>
              )
            })}
          </ul>

          <Link to="/catalogo" className="continue-link">
            <Icon name="chevronLeft" size={16} /> Seguir comprando
          </Link>
        </section>

        <aside className="card summary-card cart-summary">
          <h2>Resumen del pedido</h2>
          <div className="summary-row">
            <span>Subtotal ({cart.items_count})</span>
            <span>{formatMoney(cart.subtotal)}</span>
          </div>
          {savings > 0 && (
            <div className="summary-row text-success">
              <span>Ahorras en ofertas</span>
              <span>{formatMoney(savings)}</span>
            </div>
          )}

          {coupon ? (
            <div className="coupon-applied">
              <Icon name="tag" size={16} />
              <span className="grow">
                Cupón <strong>{coupon.code}</strong>
              </span>
              <strong>-{formatMoney(couponPreview.discount)}</strong>
              <button type="button" className="icon-btn" onClick={() => setCoupon(null)} aria-label="Quitar cupón">
                <Icon name="close" size={14} />
              </button>
            </div>
          ) : couponOpen ? (
            <form className="coupon-inline" onSubmit={applyCoupon}>
              <input autoFocus value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Código del cupón" aria-label="Código del cupón" />
              <button className="btn btn-sm" disabled={!couponInput.trim()}>
                Aplicar
              </button>
            </form>
          ) : (
            <button type="button" className="coupon-toggle" onClick={() => setCouponOpen(true)}>
              <Icon name="tag" size={16} /> ¿Tienes un cupón de descuento?
            </button>
          )}
          {(couponError || couponPreview.error) && <p className="text-danger small">{couponError || couponPreview.error}</p>}

          {shipping && (
            <div className="shipping-estimate">
              <span className="small">
                <Icon name="truck" size={16} /> Envío estimado a:
              </span>
              <div className="segmented segmented-sm" role="radiogroup" aria-label="Zona de envío">
                <button type="button" className={zone === 'local' ? 'active' : ''} onClick={() => setZone('local')}>
                  {shipping.local_departments.join(' y ')}
                </button>
                <button type="button" className={zone === 'province' ? 'active' : ''} onClick={() => setZone('province')}>
                  Provincias
                </button>
              </div>
            </div>
          )}
          <div className="summary-row">
            <span>Envío</span>
            <span>{shipping ? formatMoney(shippingCost) : <span className="muted small">Según tu dirección</span>}</span>
          </div>
          <div className="summary-row total">
            <span>Total estimado</span>
            <strong>{formatMoney(total)}</strong>
          </div>
          <p className="small muted">Incluye IGV. El envío final se calcula con tu dirección.</p>

          {unavailable && <Alert>Ajusta las cantidades sin stock antes de continuar.</Alert>}
          {unavailable ? (
            <button type="button" className="btn btn-lg btn-block" disabled>
              Continuar con la compra
            </button>
          ) : (
            <Link to="/checkout" className="btn btn-lg btn-block">
              Continuar con la compra <Icon name="arrowRight" size={18} />
            </Link>
          )}
          <p className="cart-guest-note small muted">
            <Icon name="user" size={14} /> No necesitas crear una cuenta para comprar.
          </p>

          {methods.length > 0 && (
            <div className="cart-pay-logos">
              <span className="small muted">Paga con</span>
              <div>
                {methods.map((m) => (
                  <PaymentLogo key={m.key} method={m} />
                ))}
              </div>
            </div>
          )}
        </aside>

        <div className="trust-strip">
          <span>
            <Icon name="shield" /> Compra 100% segura
          </span>
          <span>
            <Icon name="truck" /> Envíos a todo el Perú
          </span>
          <span>
            <Icon name="receipt" /> Boleta o factura electrónica
          </span>
          <span>
            <Icon name="headset" /> Atención por WhatsApp
          </span>
        </div>
      </div>

      <Suggestions category={cart.items[0]?.product.category} exclude={cart.items.map((i) => i.product.id)} />
    </>
  )
}
