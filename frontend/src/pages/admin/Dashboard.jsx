import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Icon from '../../components/Icon'
import Loader from '../../components/Loader'
import SalesChart from '../../components/SalesChart'
import StatusBadge from '../../components/StatusBadge'
import { useAuth } from '../../context/AuthContext'
import useApi from '../../hooks/useApi'
import { SALES_SERIES as SERIES, capitalize, parseDay, plural } from '../../utils/chart'
import { formatDate, formatMoney, ORDER_STATUS_LABELS } from '../../utils/format'

/** Fecha local en formato YYYY-MM-DD (sin pasar por UTC). */
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

const PRESETS = [
  { key: 'hoy', label: 'Hoy', range: (t) => [t, t] },
  { key: '7d', label: '7 días', range: (t) => [addDays(t, -6), t] },
  { key: '30d', label: '30 días', range: (t) => [addDays(t, -29), t] },
  { key: 'mes', label: 'Este mes', range: (t) => [new Date(t.getFullYear(), t.getMonth(), 1), t] },
]

const longDate = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })

/** Período anterior de la misma duración, para comparar. */
function previousRange(from, to) {
  const start = parseDay(from)
  const days = Math.round((parseDay(to) - start) / 864e5) + 1
  return { from: ymd(addDays(start, -days)), to: ymd(addDays(start, -1)) }
}

/** Todos los días del rango, con 0 en los días sin ventas. */
function fillDays(from, to, rows) {
  const byDay = Object.fromEntries(rows.map((r) => [r.day, r]))
  const out = []
  for (let d = parseDay(from); d <= parseDay(to); d = addDays(d, 1)) {
    const key = ymd(d)
    out.push(byDay[key] ?? { day: key, orders: 0, revenue: 0, web: 0, tienda: 0 })
  }
  return out
}

function Delta({ current, previous, invert = false }) {
  if (previous == null || previous === 0) return <span className="delta delta-flat">Sin datos previos</span>
  const pct = ((current - previous) / Math.abs(previous)) * 100
  if (Math.abs(pct) < 0.5) return <span className="delta delta-flat">= Igual que antes</span>
  const up = pct > 0
  const good = invert ? !up : up
  return (
    <span className={`delta ${good ? 'delta-good' : 'delta-bad'}`}>
      {up ? '▲' : '▼'} {Math.abs(pct).toFixed(0)}% <span className="muted">vs. período anterior</span>
    </span>
  )
}

function Kpi({ icon, label, value, children, tone = 'blue' }) {
  return (
    <div className="dash-kpi">
      <span className={`dash-kpi-icon tone-${tone}`}>
        <Icon name={icon} size={22} />
      </span>
      <div>
        <span className="dash-kpi-label">{label}</span>
        <strong className="dash-kpi-value">{value}</strong>
        {children}
      </div>
    </div>
  )
}

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

