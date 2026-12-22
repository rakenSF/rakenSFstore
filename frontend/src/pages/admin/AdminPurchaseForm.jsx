import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import DocumentLookupField from '../../components/DocumentLookupField'
import Icon from '../../components/Icon'
import useApi from '../../hooks/useApi'
import { fiscalAddress } from '../../utils/address'
import { formatMoney } from '../../utils/format'
import { PURCHASE_DOC_TYPES, TAX_OPTIONS, lineAmounts } from '../../utils/purchase'

const DRAFT_KEY = 'surfase:purchase-draft'
const today = () => new Date().toISOString().slice(0, 10)
const emptyForm = () => ({ supplier_id: '', document_type: 'factura', series: '', number: '', issue_date: today(), notes: '' })

let lineKey = 0
const newLine = (variant) => {
  lineKey += 1
  // Se sugiere el último costo conocido; el admin lo corrige según la factura.
  return { key: lineKey, variant, quantity: 1, unit_cost: variant?.cost != null ? Number(variant.cost).toFixed(2) : '', discount_percent: 0, tax_rate: 18 }
}

/** Borrador guardado en este navegador, para no perder lo escrito si se sale de la página. */
function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')
    if (!draft?.lines?.some((l) => l.variant)) return null
    draft.lines = draft.lines.filter((l) => l.variant).map((l) => ({ ...l, key: (lineKey += 1) }))
    draft.form = { ...emptyForm(), ...draft.form }
    return draft
  } catch {
    return null
  }
}

/** Proveedor con buscador, al estilo de los campos "many2one" de Odoo. */
function SupplierField({ suppliers, value, onChange, onCreate, error }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const selected = suppliers.find((s) => String(s.id) === String(value))

  useEffect(() => {
    const onClick = (e) => !boxRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const term = q.trim().toLowerCase()
  const matches = suppliers.filter((s) => !term || s.name.toLowerCase().includes(term) || s.ruc.includes(term)).slice(0, 8)

  const choose = (s) => {
    onChange(String(s.id))
    setQ('')
    setOpen(false)
  }

  return (
    <div className="pb-combo" ref={boxRef}>
      <div className={`pb-input pb-combo-input${error ? ' has-error' : ''}`}>
        <Icon name="building" size={16} />
        <input
          id="pb-supplier"
          value={open ? q : (selected?.name ?? '')}
          placeholder="Busca por razón social o RUC…"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches[0]) choose(matches[0])
            if (e.key === 'Escape') setOpen(false)
          }}
          autoComplete="off"
        />
        <Icon name="chevronDown" size={16} />
      </div>
      {open && (
        <ul className="pb-combo-list" role="listbox">
          {matches.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => choose(s)} className={String(s.id) === String(value) ? 'is-selected' : ''}>
                <strong>{s.name}</strong>
                <span>RUC {s.ruc}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="pb-combo-empty">No hay proveedores con «{q}».</li>}
          <li className="pb-combo-create">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onCreate(q.trim())
              }}
            >
              <Icon name="plus" size={16} /> {q.trim() ? `Crear proveedor «${q.trim()}»` : 'Crear proveedor nuevo'}
            </button>
          </li>
        </ul>
      )}
      {selected && !open && (
        <span className="pb-hint">
          RUC {selected.ruc}
          {selected.address && ` · ${selected.address}`}
        </span>
      )}
      {error && <small className="text-danger">{error}</small>}
    </div>
  )
}

