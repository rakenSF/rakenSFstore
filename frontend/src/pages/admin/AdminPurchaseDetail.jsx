import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Icon from '../../components/Icon'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney } from '../../utils/format'
import { PURCHASE_DOC_TYPES } from '../../utils/purchase'

const longDate = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })
const issueDate = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number)
  return longDate.format(new Date(y, m - 1, d))
}

/** Detalle de una factura de compra, al estilo de la factura de proveedor de Odoo. */
export default function AdminPurchaseDetail() {
  const { id } = useParams()
  const location = useLocation()
  const { data: p, setData, loading, error } = useApi(`/admin/purchases/${id}`)
  const [msg, setMsg] = useState(location.state?.created ? { type: 'success', text: 'Compra registrada. El stock y el costo promedio ya se actualizaron.' } : {})
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('lines')

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>
  if (!p) return null

  const voided = p.status === 'anulada'
  const units = p.items.reduce((n, i) => n + i.quantity, 0)

  const voidPurchase = async () => {
    if (!window.confirm(`¿Anular la compra ${p.code}? Se retirarán del stock las ${units} unidades que ingresaron.`)) return
    setBusy(true)
    try {
      const { data } = await api.post(`/admin/purchases/${p.id}/void`)
      setData(data)
      setMsg({ type: 'success', text: 'Compra anulada. Se retiró del stock lo que había ingresado.' })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb pb-view">
      <div className="pb-control">
        <div className="pb-control-left">
          <nav className="pb-crumbs" aria-label="Ruta">
            <Link to="/admin/compras">Facturas de compra</Link>
            <Icon name="chevronRight" size={14} />
            <span>{p.code}</span>
          </nav>
          <div className="pb-buttons">
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              <Icon name="receipt" size={18} /> Imprimir
            </button>
            <Link to="/admin/compras/nueva" className="btn btn-ghost">
              <Icon name="plus" size={18} /> Registrar otra
            </Link>
            {!voided && (
              <button type="button" className="btn btn-ghost pb-danger" disabled={busy} onClick={voidPurchase}>
                <Icon name="close" size={18} /> {busy ? 'Anulando…' : 'Anular'}
              </button>
            )}
          </div>
        </div>
        <ol className="pb-status" aria-label="Estado">
          <li>Borrador</li>
          <li className={voided ? '' : 'is-current'}>Registrada</li>
          {voided && <li className="is-current is-void">Anulada</li>}
        </ol>
      </div>

      <Alert type={msg.type}>{msg.text}</Alert>

      <div className={`pb-sheet${voided ? ' is-void' : ''}`}>
        {voided && <span className="pb-ribbon">Anulada</span>}
        <div className="pb-title">
          <span>{PURCHASE_DOC_TYPES[p.document_type] ?? 'Comprobante'} de proveedor</span>
          <h1>{p.code}</h1>
        </div>

        <div className="pb-fields pb-fields-view">
          <div className="pb-col">
            <div className="pb-field">
              <span className="pb-label">Proveedor</span>
              <div className="pb-value">
                <strong>{p.supplier?.name}</strong>
                <span>RUC {p.supplier?.ruc}</span>
                {p.supplier?.address && <span>{p.supplier.address}</span>}
              </div>
            </div>
            <div className="pb-field">
              <span className="pb-label">Tipo</span>
              <div className="pb-value">{PURCHASE_DOC_TYPES[p.document_type]}</div>
            </div>
          </div>
          <div className="pb-col">
            <div className="pb-field">
              <span className="pb-label">Fecha de emisión</span>
              <div className="pb-value">{issueDate(p.issue_date)}</div>
            </div>
            <div className="pb-field">
              <span className="pb-label">Registrada</span>
              <div className="pb-value">
                {formatDate(p.created_at)}
                <span>por {p.registered_by ?? '—'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pb-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'lines'} className={tab === 'lines' ? 'active' : ''} onClick={() => setTab('lines')}>
            Productos <span className="pb-count">{p.items.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'active' : ''} onClick={() => setTab('notes')}>
            Otra información
          </button>
        </div>

        {tab === 'lines' ? (
          <div className="pb-lines-wrap">
            <table className="pb-lines pb-lines-view">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Precio unit.</th>
                  <th className="num">Desc.</th>
                  <th>Impuesto</th>
                  <th className="num">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {p.items.map((i) => (
                  <tr key={i.id}>
                    <td className="pb-product" data-label="Producto">
                      <strong>{i.description}</strong>
                      <span className="pb-meta">
                        {i.sku && <span className="pb-sku">{i.sku}</span>}
                        {i.variant_id && (
                          <Link to={`/admin/kardex?variant_id=${i.variant_id}`} className="pb-kardex-link">
                            <Icon name="list" size={13} /> Ver kardex
                          </Link>
                        )}
                      </span>
                    </td>
                    <td className="num" data-label="Cantidad">
                      <strong>{i.quantity}</strong>
                    </td>
                    <td className="num" data-label="Precio unit.">
                      {formatMoney(i.unit_cost)}
                    </td>
                    <td className="num" data-label="Descuento">
                      {i.discount_percent > 0 ? `${i.discount_percent}%` : '—'}
                    </td>
                    <td data-label="Impuesto">
                      <span className={`pb-tax${i.tax_rate > 0 ? '' : ' is-exempt'}`}>{i.tax_rate > 0 ? `IGV ${i.tax_rate}%` : 'Exonerado'}</span>
                    </td>
                    <td className="num pb-subtotal" data-label="Subtotal">
                      {formatMoney(i.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pb-notes-view">{p.notes ? <p>{p.notes}</p> : <p className="muted">Sin notas.</p>}</div>
        )}

        <div className="pb-foot">
          <div className={`pb-impact${voided ? ' is-void' : ''}`}>
            <Icon name={voided ? 'alert' : 'box'} size={20} />
            <div>
              <strong>{voided ? 'Compra anulada' : 'Efecto en el inventario'}</strong>
              <span>
                {voided
                  ? `Se retiraron del stock las ${units} unidades que había ingresado esta compra.`
                  : `Ingresaron ${units} unidades de ${p.items.length} ${p.items.length === 1 ? 'producto' : 'productos'} y se actualizó su costo promedio.`}
              </span>
            </div>
          </div>
          <dl className="pb-totals">
            {p.discount_total > 0 && (
              <div>
                <dt>Descuentos</dt>
                <dd>-{formatMoney(p.discount_total)}</dd>
              </div>
            )}
            <div>
              <dt>Base imponible</dt>
              <dd>{formatMoney(p.subtotal)}</dd>
            </div>
            <div>
              <dt>IGV</dt>
              <dd>{formatMoney(p.tax_total)}</dd>
            </div>
            <div className="pb-total">
              <dt>Total</dt>
              <dd>{formatMoney(p.total)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  )
}
