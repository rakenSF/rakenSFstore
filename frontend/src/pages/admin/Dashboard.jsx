import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import StatusBadge from '../../components/StatusBadge'
import useApi from '../../hooks/useApi'
import { formatMoney } from '../../utils/format'

const today = () => new Date().toISOString().slice(0, 10)
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)

export default function Dashboard() {
  const [range, setRange] = useState({ from: daysAgo(29), to: today() })
  const { data, loading, error } = useApi('/admin/reports', range)

  const maxRevenue = Math.max(1, ...(data?.sales_by_day ?? []).map((d) => d.revenue))

  return (
    <>
      <div className="section-head">
        <h1>Resumen</h1>
        <div className="row">
          <input type="date" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} aria-label="Desde" />
          <input type="date" value={range.to} min={range.from} onChange={(e) => setRange({ ...range, to: e.target.value })} aria-label="Hasta" />
        </div>
      </div>
      <Alert>{error}</Alert>
      {loading || !data ? (
        <Loader />
      ) : (
        <>
          <div className="kpis">
            <div className="kpi">
              <span>Ingresos</span>
              <strong>{formatMoney(data.revenue)}</strong>
            </div>
            <div className="kpi">
              <span>Pedidos pagados</span>
              <strong>{data.paid_orders}</strong>
            </div>
            <div className="kpi">
              <span>Ticket promedio</span>
              <strong>{formatMoney(data.average_ticket)}</strong>
            </div>
            <div className="kpi">
              <span>Clientes nuevos</span>
              <strong>{data.new_customers}</strong>
            </div>
          </div>

          <div className="card">
            <h3>Ventas por día</h3>
            {data.sales_by_day.length === 0 ? (
              <p className="muted">Sin ventas en el periodo.</p>
            ) : (
              <div className="bars">
                {data.sales_by_day.map((d) => (
                  <div key={d.day} className="bar" title={`${d.day}: ${formatMoney(d.revenue)} (${d.orders} pedidos)`}>
                    <div style={{ height: `${(d.revenue / maxRevenue) * 100}%` }} />
                    <span>{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="two-cols">
            <div className="card">
              <h3>Pedidos por estado</h3>
              <ul className="plain-list">
                {Object.entries(data.orders_by_status).map(([status, count]) => (
                  <li key={status}>
                    <Link to={`/admin/pedidos?status=${status}`}>
                      <StatusBadge status={status} />
                    </Link>
                    <strong>{count}</strong>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h3>Más vendidos</h3>
              {data.top_products.length === 0 ? (
                <p className="muted">Sin datos.</p>
              ) : (
                <ul className="plain-list">
                  {data.top_products.map((p) => (
                    <li key={p.sku}>
                      <span>{p.product_name}</span>
                      <strong>{p.units} u.</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card">
            <div className="section-head">
              <h3>Stock bajo (≤ 5)</h3>
              <Link to="/admin/inventario?low_stock=5">Ver inventario →</Link>
            </div>
            <ul className="plain-list">
              {data.low_stock.map((v) => (
                <li key={v.id}>
                  <span>
                    {v.product} {v.name && `(${v.name})`} <span className="muted small">{v.sku}</span>
                  </span>
                  <strong className={v.stock === 0 ? 'text-danger' : ''}>{v.stock}</strong>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  )
}
