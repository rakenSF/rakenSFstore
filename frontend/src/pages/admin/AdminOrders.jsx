import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney, ORDER_STATUS_LABELS } from '../../utils/format'

export default function AdminOrders() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const { data, loading, error } = useApi('/admin/orders', { status: status || undefined, q: query || undefined, page })

  return (
    <>
      <h1>Pedidos</h1>
      <div className="toolbar">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(q)
            setPage(1)
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="N° de pedido, email o nombre" />
        </form>
        <select
          value={status}
          onChange={(e) => {
            setSearchParams(e.target.value ? { status: e.target.value } : {})
            setPage(1)
          }}
        >
          <option value="">Todos los estados</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <Alert>{error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Cliente</th>
                <th>Fecha</th>
                <th>Total</th>
                <th>Pago</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.data.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>
                    {o.channel === 'tienda' ? (
                      <>
                        <span className="badge badge-en_transito">Tienda</span>
                        <div className="muted small">Vendedor: {o.seller?.name}</div>
                      </>
                    ) : (
                      <>
                        {o.user?.name ?? o.customer?.name}
                        {!o.user && <span className="badge badge-pendiente guest-badge">Invitado</span>}
                        <div className="muted small">{o.user?.email ?? o.customer?.email}</div>
                      </>
                    )}
                  </td>
                  <td>{formatDate(o.created_at)}</td>
                  <td>{formatMoney(o.total)}</td>
                  <td>{o.payment && <StatusBadge kind="payment" status={o.payment.status} />}</td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td>
                    <Link to={`/admin/pedidos/${o.id}`}>Gestionar</Link>
                  </td>
                </tr>
              ))}
              {data?.data.length === 0 && (
                <tr>
                  <td colSpan="7" className="muted">
                    No hay pedidos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  )
}
