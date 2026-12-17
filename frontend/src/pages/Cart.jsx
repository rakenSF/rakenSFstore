import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import { useCart } from '../context/CartContext'
import { formatMoney } from '../utils/format'

export default function Cart() {
  const { cart, update, remove } = useCart()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)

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
      <div className="empty">
        <h1>Tu carrito está vacío</h1>
        <Link to="/catalogo" className="btn">
          Ir al catálogo
        </Link>
      </div>
    )
  }

  const unavailable = cart.items.some((i) => !i.available)

  return (
    <div className="cart-page">
      <section>
        <h1>Carrito</h1>
        <Alert>{error}</Alert>
        <ul className="cart-list">
          {cart.items.map((item) => (
            <li key={item.id} className={busy === item.id ? 'busy' : ''}>
              {item.product.image ? <img src={item.product.image} alt="" /> : <div className="img-placeholder" />}
              <div className="grow">
                <Link to={`/producto/${item.product.slug}`}>{item.product.name}</Link>
                <div className="muted small">
                  {item.variant.name} · {formatMoney(item.variant.price)} c/u
                </div>
                {!item.available && <div className="text-danger small">Sin stock suficiente (quedan {item.variant.stock}).</div>}
              </div>
              <input
                type="number"
                className="qty"
                min="1"
                max={item.variant.stock || 1}
                defaultValue={item.quantity}
                key={item.quantity}
                aria-label="Cantidad"
                onBlur={(e) => {
                  const q = Number(e.target.value)
                  if (q >= 1 && q !== item.quantity) run(item.id, () => update(item.id, q))
                }}
              />
              <strong className="line-total">{formatMoney(item.line_total)}</strong>
              <button className="link-btn text-danger" onClick={() => run(item.id, () => remove(item.id))} aria-label="Quitar">
                Quitar
              </button>
            </li>
          ))}
        </ul>
      </section>

      <aside className="summary">
        <h3>Resumen</h3>
        <div className="summary-row">
          <span>Productos ({cart.items_count})</span>
          <strong>{formatMoney(cart.subtotal)}</strong>
        </div>
        <p className="muted small">Los cupones se aplican en el siguiente paso.</p>
        {unavailable && <Alert>Ajusta las cantidades sin stock antes de continuar.</Alert>}
        {unavailable ? (
          <button className="btn btn-lg btn-block" disabled>
            Continuar compra
          </button>
        ) : (
          <Link to="/checkout" className="btn btn-lg btn-block">
            Continuar compra
          </Link>
        )}
      </aside>
    </div>
  )
}
