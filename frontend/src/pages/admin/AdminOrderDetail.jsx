import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import StatusBadge from '../../components/StatusBadge'
import useApi from '../../hooks/useApi'
import { addressLines } from '../../utils/address'
import { formatDate, formatMoney, ORDER_STATUS_LABELS, SHIPMENT_STATUS_LABELS } from '../../utils/format'

export default function AdminOrderDetail() {
  const { id } = useParams()
  const { data: order, setData, loading, error } = useApi(`/admin/orders/${id}`)
  const [msg, setMsg] = useState({})
  const [busy, setBusy] = useState(false)
  const [shipment, setShipment] = useState({ carrier: '', tracking: '', status: 'pendiente' })

  useEffect(() => {
    if (order?.shipment) {
      setShipment({ carrier: order.shipment.carrier ?? '', tracking: order.shipment.tracking ?? '', status: order.shipment.status })
    }
  }, [order?.shipment])

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!order) return null

  const run = async (fn, ok) => {
    setBusy(true)
    setMsg({})
    try {
      const { data } = await fn()
      setData(data)
      setMsg({ type: 'success', text: ok })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const changeStatus = (status) => {
    const warn = status === 'cancelado' ? ' Se devolverá el stock y se reembolsará el pago si existe.' : ''
    if (!confirm(`¿Cambiar el pedido a «${ORDER_STATUS_LABELS[status]}»?${warn}`)) return
    run(() => api.patch(`/admin/orders/${order.id}/status`, { status }), 'Estado actualizado.')
  }

  const saveShipment = (e) => {
    e.preventDefault()
    run(() => api.patch(`/admin/orders/${order.id}/shipment`, shipment), 'Envío actualizado.')
  }

  return (
    <>
      <Link to="/admin/pedidos" className="small">
        ← Pedidos
      </Link>
      <div className="section-head">
        <h1>Pedido #{order.id}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="muted small">
        {formatDate(order.created_at)} ·{' '}
        {order.channel === 'tienda'
          ? `Venta en tienda · Vendedor: ${order.seller?.name ?? '—'}`
          : order.user
            ? `${order.user.name} (${order.user.email})`
            : `Invitado: ${order.customer?.name} · ${order.customer?.email} · ${order.customer?.phone}`}
        {order.document && (
          <>
            {' · '}
            <Link to={`/comprobante/${order.document.id}`}>
              {order.document.type === 'factura' ? 'Factura' : 'Boleta'} {order.document.code}
            </Link>
          </>
        )}
      </p>
      <Alert type={msg.type}>{msg.text}</Alert>

      {order.status === 'pendiente' && order.payment?.type === 'manual' && (
        <div className="card verify-card">
          <h3>Verificar pago con {order.payment.method_label}</h3>
          {order.payment.reference ? (
            <>
              <p>
                El cliente informó el código de operación <strong>{order.payment.reference}</strong> por{' '}
                <strong>{formatMoney(order.total)}</strong>. Revisa tu app o cuenta bancaria y confírmalo.
              </p>
              <div className="row">
                <button className="btn btn-sm" disabled={busy} onClick={() => changeStatus('pagado')}>
                  Confirmar pago
                </button>
                <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => changeStatus('cancelado')}>
                  Rechazar y cancelar pedido
                </button>
              </div>
            </>
          ) : (
            <p className="muted">El cliente aún no envía su código de operación.</p>
          )}
        </div>
      )}

      <div className="card">
        <h3>Cambiar estado</h3>
        {order.allowed_transitions.length === 0 ? (
          <p className="muted">Este pedido está cerrado.</p>
        ) : (
          <div className="row">
            {order.allowed_transitions.map((s) => (
              <button key={s} className={`btn btn-sm ${['cancelado', 'reembolsado'].includes(s) ? 'btn-danger' : ''}`} disabled={busy} onClick={() => changeStatus(s)}>
                → {ORDER_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="two-cols">
        <div className="card">
          <h3>Productos</h3>
          <ul className="order-items">
            {order.items.map((i) => (
              <li key={i.id}>
                <div className="grow">
                  {i.product_name}
                  <div className="muted small">
                    {i.quantity} × {formatMoney(i.unit_price)} · {i.sku}
                  </div>
                </div>
                <strong>{formatMoney(i.line_total)}</strong>
              </li>
            ))}
          </ul>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatMoney(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="summary-row">
              <span>Descuento {order.coupon && `(${order.coupon})`}</span>
              <span>−{formatMoney(order.discount)}</span>
            </div>
          )}
          <div className="summary-row">
            <span>Envío</span>
            <span>{formatMoney(order.shipping_cost)}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <strong>{formatMoney(order.total)}</strong>
          </div>
          {order.payment && (
            <p className="small">
              Pago: {order.payment.method_label ?? order.payment.method} · <StatusBadge kind="payment" status={order.payment.status} />
              {order.payment.transaction_id && <span className="muted"> · {order.payment.transaction_id}</span>}
              {order.payment.reference && <span className="muted"> · Operación {order.payment.reference}</span>}
            </p>
          )}
        </div>

        {order.channel !== 'tienda' && (
        <div className="card">
          <h3>Envío</h3>
          <p className="address-block">
            {addressLines(order.shipping_address).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
          <form className="form" onSubmit={saveShipment}>
            <label className="field">
              <span>Transportista</span>
              <input value={shipment.carrier} onChange={(e) => setShipment({ ...shipment, carrier: e.target.value })} />
            </label>
            <label className="field">
              <span>N° de seguimiento</span>
              <input value={shipment.tracking} onChange={(e) => setShipment({ ...shipment, tracking: e.target.value })} />
            </label>
            <label className="field">
              <span>Estado del envío</span>
              <select value={shipment.status} onChange={(e) => setShipment({ ...shipment, status: e.target.value })}>
                {Object.entries(SHIPMENT_STATUS_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-sm" disabled={busy}>
              Guardar envío
            </button>
          </form>
        </div>
        )}
      </div>
    </>
  )
}
