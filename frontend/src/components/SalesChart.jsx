import { useEffect, useRef, useState } from 'react'
import { SALES_SERIES as SERIES, capitalize, parseDay, plural } from '../utils/chart'
import { formatMoney } from '../utils/format'

const HEIGHT = 260
const PAD = { top: 12, right: 8, bottom: 28, left: 56 }
const GAP = 2 // separación de 2px entre segmentos apilados

const compact = new Intl.NumberFormat('es-PE', { notation: 'compact', maximumFractionDigits: 1 })
const dayLabel = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })
const fullDay = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })

/** Escala "redonda" para el eje Y: 4 divisiones con un máximo legible. */
function niceMax(value) {
  if (value <= 0) return 100
  const step = 10 ** Math.floor(Math.log10(value / 4))
  const nice = [1, 2, 2.5, 5, 10].map((n) => n * step).find((n) => n * 4 >= value) ?? 10 * step
  return nice * 4
}

/** Barras apiladas de ventas diarias (web + tienda), con tooltip por día. */
export default function SalesChart({ days }) {
  const wrapRef = useRef(null)
  const [width, setWidth] = useState(640)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const max = niceMax(Math.max(0, ...days.map((d) => d.web + d.tienda)))
  const plotW = width - PAD.left - PAD.right
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const slot = plotW / Math.max(days.length, 1)
  const barW = Math.max(3, Math.min(28, slot * 0.62))
  const y = (v) => PAD.top + plotH - (v / max) * plotH
  const labelEvery = Math.ceil(days.length / Math.max(2, Math.floor(plotW / 64)))

  const current = hover != null ? days[hover] : null
  const tipLeft = hover != null ? Math.min(Math.max(PAD.left + slot * hover + slot / 2, 90), width - 90) : 0

  return (
    <div className="sales-chart" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      <svg width={width} height={HEIGHT} role="img" aria-label="Ventas por día, web y tienda física">
        {[0, 1, 2, 3, 4].map((i) => {
          const v = (max / 4) * i
          return (
            <g key={i}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className={i === 0 ? 'axis-base' : 'grid-line'} />
              <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" className="axis-label">
                {i === 0 ? '0' : `S/ ${compact.format(v)}`}
              </text>
            </g>
          )
        })}

        {days.map((d, i) => {
          const x = PAD.left + slot * i + (slot - barW) / 2
          const webH = (d.web / max) * plotH
          const storeH = (d.tienda / max) * plotH
          const baseY = PAD.top + plotH
          const both = webH > 0 && storeH > 0
          return (
            <g key={d.day} className={hover != null && hover !== i ? 'dim' : ''}>
              {webH > 0 && (
                <path d={barPath(x, baseY - webH, barW, webH, !both)} fill="var(--series-web)" />
              )}
              {storeH > 0 && (
                <path
                  d={barPath(x, baseY - webH - storeH - (both ? GAP : 0), barW, storeH, true)}
                  fill="var(--series-store)"
                />
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={HEIGHT - 8} textAnchor="middle" className="axis-label">
                  {dayLabel.format(parseDay(d.day))}
                </text>
              )}
              {/* Zona de hover más grande que la barra */}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                tabIndex={0}
                aria-label={`${fullDay.format(parseDay(d.day))}: ${formatMoney(d.web + d.tienda)}`}
              />
            </g>
          )
        })}
      </svg>

      {current && (
        <div className="chart-tip" style={{ left: tipLeft }}>
          <strong>{capitalize(fullDay.format(parseDay(current.day)))}</strong>
          {SERIES.map((s) => (
            <span key={s.key} className="chart-tip-row">
              <i style={{ background: s.color }} />
              {s.label}
              <b>{formatMoney(current[s.key])}</b>
            </span>
          ))}
          <span className="chart-tip-row chart-tip-total">
            Total · {plural(current.orders, 'venta')}<b>{formatMoney(current.web + current.tienda)}</b>
          </span>
        </div>
      )}
    </div>
  )
}

/** Rectángulo con esquinas superiores redondeadas (4px) y base recta. */
function barPath(x, y, w, h, roundTop) {
  const r = roundTop ? Math.min(4, w / 2, h) : 0
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
}
