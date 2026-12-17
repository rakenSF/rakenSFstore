import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import StatusBadge from '../components/StatusBadge'
import useApi from '../hooks/useApi'
import { formatDate, formatMoney } from '../utils/format'

const REVIEWABLE = ['pagado', 'preparando', 'enviado', 'entregado']

export default function OrderDetail() {
  const { id } = useParams()
  const location = useLocation()
  const { data: order, setData, loading, error } = useApi(`/orders/${id}`)
  const [msg, setMsg] = useState(location.state?.justPlaced ? { type: 'success', text: '¡Pedido creado! Completa el pago para procesarlo.' } : {})
  const [busy, setBusy] = useState(false)
  const [reviewing, setReviewing] = useState(null)

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!order) return null

  const act = async (fn, okText) => {
    setBusy(true)
    setMsg({})
    try {
      await fn()
      setMsg({ type: 'success', text: okText })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const pay = async (simulate) => {
    setBusy(true)
    setMsg({})
    try {
      const { data } = await api.post(`/orders/${order.id}/pay`, { simulate })
      setData(data.order)
      setMsg(
        data.payment.status === 'aprobado'
          ? { type: 'success', text: '¡Pago aprobado! Tu pedido está en proceso.' }
          : { type: 'error', text: 'El pago fue rechazado. Puedes reintentarlo.' },
      )
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const cancel = () => {
    if (!confirm('¿Seguro que deseas cancelar este pedido?')) return
    act(async () => {
      const { data } = await api.post(`/orders/${order.id}/cancel`)
      setData(data)
    }, 'Pedido cancelado.')
  }

  const canPay = order.status === 'pendiente' && ['pendiente', 'rechazado'].includes(order.payment?.status)

  return (
    <>
      <Link to="/mis-pedidos" className="small">
        ← Mis pedidos
      </Link>
      <div className="section-head">
        <h1>Pedido #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="muted small">Realizado el {formatDate(order.created_at)}</p>
      <Alert type={msg.type}>{msg.text}</Alert>

      <div className="cart-page">
        <section>
          <div className="card">
            <h3>Productos</h3>
            <ul className="order-items">
              {order.items.map((i) => (
                <li key={i.id}>
                  <div className="grow">
                    {i.product_slug ? <Link to={`/producto/${i.product_slug}`}>{i.product_name}</Link> : i.product_name}
                    <div className="muted small">
                      {i.quantity} × {formatMoney(i.unit_price)} · SKU {i.sku}
                    </div>
                    {REVIEWABLE.includes(order.status) && i.product_id && reviewing !== i.id && (
                      <button className="link-btn small" onClick={() => setReviewing(i.id)}>
                        Escribir reseña
                      </button>
                    )}
                    {reviewing === i.id && <ReviewForm productId={i.product_id} onDone={() => setReviewing(null)} />}
                  </div>
                  <strong>{formatMoney(i.line_total)}</strong>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3>Envío</h3>
            <p>
              {order.shipping_address.street}, {order.shipping_address.city}, {order.shipping_address.department}
              <br />
              <span className="muted small">Tel. {order.shipping_address.phone}</span>
            </p>
            {order.shipment && (
              <p className="small">
                Estado: <StatusBadge kind="shipment" status={order.shipment.status} />
                {order.shipment.carrier && ` · ${order.shipment.carrier}`}
                {order.shipment.tracking && ` · Tracking: ${order.shipment.tracking}`}
              </p>
            )}
          </div>
        </section>

        <aside className="summary">
          <h3>Pago</h3>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatMoney(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="summary-row text-success">
              <span>Descuento {order.coupon && `(${order.coupon})`}</span>
              <span>−{formatMoney(order.discount)}</span>
            </div>
          )}
          <div className="summary-row total">
            <span>Total</span>
            <strong>{formatMoney(order.total)}</strong>
          </div>
          {order.payment && (
            <p className="small">
              {order.payment.method} · <StatusBadge kind="payment" status={order.payment.status} />
            </p>
          )}

          {canPay && (
            <>
              <button className="btn btn-lg btn-block" disabled={busy} onClick={() => pay('aprobado')}>
                Pagar {formatMoney(order.total)}
              </button>
              {order.payment?.method === 'simulado' && (
                <button className="btn btn-ghost btn-sm btn-block" disabled={busy} onClick={() => pay('rechazado')}>
                  Simular pago rechazado
                </button>
              )}
            </>
          )}
          {order.status === 'pendiente' && (
            <button className="btn btn-danger btn-sm btn-block" disabled={busy} onClick={cancel}>
              Cancelar pedido
            </button>
          )}
        </aside>
      </div>
    </>
  )
}

function ReviewForm({ productId, onDone }) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [msg, setMsg] = useState({})
  const [sent, setSent] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    try {
      await api.post('/reviews', { product_id: productId, rating, comment })
      setSent(true)
      setMsg({ type: 'success', text: 'Gracias. Tu reseña se publicará cuando sea aprobada.' })
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <Alert type={msg.type}>{msg.text}</Alert>
      {!sent && (
        <>
          <div className="stars" role="radiogroup" aria-label="Calificación">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)} aria-label={`${n} estrellas`}>
                ★
              </button>
            ))}
          </div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Cuéntanos tu experiencia (opcional)" />
          <div className="row">
            <button className="btn btn-sm">Enviar reseña</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </form>
  )
}