export default function Dashboard() {
  const { user } = useAuth()
  // La fecha de hoy se fija al abrir el panel.
  const [today] = useState(() => new Date())
  const [preset, setPreset] = useState('30d')
  const [custom, setCustom] = useState(() => ({ from: ymd(addDays(today, -29)), to: ymd(today) }))
  const [view, setView] = useState('chart')

  const presetDef = PRESETS.find((p) => p.key === preset)
  const range = presetDef ? (([f, t]) => ({ from: ymd(f), to: ymd(t) }))(presetDef.range(today)) : custom

  const { data, loading, error } = useApi('/admin/reports', range)
  const previous = useApi('/admin/reports', previousRange(range.from, range.to))
  const recent = useApi('/admin/orders', { per_page: 6 })

  const prev = previous.data
  const days = data ? fillDays(data.range.from, data.range.to, data.sales_by_day) : []
  const channels = data?.revenue_by_channel
  const channelTotal = channels ? channels.web.revenue + channels.tienda.revenue : 0
  const pendingCount = data?.orders_by_status.pendiente ?? 0
  const maxUnits = Math.max(1, ...(data?.top_products ?? []).map((p) => p.units))
  const statusTotal = data ? Object.values(data.orders_by_status).reduce((a, b) => a + b, 0) : 0

  return (
    <div className="dash">
      <header className="dash-hero">
        <div>
          <span className="dash-date">{capitalize(longDate.format(today))}</span>
          <h1>Hola, {user?.name?.split(' ')[0] ?? 'admin'}</h1>
          <p>
            {pendingCount > 0 ? (
              <>
                Tienes <Link to="/admin/pedidos?status=pendiente">{pendingCount} pedidos pendientes</Link> por revisar.
              </>
            ) : (
              'Todo al día: no hay pedidos pendientes.'
            )}
          </p>
        </div>
        <div className="dash-actions">
          <Link to="/caja" className="dash-action">
            <Icon name="store" size={20} /> Nueva venta
          </Link>
          <Link to="/admin/compras/nueva" className="dash-action">
            <Icon name="receipt" size={20} /> Registrar compra
          </Link>
          <Link to="/admin/productos/nuevo" className="dash-action">
            <Icon name="plus" size={20} /> Nuevo producto
          </Link>
        </div>
      </header>

      <div className="dash-filters">
        <div className="segmented dash-presets" role="radiogroup" aria-label="Período">
          {PRESETS.map((p) => (
            <button key={p.key} type="button" className={preset === p.key ? 'active' : ''} onClick={() => setPreset(p.key)}>
              {p.label}
            </button>
          ))}
          <button
            type="button"
            className={!presetDef ? 'active' : ''}
            onClick={() => {
              setCustom(range)
              setPreset('custom')
            }}
          >
            Personalizado
          </button>
        </div>
        {!presetDef && (
          <div className="row">
            <input type="date" id="dash-from" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="Desde" />
            <input type="date" id="dash-to" value={custom.to} min={custom.from} max={ymd(today)} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="Hasta" />
          </div>
        )}
      </div>

      <Alert>{error}</Alert>
      {loading || !data ? (
        <Loader />
      ) : (
        <>
          <section className="dash-kpis">
            <Kpi icon="trend" label="Ingresos" value={formatMoney(data.revenue)}>
              <Delta current={data.revenue} previous={prev?.revenue} />
            </Kpi>
            <Kpi icon="cart" label="Ventas pagadas" value={data.paid_orders} tone="violet">
              <Delta current={data.paid_orders} previous={prev?.paid_orders} />
            </Kpi>
            <Kpi icon="tag" label="Ticket promedio" value={formatMoney(data.average_ticket)} tone="aqua">
              <Delta current={data.average_ticket} previous={prev?.average_ticket} />
            </Kpi>
            <Kpi
              icon="gem"
              label="Margen bruto"
              value={data.accounting.gross_margin_percent != null ? `${data.accounting.gross_margin_percent}%` : '—'}
              tone="green"
            >
              <span className="delta delta-flat">{formatMoney(data.accounting.gross_margin)} de ganancia</span>
            </Kpi>
          </section>

          <section className="dash-grid dash-grid-main">
            <article className="dash-card">
              <div className="dash-card-head">
                <div>
                  <h2>Ventas por día</h2>
                  <ul className="chart-legend">
                    {SERIES.map((s) => (
                      <li key={s.key}>
                        <i style={{ background: s.color }} /> {s.label}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="segmented segmented-sm" role="radiogroup" aria-label="Vista">
                  <button type="button" className={view === 'chart' ? 'active' : ''} onClick={() => setView('chart')}>
                    Gráfico
                  </button>
                  <button type="button" className={view === 'table' ? 'active' : ''} onClick={() => setView('table')}>
                    Tabla
                  </button>
                </div>
              </div>
              {view === 'chart' ? (
                <SalesChart days={days} />
              ) : (
                <div className="table-wrap dash-table">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Día</th>
                        <th className="num">Web</th>
                        <th className="num">Tienda</th>
                        <th className="num">Total</th>
                        <th className="num">Ventas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {days
                        .filter((d) => d.orders > 0)
                        .reverse()
                        .map((d) => (
                          <tr key={d.day}>
                            <td>{capitalize(longDate.format(parseDay(d.day)))}</td>
                            <td className="num">{formatMoney(d.web)}</td>
                            <td className="num">{formatMoney(d.tienda)}</td>
                            <td className="num">
                              <strong>{formatMoney(d.revenue)}</strong>
                            </td>
                            <td className="num">{d.orders}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="dash-card">
              <h2>Canales de venta</h2>
              <div className="channel-split" aria-hidden="true">
                {channelTotal > 0 ? (
                  <>
                    <span style={{ flexGrow: channels.web.revenue, background: 'var(--series-web)' }} />
                    <span style={{ flexGrow: channels.tienda.revenue, background: 'var(--series-store)' }} />
                  </>
                ) : (
                  <span className="channel-empty" />
                )}
              </div>
              <ul className="channel-list">
                {[
                  ['web', 'Tienda en línea', 'globe', 'var(--series-web)'],
                  ['tienda', 'Tienda física', 'store', 'var(--series-store)'],
                ].map(([key, label, icon, color]) => (
                  <li key={key}>
                    <span className="channel-icon" style={{ color }}>
                      <Icon name={icon} size={20} />
                    </span>
                    <span className="grow">
                      {label}
                      <span className="muted small">
                        {plural(channels[key].orders, 'venta')} · {channelTotal > 0 ? Math.round((channels[key].revenue / channelTotal) * 100) : 0}%
                      </span>
                    </span>
                    <strong>{formatMoney(channels[key].revenue)}</strong>
                  </li>
                ))}
              </ul>

              <h3 className="dash-sub">Pedidos por estado</h3>
              <ul className="status-bars">
                {Object.entries(data.orders_by_status)
                  .filter(([, count]) => count > 0)
                  .map(([status, count]) => (
                    <li key={status}>
                      <Link to={`/admin/pedidos?status=${status}`}>
                        <StatusBadge status={status} />
                      </Link>
                      <span className="status-track">
                        <span style={{ width: `${(count / Math.max(1, statusTotal)) * 100}%` }} />
                      </span>
                      <strong>{count}</strong>
                    </li>
                  ))}
                {statusTotal === 0 && <li className="muted small">Sin pedidos en el período.</li>}
              </ul>
            </article>
          </section>

          <section className="dash-grid dash-grid-3">
            <article className="dash-card dash-money">
              <div className="dash-card-head">
                <h2>Rentabilidad</h2>
                <Link to="/admin/kardex" className="small">
                  Kardex <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              <dl>
                <div>
                  <dt>Ventas sin IGV</dt>
                  <dd>{formatMoney(data.accounting.net_sales_with_cost)}</dd>
                </div>
                <div>
                  <dt>Costo de lo vendido</dt>
                  <dd>-{formatMoney(data.accounting.cost_of_sales)}</dd>
                </div>
                <div className="dash-money-total">
                  <dt>Margen bruto</dt>
                  <dd className={data.accounting.gross_margin < 0 ? 'text-danger' : 'text-success'}>{formatMoney(data.accounting.gross_margin)}</dd>
                </div>
              </dl>
            </article>

            <article className="dash-card dash-money">
              <div className="dash-card-head">
                <h2>IGV del período</h2>
                <Link to="/admin/comprobantes" className="small">
                  Comprobantes <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              <dl>
                <div>
                  <dt>IGV de ventas</dt>
                  <dd>{formatMoney(data.accounting.igv_sales)}</dd>
                </div>
                <div>
                  <dt>Crédito fiscal (compras)</dt>
                  <dd>-{formatMoney(data.accounting.igv_purchases)}</dd>
                </div>
                <div className="dash-money-total">
                  <dt>{data.accounting.igv_payable >= 0 ? 'Por pagar' : 'Saldo a favor'}</dt>
                  <dd>{formatMoney(Math.abs(data.accounting.igv_payable))}</dd>
                </div>
              </dl>
              <p className="small muted">Referencial: confírmalo con tu contador.</p>
            </article>

            <article className="dash-card dash-money">
              <div className="dash-card-head">
                <h2>Compras e inventario</h2>
                <Link to="/admin/compras" className="small">
                  Compras <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              <dl>
                <div>
                  <dt>Compras registradas</dt>
                  <dd>{data.accounting.purchases_count}</dd>
                </div>
                <div>
                  <dt>Total comprado</dt>
                  <dd>{formatMoney(data.accounting.purchases_total)}</dd>
                </div>
                <div className="dash-money-total">
                  <dt>Inventario valorizado</dt>
                  <dd>{formatMoney(data.accounting.inventory_value)}</dd>
                </div>
              </dl>
            </article>
          </section>

          <section className="dash-grid dash-grid-2">
            <article className="dash-card">
              <div className="dash-card-head">
                <h2>Productos más vendidos</h2>
                <Link to="/catalogo?sort=best_selling" className="small">
                  Ver en tienda <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              {data.top_products.length === 0 ? (
                <p className="dash-empty">Aún no hay ventas en este período.</p>
              ) : (
                <ol className="rank-list">
                  {data.top_products.map((p, i) => (
                    <li key={p.sku}>
                      <span className="rank-pos">{i + 1}</span>
                      <span className="grow">
                        <span className="rank-name">{p.product_name}</span>
                        <span className="rank-track">
                          <span style={{ width: `${(p.units / maxUnits) * 100}%` }} />
                        </span>
                      </span>
                      <span className="rank-figs">
                        <strong>{p.units} u.</strong>
                        <span className="muted small">{formatMoney(p.revenue)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </article>

            <article className="dash-card">
              <div className="dash-card-head">
                <h2>Stock por reponer</h2>
                <Link to="/admin/inventario?low_stock=5" className="small">
                  Ver stock <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              {data.low_stock.length === 0 ? (
                <p className="dash-empty">
                  <Icon name="checkCircle" size={20} /> Todos los productos tienen más de 5 unidades.
                </p>
              ) : (
                <ul className="stock-list">
                  {data.low_stock.map((v) => (
                    <li key={v.id}>
                      <span className="grow">
                        {v.product} {v.name && <span className="muted">({v.name})</span>}
                        <span className="muted small">{v.sku}</span>
                      </span>
                      <span className={`stock-pill ${v.stock === 0 ? 'out' : 'low'}`}>{v.stock === 0 ? 'Agotado' : `${v.stock} u.`}</span>
                    </li>
                  ))}
                </ul>
              )}
              {data.low_stock.length > 0 && (
                <Link to="/admin/compras/nueva" className="btn btn-sm btn-block dash-restock">
                  <Icon name="receipt" size={16} /> Registrar compra para reponer
                </Link>
              )}
            </article>
          </section>

          <section className="dash-grid dash-grid-2">
            <article className="dash-card">
              <div className="dash-card-head">
                <h2>Últimos pedidos</h2>
                <Link to="/admin/pedidos" className="small">
                  Ver todos <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              <ul className="recent-list">
                {recent.data?.data.map((o) => (
                  <li key={o.id}>
                    <Link to={`/admin/pedidos/${o.id}`} className="recent-id">
                      #{o.id}
                    </Link>
                    <span className="grow">
                      {o.channel === 'tienda' ? `Tienda · ${o.seller?.name ?? ''}` : (o.user?.name ?? 'Cliente')}
                      <span className="muted small">{formatDate(o.created_at)}</span>
                    </span>
                    <StatusBadge status={o.status} />
                    <strong className="recent-total">{formatMoney(o.total)}</strong>
                  </li>
                ))}
                {recent.data?.data.length === 0 && <li className="dash-empty">Aún no hay pedidos.</li>}
              </ul>
            </article>

            <article className="dash-card">
              <div className="dash-card-head">
                <h2>Ventas por vendedor</h2>
                <Link to="/caja/ventas" className="small">
                  Ventas en tienda <Icon name="arrowRight" size={14} />
                </Link>
              </div>
              {data.sales_by_seller.length === 0 ? (
                <p className="dash-empty">Sin ventas en tienda física en este período.</p>
              ) : (
                <ul className="seller-list">
                  {data.sales_by_seller.map((s) => (
                    <li key={s.seller}>
                      <span className="avatar">{initials(s.seller)}</span>
                      <span className="grow">
                        {s.seller}
                        <span className="muted small">{plural(s.orders, 'venta')}</span>
                      </span>
                      <strong>{formatMoney(s.revenue)}</strong>
                    </li>
                  ))}
                </ul>
              )}
              <div className="dash-mini">
                <span>
                  <Icon name="user" size={16} /> {plural(data.new_customers, 'cliente nuevo', 'clientes nuevos')}
                </span>
                <span>
                  <Icon name="clock" size={16} /> {ORDER_STATUS_LABELS.pendiente}: {pendingCount}
                </span>
              </div>
            </article>
          </section>
        </>
      )}
    </div>
  )
}
