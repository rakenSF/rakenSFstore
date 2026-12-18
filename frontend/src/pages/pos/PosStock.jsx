import { useState } from 'react'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import ProductImage from '../../components/ProductImage'
import useApi from '../../hooks/useApi'
import { formatMoney } from '../../utils/format'

/** Consulta rápida de precio y stock para atender al cliente. */
export default function PosStock() {
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const { data, loading, error } = useApi('/pos/products', { q: query || undefined, per_page: 60 })

  return (
    <>
      <h1>Consultar stock</h1>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault()
          setQuery(q.trim())
        }}
      >
        <input className="grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, marca o SKU" autoFocus />
        <button className="btn btn-sm">Buscar</button>
      </form>
      <Alert>{error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th />
                <th>Producto</th>
                <th>SKU</th>
                <th className="num">Precio</th>
                <th className="num">Stock</th>
              </tr>
            </thead>
            <tbody>
              {data?.data.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="cart-thumb stock-thumb">
                      <ProductImage src={v.product.image} alt="" category={v.product.category} size="sm" />
                    </span>
                  </td>
                  <td>
                    {v.product.name} {v.name && <span className="muted">({v.name})</span>}
                    <div className="muted small">{v.product.brand}</div>
                  </td>
                  <td className="small">{v.sku}</td>
                  <td className="num">{formatMoney(v.price)}</td>
                  <td className={`num ${v.stock === 0 ? 'text-danger' : v.stock <= 5 ? 'text-warning' : ''}`}>
                    <strong>{v.stock}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