/** Buscador de productos con la lista de resultados abierta debajo (no se esconde detrás de la tabla). */
function ProductSearch({ onAdd, addedQty }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const term = q.trim()

  useEffect(() => {
    if (term.length < 2) return
    let cancelled = false
    const id = setTimeout(() => {
      setLoading(true)
      api
        .get('/admin/inventory', { params: { q: term, per_page: 8 } })
        .then(({ data }) => !cancelled && (setResults(data.data ?? []), setActive(0)))
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setLoading(false))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [term])

  const visible = term.length >= 2 ? results : []

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, visible.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && visible[active]) {
      e.preventDefault()
      onAdd(visible[active])
    } else if (e.key === 'Escape') {
      setQ('')
    }
  }

  return (
    <div className="pb-search">
      <label htmlFor="pb-product-search" className="pb-search-label">
        Agregar productos a la factura
      </label>
      <div className="pb-search-box">
        <Icon name="search" size={20} />
        <input
          id="pb-product-search"
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Escribe el nombre, la marca o el código (ej. tp-link, EZVI-…)"
          autoComplete="off"
        />
        {q && (
          <button
            type="button"
            className="pb-search-clear"
            onClick={() => {
              setQ('')
              inputRef.current?.focus()
            }}
            aria-label="Limpiar búsqueda"
          >
            <Icon name="close" size={16} />
          </button>
        )}
      </div>

      {term.length >= 2 && (
        <div className="pb-results" role="listbox" aria-label="Productos encontrados">
          {loading && visible.length === 0 && <p className="pb-results-msg">Buscando…</p>}
          {!loading && visible.length === 0 && <p className="pb-results-msg">No encontramos productos con «{term}».</p>}
          {visible.map((v, i) => {
            const inBill = addedQty(v.id)
            return (
              <button
                key={v.id}
                type="button"
                role="option"
                aria-selected={i === active}
                className={`pb-result${i === active ? ' is-active' : ''}${inBill ? ' is-added' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => onAdd(v)}
              >
                <span className="pb-result-main">
                  <strong>
                    {v.product?.name} {v.name && <span className="muted">({v.name})</span>}
                  </strong>
                  <span className="pb-result-meta">
                    <span className="pb-sku">{v.sku}</span>
                    <span>Stock: {v.stock}</span>
                    {v.cost != null && <span>Último costo: {formatMoney(v.cost)}</span>}
                  </span>
                </span>
                <span className="pb-result-action">
                  {inBill ? (
                    <>
                      <Icon name="check" size={16} /> En la factura ({inBill}) · +1
                    </>
                  ) : (
                    <>
                      <Icon name="plus" size={16} /> Agregar
                    </>
                  )}
                </span>
              </button>
            )
          })}
          {visible.length > 0 && <p className="pb-results-tip">Usa ↑ ↓ y Enter para agregar sin el mouse. Puedes agregar varios seguidos.</p>}
        </div>
      )}
    </div>
  )
}

/** Ventana para crear un proveedor sin salir de la factura (con consulta de RUC). */
function SupplierDialog({ initial, onClose, onSaved }) {
  const isRuc = /^\d+$/.test(initial)
  const [data, setData] = useState({ ruc: isRuc ? initial : '', name: isRuc ? '' : initial, address: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const save = async () => {
    setSaving(true)
    try {
      const { data: supplier } = await api.post('/admin/suppliers', data)
      onSaved(supplier)
    } catch (err) {
      setErrors({ ...fieldErrors(err), general: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pb-dialog" role="dialog" aria-modal="true" aria-labelledby="pb-dialog-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pb-dialog-card">
        <header>
          <h2 id="pb-dialog-title">Crear proveedor</h2>
          <button type="button" className="adm-icon-btn" onClick={onClose} aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="pb-dialog-body">
          <label className="field" htmlFor="pb-new-ruc">
            <span>RUC</span>
          </label>
          <DocumentLookupField
            kind="ruc"
            id="pb-new-ruc"
            value={data.ruc}
            onChange={(v) => setData((d) => ({ ...d, ruc: v }))}
            onFound={(c) => setData({ ruc: c.ruc, name: c.name, address: fiscalAddress(c) })}
          />
          {errors.ruc && <small className="text-danger">{errors.ruc}</small>}
          <label className="field">
            <span>Razón social *</span>
            <input value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} autoFocus={!isRuc} />
            {errors.name && <small className="text-danger">{errors.name}</small>}
          </label>
          <label className="field">
            <span>Dirección</span>
            <input value={data.address} onChange={(e) => setData({ ...data, address: e.target.value })} placeholder="Opcional" />
          </label>
          {errors.general && !errors.ruc && !errors.name && <Alert>{errors.general}</Alert>}
        </div>
        <footer>
          <button type="button" className="btn" onClick={save} disabled={saving || !data.ruc || !data.name}>
            {saving ? 'Guardando…' : 'Guardar y usar'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
        </footer>
      </div>
    </div>
  )
}

/** Registro de una factura de compra, al estilo de la "factura de proveedor" de Odoo. */
export default function AdminPurchaseForm() {
  const navigate = useNavigate()
  const suppliers = useApi('/admin/suppliers', { per_page: 100 })
  const [restored] = useState(readDraft)
  const [form, setForm] = useState(() => restored?.form ?? emptyForm())
  const [lines, setLines] = useState(() => restored?.lines ?? [])
  const [tab, setTab] = useState('lines')
  const [dialog, setDialog] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [showRestored, setShowRestored] = useState(Boolean(restored))

  const filled = lines
  const supplierList = suppliers.data?.data ?? []

  // Guarda el borrador mientras se escribe.
  useEffect(() => {
    if (lines.length === 0) {
      localStorage.removeItem(DRAFT_KEY)
      return
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ form, lines }))
  }, [form, lines])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const addProduct = (variant) => {
    const existing = lines.find((l) => l.variant.id === variant.id)
    setLines(existing ? lines.map((l) => (l === existing ? { ...l, quantity: Number(l.quantity || 0) + 1 } : l)) : [...lines, newLine(variant)])
  }
  const addedQty = (variantId) => Number(lines.find((l) => l.variant.id === variantId)?.quantity ?? 0)

  const updateLine = (key, field, value) => setLines(lines.map((l) => (l.key === key ? { ...l, [field]: value } : l)))
  const stepQty = (key, delta) => setLines(lines.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Number(l.quantity || 0) + delta) } : l)))
  const removeLine = (key) => setLines(lines.filter((l) => l.key !== key))

  const amounts = filled.map(lineAmounts)
  const totals = amounts.reduce(
    (t, a) => ({ discount: t.discount + a.discount, subtotal: t.subtotal + a.subtotal, tax: t.tax + a.tax, total: t.total + a.total }),
    { discount: 0, subtotal: 0, tax: 0, total: 0 },
  )
  const units = filled.reduce((n, l) => n + Number(l.quantity || 0), 0)

  const discard = () => {
    if (filled.length > 0 && !window.confirm('¿Descartar esta factura? Se perderá lo que escribiste.')) return
    localStorage.removeItem(DRAFT_KEY)
    navigate('/admin/compras')
  }

  const startOver = () => {
    localStorage.removeItem(DRAFT_KEY)
    setForm(emptyForm())
    setLines([])
    setShowRestored(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setErrors({})
    try {
      const { data } = await api.post('/admin/purchases', {
        ...form,
        series: form.series.trim().toUpperCase(),
        number: form.number.trim(),
        items: filled.map((l) => ({
          variant_id: l.variant.id,
          quantity: Number(l.quantity),
          unit_cost: Number(l.unit_cost),
          discount_percent: Number(l.discount_percent || 0),
          tax_rate: Number(l.tax_rate),
        })),
      })
      localStorage.removeItem(DRAFT_KEY)
      navigate(`/admin/compras/${data.id}`, { replace: true, state: { created: true } })
    } catch (err) {
      setErrors(fieldErrors(err))
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  // Enter no envía la factura por accidente: solo el botón "Confirmar".
  const blockEnter = (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault()
  }

  const reference = form.series || form.number ? `${form.series.toUpperCase() || '—'}-${form.number || '—'}` : null
  const missing = !form.supplier_id
    ? 'Falta elegir el proveedor.'
    : !form.series.trim() || !form.number.trim()
      ? 'Falta el número de comprobante (serie y número).'
      : filled.length === 0
        ? 'Agrega al menos un producto.'
        : filled.some((l) => l.unit_cost === '' || !(Number(l.quantity) > 0))
          ? 'Revisa la cantidad y el precio de cada producto.'
          : null
  const canConfirm = missing === null

  return (
    <form className="pb" onSubmit={submit} onKeyDown={blockEnter}>
      {/* Barra de control: ruta, acciones y estado, como en Odoo. */}
      <div className="pb-control">
        <div className="pb-control-left">
          <nav className="pb-crumbs" aria-label="Ruta">
            <Link to="/admin/compras">Facturas de compra</Link>
            <Icon name="chevronRight" size={14} />
            <span>Nueva</span>
          </nav>
          <div className="pb-buttons">
            <button className="btn" disabled={saving || !canConfirm}>
              <Icon name="check" size={18} /> {saving ? 'Registrando…' : 'Confirmar'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={discard}>
              Descartar
            </button>
          </div>
        </div>
        <ol className="pb-status" aria-label="Estado">
          <li className="is-current">Borrador</li>
          <li>Registrada</li>
        </ol>
      </div>

      {showRestored && (
        <div className="pb-restored">
          <Icon name="clock" size={16} /> Recuperamos la factura que dejaste sin confirmar.
          <button type="button" onClick={startOver}>
            Empezar de nuevo
          </button>
        </div>
      )}

      <Alert>{error}</Alert>

      <div className="pb-sheet">
        <div className="pb-title">
          <span>Factura de proveedor</span>
          <h1>{reference ?? 'Borrador'}</h1>
        </div>

        <div className="pb-fields">
          <div className="pb-col">
            <div className="pb-field">
              <label htmlFor="pb-supplier">Proveedor</label>
              <SupplierField
                suppliers={supplierList}
                value={form.supplier_id}
                onChange={(id) => setForm({ ...form, supplier_id: id })}
                onCreate={(text) => setDialog(text)}
                error={errors.supplier_id}
              />
            </div>
            <div className="pb-field">
              <label htmlFor="pb-series">N.º de comprobante</label>
              <div>
                <div className="pb-ref">
                  <input
                    id="pb-series"
                    className={`pb-input${errors.series ? ' has-error' : ''}`}
                    value={form.series}
                    onChange={(e) => setForm({ ...form, series: e.target.value.toUpperCase() })}
                    placeholder="F001"
                    maxLength={10}
                    aria-label="Serie"
                  />
                  <span aria-hidden="true">–</span>
                  <input
                    className={`pb-input${errors.number ? ' has-error' : ''}`}
                    value={form.number}
                    onChange={set('number')}
                    placeholder="000123"
                    maxLength={20}
                    inputMode="numeric"
                    aria-label="Número"
                  />
                </div>
                {(errors.series || errors.number) && <small className="text-danger">{errors.number || errors.series}</small>}
              </div>
            </div>
          </div>

          <div className="pb-col">
            <div className="pb-field">
              <label htmlFor="pb-date">Fecha de emisión</label>
              <input id="pb-date" type="date" className="pb-input" value={form.issue_date} max={today()} onChange={set('issue_date')} />
            </div>
            <div className="pb-field">
              <span className="pb-label">Tipo de documento</span>
              <div className="pb-pills" role="radiogroup" aria-label="Tipo de documento">
                {Object.entries(PURCHASE_DOC_TYPES).map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={form.document_type === v}
                    className={form.document_type === v ? 'active' : ''}
                    onClick={() => setForm({ ...form, document_type: v })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="pb-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'lines'} className={tab === 'lines' ? 'active' : ''} onClick={() => setTab('lines')}>
            Productos {filled.length > 0 && <span className="pb-count">{filled.length}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'notes'} className={tab === 'notes' ? 'active' : ''} onClick={() => setTab('notes')}>
            Otra información
          </button>
        </div>

        {tab === 'lines' ? (
          <>
            <ProductSearch onAdd={addProduct} addedQty={addedQty} />

            {filled.length === 0 ? (
              <div className="pb-empty">
                <Icon name="box" size={28} />
                <strong>Aún no hay productos en esta factura</strong>
                <span>Búscalos arriba y pulsa «Agregar». Luego ajusta la cantidad y el precio de cada uno.</span>
              </div>
            ) : (
              <div className="pb-lines-wrap">
                <table className="pb-lines">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className="num">Cantidad</th>
                      <th className="num">Precio unit. (sin IGV)</th>
                      <th className="num">Desc.</th>
                      <th>Impuesto</th>
                      <th className="num">Subtotal</th>
                      <th aria-label="Quitar" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => {
                      const a = lineAmounts(l)
                      const after = l.variant.stock + Number(l.quantity || 0)
                      return (
                        <tr key={l.key}>
                          <td className="pb-product" data-label="Producto">
                            <strong>
                              {l.variant.product?.name} {l.variant.name && <span className="muted">({l.variant.name})</span>}
                            </strong>
                            <span className="pb-meta">
                              <span className="pb-sku">{l.variant.sku}</span>
                              <span className="pb-stock" title="Stock actual → stock después de registrar">
                                <Icon name="layers" size={13} /> Stock {l.variant.stock} → <b>{after}</b>
                              </span>
                            </span>
                          </td>
                          <td className="num" data-label="Cantidad">
                            <div className="pb-qty">
                              <button type="button" onClick={() => stepQty(l.key, -1)} disabled={Number(l.quantity) <= 1} aria-label="Restar 1">
                                <Icon name="minus" size={16} />
                              </button>
                              <input type="number" min="1" step="1" value={l.quantity} onChange={(e) => updateLine(l.key, 'quantity', e.target.value)} aria-label="Cantidad" />
                              <button type="button" onClick={() => stepQty(l.key, 1)} aria-label="Sumar 1">
                                <Icon name="plus" size={16} />
                              </button>
                            </div>
                          </td>
                          <td className="num" data-label="Precio unit. (sin IGV)">
                            <div className={`pb-affix${l.unit_cost === '' ? ' is-empty' : ''}`}>
                              <span>S/</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={l.unit_cost}
                                onChange={(e) => updateLine(l.key, 'unit_cost', e.target.value)}
                                placeholder="0.00"
                                aria-label="Precio unitario sin IGV"
                              />
                            </div>
                          </td>
                          <td className="num" data-label="Descuento">
                            <div className="pb-affix pb-affix-end">
                              <input type="number" min="0" max="100" step="0.01" value={l.discount_percent} onChange={(e) => updateLine(l.key, 'discount_percent', e.target.value)} aria-label="Descuento %" />
                              <span>%</span>
                            </div>
                          </td>
                          <td data-label="Impuesto">
                            <select className="pb-select" value={l.tax_rate} onChange={(e) => updateLine(l.key, 'tax_rate', Number(e.target.value))} aria-label="Impuesto">
                              {TAX_OPTIONS.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="num pb-subtotal" data-label="Subtotal">
                            {formatMoney(a.subtotal)}
                          </td>
                          <td className="pb-remove-cell">
                            <button type="button" className="pb-remove" onClick={() => removeLine(l.key)} aria-label="Quitar línea" title="Quitar">
                              <Icon name="trash" size={16} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {errors.items && <small className="text-danger">{errors.items}</small>}
            <p className="pb-help">Precios sin IGV, tal como vienen en la factura. El IGV se calcula solo según el impuesto de cada línea.</p>
          </>
        ) : (
          <label className="field pb-notes">
            <span>Notas internas</span>
            <textarea rows="5" value={form.notes} onChange={set('notes')} placeholder="Guía de remisión, condiciones de pago, observaciones…" />
          </label>
        )}

        <div className="pb-foot">
          <div className="pb-impact">
            <Icon name="box" size={20} />
            <div>
              <strong>Al confirmar</strong>
              <span>
                {filled.length > 0
                  ? `Entrarán ${units} unidades de ${filled.length} ${filled.length === 1 ? 'producto' : 'productos'} al stock y se actualizará su costo promedio.`
                  : 'Se sumarán las unidades al stock y se actualizará el costo promedio de cada producto.'}
              </span>
            </div>
          </div>
          <dl className="pb-totals">
            {totals.discount > 0 && (
              <div>
                <dt>Descuentos</dt>
                <dd>-{formatMoney(totals.discount)}</dd>
              </div>
            )}
            <div>
              <dt>Base imponible</dt>
              <dd>{formatMoney(totals.subtotal)}</dd>
            </div>
            <div>
              <dt>IGV</dt>
              <dd>{formatMoney(totals.tax)}</dd>
            </div>
            <div className="pb-total">
              <dt>Total</dt>
              <dd>{formatMoney(totals.total)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="pb-bottom-bar">
        <span className="muted small">{missing ?? 'Todo listo para registrar.'}</span>
        <button className="btn btn-lg" disabled={saving || !canConfirm}>
          <Icon name="check" size={18} /> {saving ? 'Registrando…' : `Confirmar compra · ${formatMoney(totals.total)}`}
        </button>
      </div>

      {dialog != null && (
        <SupplierDialog
          initial={dialog}
          onClose={() => setDialog(null)}
          onSaved={(supplier) => {
            suppliers.setData({ ...suppliers.data, data: [supplier, ...supplierList] })
            setForm((f) => ({ ...f, supplier_id: String(supplier.id) }))
            setDialog(null)
          }}
        />
      )}
    </form>
  )
}
