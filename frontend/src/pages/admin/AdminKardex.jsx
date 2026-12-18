import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import VariantPicker from '../../components/VariantPicker'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney } from '../../utils/format'

const TYPES = {
  compra: 'Compra',
  anulacion_compra: 'Anulación de compra',
  venta_web: 'Venta web',
  venta_tienda: 'Venta en tienda',
  devolucion: 'Devolución',
  ajuste: 'Ajuste manual',
}

/** Kardex: historial de entradas y salidas de stock, de un producto o de todos. */
export default function AdminKardex() {
  const [searchParams, setSearchParams] = useSearchParams()
  const variantId = searchParams.get('variant_id') ?? ''
  const type = searchParams.get('type') ?? ''
  const [page, setPage] = useState(1)
  const { data, loading, error } = useApi('/admin/stock-movements', {
    variant_id: variantId || undefined,
    type: type || undefined,
    page,
  })

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
    setPage(1)
  }

  const v = data?.variant

  return (
    <>
      <h1>Kardex</h1>
      <div className="toolbar">
        <div className="grow">
          <VariantPicker onPick={(picked) => setParam('variant_id', String(picked.id))} placeholder="Ver kardex de un producto…" />
        </div>
        <select value={type} onChange={(e) => setParam('type', e.target.value)} aria-label="Tipo de movimiento">
          <option value="">Todos los movimientos</option>
          {Object.entries(TYPES).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {variantId && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setParam('variant_id', '')}>
            Ver todos los productos
          </button>
        )}
      </div>

      {v && (
        <div className="card kardex-head">
          <div>
            <strong>{v.product?.name}</strong> {v.name && <span className="muted">({v.name})</span>}
            <div className="muted small">SKU {v.sku}</div>
          </div>
          <div className="kardex-figures">
            <span>
              Stock actual <strong>{v.stock}</strong>
            </span>
            <span>
              Costo promedio <strong>{v.cost != null ? formatMoney(v.cost) : '—'}</strong>
            </span>
            <span>
              Valorizado <strong>{v.cost != null ? formatMoney(v.cost * v.stock) : '—'}</strong>
            </span>
          </div>
        </div>
      )}

      <Alert>{error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                {!variantId && <th>Producto</th>}
                <th>Movimiento</th>
                <th>Documento</th>
                <th className="num">Entrada</th>
                <th className="num">Salida</th>
                <th className="num">Saldo</th>
                <th className="num">Costo unit.</th>
                <th>Usuario</th>
              </tr>
            </thead>
            <tbody>
              {data?.data.map((m) => (
                <tr key={m.id}>
                  <td className="small nowrap">{formatDate(m.created_at)}</td>
                  {!variantId && (
                    <td>
                      <button type="button" className="link-btn" onClick={() => setParam('variant_id', String(m.variant.id))}>
                        {m.variant.product}
                      </button>
                      <div className="muted small">{m.variant.sku}</div>
                    </td>
                  )}
                  <td>{m.type_label}</td>
                  <td className="small">
                    {m.source?.kind === 'compra' && <Link to={`/admin/compras/${m.source.id}`}>Compra · {m.note}</Link>}
                    {m.source?.kind === 'pedido' && <Link to={`/admin/pedidos/${m.source.id}`}>{m.note}</Link>}
                    {!m.source && (m.note ?? '—')}
                  </td>
                  <td className="num text-success">{m.quantity > 0 ? m.quantity : ''}</td>
                  <td className="num text-danger">{m.quantity < 0 ? -m.quantity : ''}</td>
                  <td className="num">
                    <strong>{m.stock_after}</strong>
                  </td>
                  <td className="num">{m.unit_cost != null ? formatMoney(m.unit_cost) : '—'}</td>
                  <td className="small">{m.user ?? 'Sistema'}</td>
                </tr>
              ))}
              {data?.data.length === 0 && (
                <tr>
                  <td colSpan="9" className="muted">
                    Sin movimientos.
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
