import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import AddressForm from '../components/AddressForm'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import { useCart } from '../context/CartContext'
import useApi from '../hooks/useApi'
import { formatMoney } from '../utils/format'

const METHOD_LABELS = { simulado: 'Pago simulado (pruebas)', culqi: 'Tarjeta (Culqi)', mercadopago: 'MercadoPago' }

export default function Checkout() {
  const { cart, refresh } = useCart()
  const navigate = useNavigate()
  const addresses = useApi('/addresses')
  const methods = useApi('/payment-methods')

  const [addressId, setAddressId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [method, setMethod] = useState('')
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [couponError, setCouponError] = useState('')
  const [error, setError] = useState('')
  const [placing, setPlacing] = useState(false)

  useEffect(() => {
    if (!addressId && addresses.data?.length) setAddressId(addresses.data[0].id)
  }, [addresses.data, addressId])

  useEffect(() => {
    if (!method && methods.data?.methods.length) setMethod(methods.data.methods[0])
  }, [methods.data, method])

  if (addresses.loading || methods.loading) return <Loader />

  if (cart.items.length === 0) {
    return (
      <div className="empty">
        <h1>No hay productos para comprar</h1>
        <Link to="/catalogo" className="btn">
          Ir al catálogo
        </Link>
      </div>
    )
  }

  const discount = coupon?.discount ?? 0
  const total = Math.max(0, cart.subtotal - discount)

  const applyCoupon = async (e) => {
    e.preventDefault()
    setCouponError('')
    try {
      const { data } = await api.post('/coupons/check', { code: couponInput, subtotal: cart.subtotal })
      setCoupon(data)
    } catch (err) {
      setCoupon(null)
      setCouponError(errorMessage(err))
    }
  }

  const placeOrder = async () => {
    setPlacing(true)
    setError('')
    try {
      const { data: order } = await api.post('/orders', {
        address_id: addressId,
        coupon_code: coupon?.code ?? null,
        payment_method: method,
      })
      await refresh()
      navigate(`/mis-pedidos/${order.id}`, { state: { justPlaced: true } })
    } catch (err) {
      setError(errorMessage(err))
      refresh().catch(() => {})
    } finally {
      setPlacing(false)
    }
  }

  return (
    <div className="cart-page">
      <section>
        <h1>Finalizar compra</h1>
        <Alert>{addresses.error || methods.error}</Alert>

        <div className="card">
          <h3>1. Dirección de envío</h3>
          {addresses.data?.map((a) => (
            <label key={a.id} className="radio-card">
              <input type="radio" name="address" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
              <span>
                {a.street}, {a.city}, {a.department}
                <br />
                <span className="muted small">Tel. {a.phone}</span>
              </span>
            </label>
          ))}
          {showForm ? (
            <AddressForm
              onCancel={() => setShowForm(false)}
              onSaved={(a) => {
                addresses.setData([a, ...(addresses.data ?? [])])
                setAddressId(a.id)
                setShowForm(false)
              }}
            />
          ) : (
            <button className="btn btn-ghost btn-sm" onClick={() => setShowForm(true)}>
              + Nueva dirección
            </button>
          )}
        </div>

        <div className="card">
          <h3>2. Método de pago</h3>
          {methods.data?.methods.map((m) => (
            <label key={m} className="radio-card">
              <input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} />
              <span>{METHOD_LABELS[m] ?? m}</span>
            </label>
          ))}
          <p className="muted small">Nunca almacenamos los datos de tu tarjeta.</p>
        </div>
      </section>

      <aside className="summary">
        <h3>Resumen del pedido</h3>
        {cart.items.map((i) => (
          <div key={i.id} className="summary-row small">
            <span>
              {i.quantity} × {i.product.name} {i.variant.name ? `(${i.variant.name})` : ''}
            </span>
            <span>{formatMoney(i.line_total)}</span>
          </div>
        ))}
        <hr />
        <form onSubmit={applyCoupon} className="row">
          <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Código de cupón" aria-label="Cupón" />
          <button className="btn btn-ghost btn-sm" disabled={!couponInput.trim()}>
            Aplicar
          </button>
        </form>
        {couponError && <small className="text-danger">{couponError}</small>}
        <div className="summary-row">
          <span>Subtotal</span>
          <span>{formatMoney(cart.subtotal)}</span>
        </div>
        {coupon && (
          <div className="summary-row text-success">
            <span>
              Cupón {coupon.code}{' '}
              <button className="link-btn small" onClick={() => setCoupon(null)}>
                quitar
              </button>
            </span>
            <span>−{formatMoney(discount)}</span>
          </div>
        )}
        <div className="summary-row total">
          <span>Total</span>
          <strong>{formatMoney(total)}</strong>
        </div>
        <Alert>{error}</Alert>
        <button className="btn btn-lg btn-block" disabled={!addressId || !method || placing} onClick={placeOrder}>
          {placing ? 'Procesando…' : 'Confirmar pedido'}
        </button>
      </aside>
    </div>
  )
}
