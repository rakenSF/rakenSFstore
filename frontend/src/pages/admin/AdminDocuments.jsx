import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney } from '../../utils/format'

const monthStart = () => new Date().toISOString().slice(0, 8) + '01'
const today = () => new Date().toISOString().slice(0, 10)

/** Registro de ventas: boletas y facturas emitidas (web y tienda). */
export default function AdminDocuments() {
  const [filters, setFilters] = useState({ q: '', type: '', channel: '', from: monthStart(), to: today() })
  const [applied, setApplied] = useState({ from: monthStart(), to: today() })
  const [page, setPage] = useState(1)
  const { data, loading, error } = useApi('/admin/documents', { ...applied, page })
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value })

  return (
    <>
      <h1>Comprobantes de venta</h1>
      <p className="muted small">
        Boletas y facturas emitidas automáticamente al pagarse un pedido web o al cobrar en caja. Estado SUNAT: pendiente de integración.
      </p>

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault()
          setApplied(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)))
          setPage(1)
        }}
      >
        <input value={filters.q} onChange={set('q')} placeholder="B001-12, cliente o DNI/RUC" />
        <select value={filters.type} onChange={set('type')} aria-label="Tipo">
          <option value="">Boletas y facturas</option>
          <option value="boleta">Boletas</option>
          <option value="factura">Facturas</option>
        </select>
        <select value={filters.channel} onChange={set('channel')} aria-label="Canal">
          <option value="">Web y tienda</option>
          <option value="web">Web</option>
          <option value="tienda">Tienda física</option>
        </select>
        <input type="date" value={filters.from} onChange={set('from')} aria-label="Desde" />
        <input type="date" value={filters.to} onChange={set('to')} aria-label="Hasta" />
        <button className="btn btn-ghost btn-sm">Filtrar</button>
      </form>

      <Alert>{error}</Alert>
      {loading || !data ? (
        <Loader />
      ) : (
        <>
          <div className="kpis">
            <div className="kpi">
              <span>Comprobantes</span>
              <strong>{data.summary.count}</strong>
            </div>
            <div className="kpi">
              <span>Valor de venta</span>
              <strong>{formatMoney(data.summary.subtotal)}</strong>
            </div>
            <div className="kpi">
              <span>IGV</span>
              <strong>{formatMoney(data.summary.igv)}</strong>
            </div>
            <div className="kpi">
              <span>Total</span>
              <strong>{formatMoney(data.summary.total)}</strong>
            </div>
          </div>
          <div className="table-wrap card">
            <table className="table">
              <thead>
                <tr>
                  <th>Comprobante</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Canal</th>
                  <th className="num">Valor venta</th>
                  <th className="num">IGV</th>
                  <th className="num">Total</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((d) => (
                  <tr key={d.id} className={d.status === 'anulado' ? 'row-muted' : ''}>
                    <td>
                      <Link to={`/comprobante/${d.id}`}>
                        {d.type === 'factura' ? 'Factura' : 'Boleta'} {d.code}
                      </Link>
                    </td>
                    <td className="small">{formatDate(d.issued_at)}</td>
                    <td>
                      {d.customer_name ?? 'Cliente varios'}
                      {d.customer_doc_number && (
                        <div className="muted small">
                          {d.customer_doc_type} {d.customer_doc_number}
                        </div>
                      )}
                    </td>
                    <td>{d.order?.channel === 'tienda' ? 'Tienda' : 'Web'}</td>
                    <td className="num">{formatMoney(d.subtotal)}</td>
                    <td className="num">{formatMoney(d.igv)}</td>
                    <td className="num">
                      <strong>{formatMoney(d.total)}</strong>
                    </td>
                    <td>
                      <span className={`badge ${d.status === 'anulado' ? 'badge-cancelado' : 'badge-entregado'}`}>{d.status}</span>
                    </td>
                  </tr>
                ))}
                {data.data.length === 0 && (
                  <tr>
                    <td colSpan="8" className="muted">
                      No hay comprobantes en este período.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onChange={setPage} />
        </>
      )}
    </>
  )
}
