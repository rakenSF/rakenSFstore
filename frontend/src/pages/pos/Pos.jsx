import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import DocumentLookupField from '../../components/DocumentLookupField'
import Icon from '../../components/Icon'
import ProductImage from '../../components/ProductImage'
import { iconForCategory } from '../../config/store'
import useApi from '../../hooks/useApi'
import { fiscalAddress } from '../../utils/address'
import { formatMoney } from '../../utils/format'

const EMPTY_CUSTOMER = { doc_number: '', name: '', address: '' }
const IGV = 0.18
const METHOD_ICONS = { efectivo: 'cash', tarjeta_pos: 'card', yape: 'qr', plin: 'qr', transferencia: 'bank' }

/** Billetes sugeridos: el monto exacto y los siguientes montos redondos. */
function quickAmounts(total) {
  if (total <= 0) return []
  const options = [10, 20, 50, 100, 200].map((step) => Math.ceil(total / step) * step)
  return [...new Set([total, ...options])].filter((v) => v >= total).slice(0, 4)
}

/** Caja de la tienda física: elegir productos, cobrar y emitir boleta o factura. */
export default function Pos() {
  const searchRef = useRef(null)
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [category, setCategory] = useState('')
  const categories = useApi('/categories')
  const catalog = useApi('/pos/products', { q: term || undefined, category_id: category || undefined, per_page: 60 })
  const methods = catalog.data?.payment_methods ?? []

  const [lines, setLines] = useState([])
  const [documentType, setDocumentType] = useState('boleta')
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER)
  const [method, setMethod] = useState('efectivo')
  const [received, setReceived] = useState('')
  const [reference, setReference] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [sale, setSale] = useState(null)

  // Búsqueda con una pequeña espera para no consultar en cada tecla.
  useEffect(() => {
    const id = setTimeout(() => setTerm(q.trim()), 250)
    return () => clearTimeout(id)
  }, [q])

  // Atajos: «/» o F2 enfocan el buscador.
  useEffect(() => {
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      if (e.key === 'F2' || (e.key === '/' && !typing)) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const products = catalog.data?.data ?? []
  const total = lines.reduce((sum, l) => sum + l.variant.price * l.quantity, 0)
  const base = total / (1 + IGV)
  const units = lines.reduce((s, l) => s + l.quantity, 0)
  const change = method === 'efectivo' && received !== '' ? Number(received) - total : null
  const inCart = Object.fromEntries(lines.map((l) => [l.variant.id, l.quantity]))

  const add = (variant) => {
    const current = inCart[variant.id] ?? 0
    if (current >= variant.stock) {
      setError(variant.stock === 0 ? `«${variant.product.name}» no tiene stock.` : `Solo hay ${variant.stock} unidades de «${variant.product.name}».`)
      return
    }
    setError('')
    setLines((prev) =>
      current > 0 ? prev.map((l) => (l.variant.id === variant.id ? { ...l, quantity: l.quantity + 1 } : l)) : [...prev, { variant, quantity: 1 }],
    )
  }

  const setQty = (id, quantity) =>
    setLines((prev) => prev.map((l) => (l.variant.id === id ? { ...l, quantity: Math.max(1, Math.min(quantity, l.variant.stock)) } : l)))

  const reset = () => {
    setLines([])
    setCustomer(EMPTY_CUSTOMER)
    setDocumentType('boleta')
    setMethod('efectivo')
    setReceived('')
    setReference('')
    setErrors({})
    setError('')
    setSale(null)
    catalog.reload()
    setTimeout(() => searchRef.current?.focus(), 0)
  }

  const charge = async () => {
    setSaving(true)
    setError('')
    setErrors({})
    try {
      const docNumber = customer.doc_number.trim()
      const { data } = await api.post('/pos/sales', {
        items: lines.map((l) => ({ variant_id: l.variant.id, quantity: l.quantity })),
        payment_method: method,
        received_amount: method === 'efectivo' && received !== '' ? Number(received) : null,
        reference: reference.trim() || null,
        document_type: documentType,
        customer: {
          doc_type: documentType === 'factura' ? 'RUC' : docNumber ? (docNumber.length === 8 ? 'DNI' : 'CE') : null,
          doc_number: docNumber || null,
          name: customer.name.trim() || null,
          address: customer.address.trim() || null,
        },
      })
      setSale(data)
    } catch (err) {
      setErrors(fieldErrors(err))
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const canCharge = lines.length > 0 && !saving && (method !== 'efectivo' || (change != null && change >= 0))

  return (
    <div className="pos-screen">
      {/* ---------- Catálogo ---------- */}
      <section className="pos-catalog">
        <div className="pos-search">
          <Icon name="search" size={20} />
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && products.length > 0) add(products[0])
              if (e.key === 'Escape') setQ('')
            }}
            placeholder="Buscar o escanear: nombre, marca o SKU"
            aria-label="Buscar producto"
            autoFocus
          />
          <kbd>F2</kbd>
        </div>

        <div className="pos-cats" role="tablist" aria-label="Categorías">
          <button type="button" className={category === '' ? 'active' : ''} onClick={() => setCategory('')}>
            <Icon name="grid" size={16} /> Todo
          </button>
          {categories.data?.map((c) => (
            <button key={c.id} type="button" className={category === c.id ? 'active' : ''} onClick={() => setCategory(c.id)}>
              <Icon name={iconForCategory(c.slug)} size={16} /> {c.name}
            </button>
          ))}
        </div>

        {catalog.loading && products.length === 0 ? (
          <p className="pos-hint">Cargando productos…</p>
        ) : products.length === 0 ? (
          <div className="pos-hint">
            <Icon name="search" size={36} />
            <p>No hay productos con «{term}».</p>
          </div>
        ) : (
          <div className="pos-products">
            {products.map((v) => {
              const qty = inCart[v.id] ?? 0
              const out = v.stock === 0
              return (
                <button key={v.id} type="button" className={`pos-tile${out ? ' out' : ''}${qty ? ' picked' : ''}`} onClick={() => add(v)} disabled={out}>
                  {qty > 0 && <span className="pos-tile-qty">{qty}</span>}
                  <span className="pos-tile-img">
                    <ProductImage src={v.product.image} alt="" category={v.product.category} size="sm" />
                  </span>
                  <span className="pos-tile-name">
                    {v.product.name}
                    {v.name && <em> · {v.name}</em>}
                  </span>
                  <span className="pos-tile-foot">
                    <strong>{formatMoney(v.price)}</strong>
                    <span className={`pos-stock ${out ? 'is-out' : v.stock <= 5 ? 'is-low' : ''}`}>{out ? 'Agotado' : `${v.stock} u.`}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* ---------- Ticket ---------- */}
      <aside className="pos-ticket" aria-label="Venta actual">
        <div className="pos-ticket-head">
          <h2>Venta actual</h2>
          <span className="muted small">{units === 1 ? '1 producto' : `${units} productos`}</span>
          {lines.length > 0 && (
            <button type="button" className="link-btn small" onClick={reset}>
              Vaciar
            </button>
          )}
        </div>

        <div className="pos-ticket-lines">
          {lines.length === 0 ? (
            <div className="pos-ticket-empty">
              <Icon name="cart" size={40} />
              <p>Toca un producto o escanéalo para agregarlo.</p>
            </div>
          ) : (
            <ul>
              {lines.map((l) => (
                <li key={l.variant.id}>
                  <span className="pos-line-info">
                    <strong>{l.variant.product.name}</strong>
                    <span className="muted small">
                      {l.variant.name ? `${l.variant.name} · ` : ''}
                      {formatMoney(l.variant.price)} c/u
                    </span>
                  </span>
                  <span className="qty-stepper qty-sm">
                    <button type="button" onClick={() => (l.quantity > 1 ? setQty(l.variant.id, l.quantity - 1) : setLines(lines.filter((x) => x !== l)))} aria-label="Quitar uno">
                      <Icon name={l.quantity > 1 ? 'minus' : 'trash'} size={14} />
                    </button>
                    <span>{l.quantity}</span>
                    <button type="button" onClick={() => setQty(l.variant.id, l.quantity + 1)} disabled={l.quantity >= l.variant.stock} aria-label="Agregar uno">
                      <Icon name="plus" size={14} />
                    </button>
                  </span>
                  <strong className="pos-line-total">{formatMoney(l.variant.price * l.quantity)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="pos-ticket-foot">
          <dl className="pos-sums">
            <div>
              <dt>Op. gravada</dt>
              <dd>{formatMoney(base)}</dd>
            </div>
            <div>
              <dt>IGV (18%)</dt>
              <dd>{formatMoney(total - base)}</dd>
            </div>
            <div className="pos-sum-total">
              <dt>Total</dt>
              <dd>{formatMoney(total)}</dd>
            </div>
          </dl>

          <div className="segmented" role="radiogroup" aria-label="Comprobante">
            {['boleta', 'factura'].map((t) => (
              <button key={t} type="button" className={documentType === t ? 'active' : ''} onClick={() => setDocumentType(t)}>
                {t === 'boleta' ? 'Boleta' : 'Factura'}
              </button>
            ))}
          </div>
          <div className={`pos-customer-grid${documentType === 'factura' ? ' is-factura' : ''}`}>
            <DocumentLookupField
              key={documentType}
              compact
              kind={documentType === 'factura' ? 'ruc' : 'dni'}
              id="pos-doc"
              maxLength={documentType === 'factura' ? 11 : 12}
              placeholder={documentType === 'factura' ? 'RUC *' : 'DNI (opcional)'}
              value={customer.doc_number}
              onChange={(v) => setCustomer({ ...customer, doc_number: v })}
              onFound={(found) =>
                setCustomer(
                  documentType === 'factura'
                    ? { doc_number: found.ruc, name: found.name, address: fiscalAddress(found) }
                    : { ...customer, doc_number: found.document_number, name: found.display_name },
                )
              }
            />
            <input
              id="pos-name"
              value={customer.name}
              onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
              placeholder={documentType === 'factura' ? 'Razón social *' : 'Nombre (opcional)'}
              aria-label="Nombre del cliente"
            />
            {documentType === 'factura' && (
              <input
                id="pos-address"
                className="span-2"
                value={customer.address}
                onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                placeholder="Dirección fiscal *"
                aria-label="Dirección fiscal"
              />
            )}
          </div>
          {(errors['customer.doc_number'] || errors['customer.name'] || errors['customer.address']) && (
            <small className="text-danger">{errors['customer.doc_number'] || errors['customer.name'] || errors['customer.address']}</small>
          )}

          <div className="pos-pay-methods" role="radiogroup" aria-label="Medio de pago">
            {methods.map((m) => (
              <button key={m.key} type="button" className={method === m.key ? 'active' : ''} onClick={() => setMethod(m.key)} aria-pressed={method === m.key}>
                <Icon name={METHOD_ICONS[m.key] ?? 'card'} size={20} />
                {m.label}
              </button>
            ))}
          </div>

          {method === 'efectivo' ? (
            <div className="pos-cash-box">
              <div className="pos-cash-row">
                <label htmlFor="pos-received">Recibido</label>
                <input
                  id="pos-received"
                  type="number"
                  min="0"
                  step="0.10"
                  value={received}
                  onChange={(e) => setReceived(e.target.value)}
                  placeholder="0.00"
                />
                <span className={`pos-change${change != null && change < 0 ? ' short' : ''}`}>
                  {change == null ? 'Vuelto —' : change < 0 ? `Falta ${formatMoney(-change)}` : `Vuelto ${formatMoney(change)}`}
                </span>
              </div>
              <div className="pos-bills">
                {quickAmounts(total).map((amount, i) => (
                  <button key={amount} type="button" onClick={() => setReceived(amount.toFixed(2))}>
                    {i === 0 ? 'Exacto' : formatMoney(amount)}
                  </button>
                ))}
              </div>
              {errors.received_amount && <small className="text-danger">{errors.received_amount}</small>}
            </div>
          ) : (
            <input
              id="pos-reference"
              className="pos-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              maxLength={100}
              placeholder="N° de operación (opcional)"
              aria-label="Número de operación"
            />
          )}

          <Alert>{error}</Alert>
          <button type="button" className="pos-charge" disabled={!canCharge} onClick={charge}>
            {saving ? 'Registrando…' : (
              <>
                <span>Cobrar</span>
                <strong>{formatMoney(total)}</strong>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* ---------- Venta registrada ---------- */}
      {sale && (
        <div className="pos-modal" role="dialog" aria-modal="true" aria-labelledby="pos-done-title">
          <div className="pos-modal-card">
            <span className="pos-done-icon">
              <Icon name="check" size={40} />
            </span>
            <h2 id="pos-done-title">¡Venta registrada!</h2>
            <p>
              {sale.document?.type === 'factura' ? 'Factura' : 'Boleta'} <strong>{sale.document?.code}</strong> · {sale.payment?.method_label}
            </p>
            <div className="pos-done-figs">
              <div>
                <span>Total</span>
                <strong>{formatMoney(sale.total)}</strong>
              </div>
              {sale.payment?.change != null && (
                <div className="is-change">
                  <span>Vuelto</span>
                  <strong>{formatMoney(sale.payment.change)}</strong>
                </div>
              )}
            </div>
            <div className="pos-done-actions">
              {sale.document && (
                <Link to={`/comprobante/${sale.document.id}`} className="btn btn-ghost">
                  <Icon name="receipt" size={18} /> Imprimir comprobante
                </Link>
              )}
              <button type="button" className="btn btn-lg" onClick={reset} autoFocus>
                Nueva venta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
