import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney } from '../../utils/format'
import { PURCHASE_DOC_TYPES } from '../../utils/purchase'

export default function AdminPurchaseDetail() {
  const { id } = useParams()
  const location = useLocation()
  const { data: p, setData, loading, error } = useApi(`/admin/purchases/${id}`)
  const [msg, setMsg] = useState(location.state?.created ? { type: 'success', text: 'Compra registrada. El stock ya fue actualizado.' } : {})
  const [busy, setBusy] = useState(false)

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!p) return null

  const voidPurchase = async () => {
    if (!confirm('¿Anular esta compra? Se retirará del stock lo que ingresó.')) return
    setBusy(true)
    try {
      const { data } = await api.post(`/admin/purchases/${p.id}/void`)
      setData(data)
      setMsg({ type: 'success', text: 'Compra anulada y stock revertido.' })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Link to="/admin/compras" className="small">
        ← Facturas de compra
      </Link>
      <div className="section-head">
        <h1>
          {PURCHASE_DOC_TYPES[p.document_type]} {p.code}
        </h1>
        <span className={`badge ${p.status === 'anulada' ? 'badge-cancelado' : 'badge-entregado'}`}>{p.status}</span>
      </div>
      <Alert type={msg.type}>{msg.text}</Alert>

      <div className="two-cols">
        <div className="card">
          <h3>Proveedor</h3>
          <p className="address-block">
            <strong>{p.supplier?.name}</strong>
            <span>RUC {p.supplier?.ruc}</span>
            {p.supplier?.address && <span>{p.supplier.address}</span>}
          </p>
        </div>
        <div className="card">
          <h3>Datos</h3>
          <p className="address-block">
            <span>Fecha de emisión: {p.issue_date}</span>
            <span>Registrada: {formatDate(p.created_at)}</span>
            <span>Por: {p.registered_by ?? '—'}</span>
            {p.notes && <span className="muted">{p.notes}</span>}
          </p>
        </div>
      </div>

      <div className="card table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Cant.</th>
              <th className="num">Valor unit.</th>
              <th className="num">Desc.</th>
              <th className="num">Impuesto</th>
              <th className="num">Subtotal</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {p.items.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.description}
                  <div className="muted small">{i.sku}</div>
                </td>
                <td className="num">{i.quantity}</td>
                <td className="num">{formatMoney(i.unit_cost)}</td>
                <td className="num">{i.discount_percent > 0 ? `${i.discount_percent}%` : '—'}</td>
                <td className="num">{i.tax_rate > 0 ? `IGV ${i.tax_rate}%` : 'Exonerado'}</td>
                <td className="num">{formatMoney(i.subtotal)}</td>
                <td className="num">{formatMoney(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="purchase-totals purchase-totals-right">
          <div className="summary-row">
            <span>Descuentos</span>
            <span>-{formatMoney(p.discount_total)}</span>
          </div>
          <div className="summary-row">
            <span>Base imponible</span>
            <span>{formatMoney(p.subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>IGV</span>
            <span>{formatMoney(p.tax_total)}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <strong>{formatMoney(p.total)}</strong>
          </div>
        </div>
      </div>

      {p.status !== 'anulada' && (
        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={voidPurchase}>
          Anular compra
        </button>
      )}
    </>
  )
}
