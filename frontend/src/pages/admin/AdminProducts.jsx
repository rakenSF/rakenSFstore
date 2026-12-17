import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'
import { formatMoney } from '../../utils/format'

export default function AdminProducts() {
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState({ page: 1 })
  const categories = useApi('/admin/categories')
  const { data, loading, error } = useApi('/admin/products', filters)

  const setFilter = (k, v) => setFilters({ ...filters, [k]: v === '' ? undefined : v, page: 1 })

  return (
    <>
      <div className="section-head">
        <h1>Productos</h1>
        <Link to="/admin/productos/nuevo" className="btn">
          + Nuevo producto
        </Link>
      </div>
      <div className="toolbar">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setFilter('q', q)
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o SKU" />
        </form>
        <select onChange={(e) => setFilter('category_id', e.target.value)} defaultValue="">
          <option value="">Todas las categorías</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select onChange={(e) => setFilter('active', e.target.value)} defaultValue="">
          <option value="">Activos e inactivos</option>
          <option value="1">Solo activos</option>
          <option value="0">Solo inactivos</option>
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
                <th />
                <th>Producto</th>
                <th>Categoría</th>
                <th>Desde</th>
                <th>Stock</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.data.map((p) => (
                <tr key={p.id}>
                  <td>{p.image ? <img className="thumb" src={p.image} alt="" /> : <div className="thumb img-placeholder" />}</td>
                  <td>
                    {p.name}
                    <div className="muted small">{p.brand?.name}</div>
                  </td>
                  <td>{p.category?.name}</td>
                  <td>{p.min_price != null ? formatMoney(p.min_price) : '—'}</td>
                  <td className={p.total_stock === 0 ? 'text-danger' : ''}>{p.total_stock ?? 0}</td>
                  <td>{p.active ? <span className="badge badge-pagado">Activo</span> : <span className="badge badge-cancelado">Inactivo</span>}</td>
                  <td>
                    <Link to={`/admin/productos/${p.id}`}>Editar</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={(page) => setFilters({ ...filters, page })} />
    </>
  )
}
