import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import Pagination from '../components/Pagination'
import StatusBadge from '../components/StatusBadge'
import useApi from '../hooks/useApi'
import { formatDate, formatMoney } from '../utils/format'

export default function Orders() {
  const [page, setPage] = useState(1)
  const { data, loading, error } = useApi('/orders', { page })

  if (loading) return <Loader />

  return (
    <>
      <h1>Mis pedidos</h1>
      <Alert>{error}</Alert>
      {data?.data.length === 0 ? (
        <div className="empty">
          <p>Aún no tienes pedidos.</p>
          <Link to="/catalogo" className="btn">
            Empezar a comprar
          </Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Productos</th>
                <th>Total</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.data.map((o) => (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>{formatDate(o.created_at)}</td>
                  <td>{o.items_count}</td>
                  <td>{formatMoney(o.total)}</td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td>
                    <Link to={`/mis-pedidos/${o.id}`}>Ver detalle</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  )
}
