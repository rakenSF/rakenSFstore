import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'

export default function AdminInventory() {
  const [searchParams, setSearchParams] = useSearchParams()
  const lowStock = searchParams.get('low_stock') ?? ''
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [msg, setMsg] = useState({})

  const { data, setData, loading, error } = useApi('/admin/inventory', { q: query || undefined, low_stock: lowStock || undefined, page })

  const saveStock = async (variant, value) => {
    const stock = Number(value)
    if (!Number.isInteger(stock) || stock < 0 || stock === variant.stock) return
    try {
      const { data: updated } = await api.patch(`/admin/variants/${variant.id}`, { stock })
      setData({ ...data, data: data.data.map((v) => (v.id === updated.id ? updated : v)) })
      setMsg({ type: 'success', text: `Stock de ${variant.sku} actualizado a ${stock}.` })
    } catch (e) {
      setMsg({ type: 'error', text: errorMessage(e) })
    }
  }

  return (
    <>
      <h1>Stock</h1>
      <p className="muted small">Para ingresar mercadería usa «Facturas de compra». Editar el stock aquí queda en el kardex como ajuste manual.</p>
      <div className="toolbar">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(q)
            setPage(1)
          }}
        >
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="SKU o producto" />
        </form>
        <select
          value={lowStock}
          onChange={(e) => {
            setSearchParams(e.target.value ? { low_stock: e.target.value } : {})
            setPage(1)
          }}
        >
          <option value="">Todo el stock</option>
          <option value="0">Agotados</option>
          <option value="5">Stock ≤ 5</option>
          <option value="10">Stock ≤ 10</option>
        </select>
      </div>
      <p className="muted small">Edita el stock y presiona Enter o sal del campo para guardar.</p>
      <Alert type={msg.type}>{msg.text || error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Variante</th>
                <th>SKU</th>
                <th>Precio</th>
                <th>Costo prom.</th>
                <th>Stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.data.map((v) => (
                <tr key={v.id}>
                  <td>
                    <Link to={`/admin/productos/${v.product?.id}`}>{v.product?.name}</Link>
                  </td>
                  <td>{v.name ?? '—'}</td>
                  <td>{v.sku}</td>
                  <td>S/ {v.price.toFixed(2)}</td>
                  <td className="muted">{v.cost != null ? `S/ ${v.cost.toFixed(2)}` : '—'}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      className={`qty ${v.stock === 0 ? 'text-danger' : ''}`}
                      defaultValue={v.stock}
                      key={`${v.id}-${v.stock}`}
                      onBlur={(e) => saveStock(v, e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      aria-label={`Stock de ${v.sku}`}
                    />
                  </td>
                  <td>
                    <Link to={`/admin/kardex?variant_id=${v.id}`} className="small">
                      Kardex
                    </Link>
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
