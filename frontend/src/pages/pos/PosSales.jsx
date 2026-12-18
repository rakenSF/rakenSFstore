import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import { useAuth } from '../../context/AuthContext'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney } from '../../utils/format'

const today = () => new Date().toISOString().slice(0, 10)

/** Ventas en tienda con el cuadre de caja por medio de pago. */
export default function PosSales() {
  const { isAdmin } = useAuth()
  const [range, setRange] = useState({ from: today(), to: today() })
  const [page, setPage] = useState(1)
  const { data, loading, error } = useApi('/pos/sales', { ...range, page })

  return (
    <>
      <div className="section-head">
        <h1>{isAdmin ? 'Ventas en tienda' : 'Mis ventas'}</h1>
        <div className="row">
          <input type="date" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} aria-label="Desde" />
          <input type="date" value={range.to} min={range.from} max={today()} onChange={(e) => setRange({ ...range, to: e.target.value })} aria-label="Hasta" />
        </div>
      </div>
      <Alert>{error}</Alert>
      {loading || !data ? (
        <Loader />
      ) : (
        <>
          <div className="kpis">
            <div className="kpi">
              <span>Ventas</span>
              <strong>{data.summary.count}</strong>
            </div>
            <div className="kpi">
              <span>Total vendido</span>
              <strong>{formatMoney(data.summary.total)}</strong>
            </div>
            {data.summary.by_method.map((m) => (
              <div key={m.method} className="kpi">
                <span>
                  {m.label} ({m.count})
                </span>
                <strong>{formatMoney(m.total)}</strong>
              </div>
            ))}
          </div>

          <div className="table-wrap card">
            <table className="table">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Comprobante</th>
                  <th>Productos</th>
                  {isAdmin && <th>Vendedor</th>}
                  <th>Pago</th>
                  <th className="num">Total</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((o) => (
                  <tr key={o.id} className={o.status === 'cancelado' ? 'row-muted' : ''}>
                    <td className="small nowrap">{formatDate(o.created_at)}</td>
                    <td>{o.document ? <Link to={`/comprobante/${o.document.id}`}>{o.document.code}</Link> : '—'}</td>
                    <td className="small">{o.items.map((i) => `${i.quantity}× ${i.product_name}`).join(', ')}</td>
                    {isAdmin && <td className="small">{o.seller?.name}</td>}
                    <td className="small">{o.payment?.method_label}</td>
                    <td className="num">
                      <strong>{formatMoney(o.total)}</strong>
                    </td>
                    <td>
                      {isAdmin ? (
                        <Link to={`/admin/pedidos/${o.id}`}>
                          <StatusBadge status={o.status} />
                        </Link>
                      ) : (
                        <StatusBadge status={o.status} />
                      )}
                    </td>
                  </tr>
                ))}
                {data.data.length === 0 && (
                  <tr>
                    <td colSpan="7" className="muted">
                      No hay ventas en este período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onChange={setPage} />
          {isAdmin && <p className="small muted">Para anular una venta, ábrela y cámbiala a «Cancelado»: el stock vuelve y el comprobante queda anulado.</p>}
        </>
      )}
    </>
  )
}
