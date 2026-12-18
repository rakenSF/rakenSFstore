import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import useApi from '../hooks/useApi'
import { formatDate, formatMoney } from '../utils/format'
import { readGuestToken } from '../utils/guestOrders'

/** Comprobante de venta (boleta/factura) listo para imprimir. */
export default function DocumentView() {
  const { id } = useParams()
  const navigate = useNavigate()
  // Comprobante de una compra como invitado: se abre con el código de acceso del pedido.
  const [token] = useState(readGuestToken)
  const { data, loading, error } = useApi(token ? `/guest/documents/${id}` : `/documents/${id}`, undefined, token ? { 'X-Guest-Token': token } : undefined)

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!data) return null

  const { document: d, company } = data
  const title = d.type === 'factura' ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA'
  const payment = d.order?.payment

  return (
    <div className="document-page">
      <div className="document-actions no-print">
        <button type="button" className="btn" onClick={() => window.print()}>
          Imprimir / Guardar PDF
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>
          Volver
        </button>
      </div>

      <article className="document">
        <header className="document-header">
          <div>
            <h2>{company.trade_name}</h2>
            <p>{company.name}</p>
            <p>{company.address}</p>
            <p>Tel. {company.phone}</p>
          </div>
          <div className="document-box">
            <strong>RUC {company.ruc}</strong>
            <span>{title}</span>
            <strong>{d.code}</strong>
          </div>
        </header>

        {d.status === 'anulado' && <p className="document-void">ANULADO</p>}

        <section className="document-customer">
          <p>
            <strong>Fecha de emisión:</strong> {formatDate(d.issued_at)}
          </p>
          <p>
            <strong>{d.type === 'factura' ? 'Razón social' : 'Cliente'}:</strong> {d.customer_name ?? 'Cliente varios'}
          </p>
          {d.customer_doc_number && (
            <p>
              <strong>{d.customer_doc_type ?? 'Doc.'}:</strong> {d.customer_doc_number}
            </p>
          )}
          {d.customer_address && (
            <p>
              <strong>Dirección:</strong> {d.customer_address}
            </p>
          )}
          {d.order?.seller && (
            <p>
              <strong>Vendedor:</strong> {d.order.seller}
            </p>
          )}
        </section>

        <table className="document-table">
          <thead>
            <tr>
              <th>Cant.</th>
              <th>Descripción</th>
              <th className="num">P. unit.</th>
              <th className="num">Importe</th>
            </tr>
          </thead>
          <tbody>
            {d.order?.items.map((i) => (
              <tr key={i.id}>
                <td>{i.quantity}</td>
                <td>
                  {i.product_name}
                  <div className="muted small">{i.sku}</div>
                </td>
                <td className="num">{formatMoney(i.unit_price)}</td>
                <td className="num">{formatMoney(i.line_total)}</td>
              </tr>
            ))}
            {d.order?.shipping_cost > 0 && (
              <tr>
                <td>1</td>
                <td>Servicio de envío</td>
                <td className="num">{formatMoney(d.order.shipping_cost)}</td>
                <td className="num">{formatMoney(d.order.shipping_cost)}</td>
              </tr>
            )}
            {d.order?.discount > 0 && (
              <tr>
                <td />
                <td>Descuento</td>
                <td />
                <td className="num">-{formatMoney(d.order.discount)}</td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="document-totals">
          <div>
            <span>Op. gravada</span>
            <span>{formatMoney(d.subtotal)}</span>
          </div>
          <div>
            <span>IGV (18%)</span>
            <span>{formatMoney(d.igv)}</span>
          </div>
          <div className="document-total">
            <span>Importe total</span>
            <span>{formatMoney(d.total)}</span>
          </div>
        </div>

        {payment && (
          <p className="small">
            Forma de pago: {payment.method_label}
            {payment.received_amount != null && ` · Recibido ${formatMoney(payment.received_amount)} · Vuelto ${formatMoney(payment.change)}`}
            {payment.reference && ` · Operación ${payment.reference}`}
          </p>
        )}
        <p className="small muted document-foot">
          Representación impresa del comprobante. Estado SUNAT: {d.sunat_status ?? 'pendiente'}.
        </p>
      </article>
    </div>
  )
}
