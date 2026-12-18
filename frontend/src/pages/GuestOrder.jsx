import { Link, useParams, useSearchParams } from 'react-router-dom'
import Alert from '../components/Alert'
import Icon from '../components/Icon'
import Loader from '../components/Loader'
import PaymentPanel from '../components/PaymentPanel'
import StatusBadge from '../components/StatusBadge'
import useApi from '../hooks/useApi'
import { addressLines } from '../utils/address'
import { formatDate, formatMoney } from '../utils/format'

/** Pedido hecho sin cuenta: se abre con el enlace que recibió el comprador (incluye su código de acceso). */
export default function GuestOrder() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const { data: order, setData, loading, error } = useApi(token ? `/guest/orders/${id}` : null, { token })
  const options = useApi('/checkout/options')

  if (!token) return <Alert>Este enlace no es válido. Usa el enlace completo que recibiste al comprar.</Alert>
  if (loading) return <Loader />
  if (error) return <Alert>No encontramos el pedido. Revisa que el enlace esté completo.</Alert>
  if (!order) return null

  const method = options.data?.payment_methods.find((m) => m.key === order.payment?.method)
  const canPay = order.status === 'pendiente' && ['pendiente', 'rechazado'].includes(order.payment?.status)
  const inVerification = method?.type === 'manual' && order.payment?.reference && order.status === 'pendiente'

  return (
    <div className="guest-order">
      <div className="section-head">
        <div>
          <h1>Pedido #{order.id}</h1>
          <p className="muted small">
            Realizado el {formatDate(order.created_at)} · {order.customer?.email}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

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
                      {i.quantity} × {formatMoney(i.unit_price)}
                    </div>
                  </div>
                  <strong>{formatMoney(i.line_total)}</strong>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3>Envío</h3>
            <p className="address-block">
              {addressLines(order.shipping_address).map((line) => (
                <span key={line}>{line}</span>
              ))}
            </p>
            {order.shipment && (
              <p className="small">
                Estado: <StatusBadge kind="shipment" status={order.shipment.status} />
                {order.shipment.tracking && ` · Seguimiento: ${order.shipment.tracking}`}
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
              <span>Descuento</span>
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
              {order.payment.method_label} · <StatusBadge kind="payment" status={order.payment.status} />
            </p>
          )}
          {order.document && (
            <p className="small">
              <Link to={`/comprobante-pedido/${order.document.id}?token=${encodeURIComponent(token)}`}>
                <Icon name="receipt" size={14} /> Ver {order.document.type === 'factura' ? 'factura' : 'boleta'} {order.document.code}
              </Link>
            </p>
          )}
          {inVerification && <Alert type="success">Recibimos tu código de operación. Estamos verificando tu pago.</Alert>}
          {canPay && <PaymentPanel order={order} method={method} guestToken={token} onDone={(updated) => setData(updated)} />}
        </aside>
      </div>
    </div>
  )
}
