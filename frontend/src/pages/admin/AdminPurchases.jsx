import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'
import { formatMoney } from '../../utils/format'
import { PURCHASE_DOC_TYPES } from '../../utils/purchase'

export default function AdminPurchases() {
  const [filters, setFilters] = useState({ q: '', from: '', to: '' })
  const [searchParams] = useSearchParams()
  const supplier = searchParams.get('supplier')
  const [applied, setApplied] = useState(supplier ? { supplier_id: supplier } : {})
  const [page, setPage] = useState(1)
  const { data, loading, error } = useApi('/admin/purchases', { ...applied, page })

  const totals = (data?.data ?? []).filter((p) => p.status === 'registrada')

  return (
    <>
      <div className="section-head">
        <h1>Facturas de compra</h1>
        <Link to="/admin/compras/nueva" className="btn">
          + Registrar compra
        </Link>
      </div>
      <p className="muted small">Al registrar una compra sube el stock de los productos y se actualiza su costo promedio.</p>

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault()
          setApplied(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)))
          setPage(1)
        }}
      >
        <input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="Proveedor, RUC o número" />
        <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} aria-label="Desde" />
        <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} aria-label="Hasta" />
        <button className="btn btn-ghost btn-sm">Filtrar</button>
      </form>

      <Alert>{error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Comprobante</th>
                <th>Proveedor</th>
                <th className="num">Base imponible</th>
                <th className="num">IGV</th>
                <th className="num">Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {data?.data.map((p) => (
                <tr key={p.id} className={p.status === 'anulada' ? 'row-muted' : ''}>
                  <td>{p.issue_date}</td>
                  <td>
                    <Link to={`/admin/compras/${p.id}`}>
                      {PURCHASE_DOC_TYPES[p.document_type]} {p.code}
                    </Link>
                  </td>
                  <td>
                    {p.supplier?.name}
                    <div className="muted small">RUC {p.supplier?.ruc}</div>
                  </td>
                  <td className="num">{formatMoney(p.subtotal)}</td>
                  <td className="num">{formatMoney(p.tax_total)}</td>
                  <td className="num">
                    <strong>{formatMoney(p.total)}</strong>
                  </td>
                  <td>
                    <span className={`badge ${p.status === 'anulada' ? 'badge-cancelado' : 'badge-entregado'}`}>{p.status}</span>
                  </td>
                </tr>
              ))}
              {data?.data.length === 0 && (
                <tr>
                  <td colSpan="7" className="muted">
                    Aún no hay compras registradas.
                  </td>
                </tr>
              )}
            </tbody>
            {totals.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan="3">Total de la página (sin anuladas)</td>
                  <td className="num">{formatMoney(totals.reduce((s, p) => s + p.subtotal, 0))}</td>
                  <td className="num">{formatMoney(totals.reduce((s, p) => s + p.tax_total, 0))}</td>
                  <td className="num">
                    <strong>{formatMoney(totals.reduce((s, p) => s + p.total, 0))}</strong>
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  )
}
