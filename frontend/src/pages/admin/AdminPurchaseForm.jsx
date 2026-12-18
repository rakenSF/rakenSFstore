import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import DocumentLookupField from '../../components/DocumentLookupField'
import VariantPicker from '../../components/VariantPicker'
import useApi from '../../hooks/useApi'
import { fiscalAddress } from '../../utils/address'
import { formatMoney } from '../../utils/format'
import { PURCHASE_DOC_TYPES, TAX_OPTIONS, lineAmounts } from '../../utils/purchase'

const today = () => new Date().toISOString().slice(0, 10)
let lineKey = 0

/** Registro de una factura de compra con líneas estilo Odoo (cantidad, costo, % desc., impuesto). */
export default function AdminPurchaseForm() {
  const navigate = useNavigate()
  const suppliers = useApi('/admin/suppliers', { per_page: 100 })
  const [form, setForm] = useState({ supplier_id: '', document_type: 'factura', series: '', number: '', issue_date: today(), notes: '' })
  const [lines, setLines] = useState([])
  const [newSupplier, setNewSupplier] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const addLine = (variant) => {
    const existing = lines.find((l) => l.variant.id === variant.id)
    if (existing) {
      setLines(lines.map((l) => (l === existing ? { ...l, quantity: Number(l.quantity) + 1 } : l)))
      return
    }
    lineKey += 1
    setLines([
      ...lines,
      // Se sugiere el último costo conocido; el admin lo corrige según la factura.
      { key: lineKey, variant, quantity: 1, unit_cost: variant.cost ?? '', discount_percent: 0, tax_rate: 18 },
    ])
  }

  const updateLine = (key, field, value) => setLines(lines.map((l) => (l.key === key ? { ...l, [field]: value } : l)))

  const amounts = lines.map(lineAmounts)
  const totals = amounts.reduce(
    (t, a) => ({ discount: t.discount + a.discount, subtotal: t.subtotal + a.subtotal, tax: t.tax + a.tax, total: t.total + a.total }),
    { discount: 0, subtotal: 0, tax: 0, total: 0 },
  )

  const saveSupplier = async () => {
    try {
      const { data } = await api.post('/admin/suppliers', newSupplier)
      suppliers.setData({ ...suppliers.data, data: [data, ...(suppliers.data?.data ?? [])] })
      setForm({ ...form, supplier_id: String(data.id) })
      setNewSupplier(null)
      setErrors({})
    } catch (err) {
      setErrors(fieldErrors(err))
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setErrors({})
    try {
      const { data } = await api.post('/admin/purchases', {
        ...form,
        items: lines.map((l) => ({
          variant_id: l.variant.id,
          quantity: Number(l.quantity),
          unit_cost: Number(l.unit_cost),
          discount_percent: Number(l.discount_percent || 0),
          tax_rate: Number(l.tax_rate),
        })),
      })
      navigate(`/admin/compras/${data.id}`, { replace: true, state: { created: true } })
    } catch (err) {
      setErrors(fieldErrors(err))
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Link to="/admin/compras" className="small">
        ← Facturas de compra
      </Link>
      <h1>Registrar compra</h1>

      <form onSubmit={submit}>
        <div className="card purchase-head">
          <label className="field">
            <span>Proveedor *</span>
            <div className="row">
              <select className="grow" value={form.supplier_id} onChange={set('supplier_id')} required>
                <option value="">Selecciona…</option>
                {suppliers.data?.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — RUC {s.ruc}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNewSupplier({ ruc: '', name: '', address: '' })}>
                + Nuevo
              </button>
            </div>
            {errors.supplier_id && <small className="text-danger">{errors.supplier_id}</small>}
          </label>

          {newSupplier && (
            <div className="inline-form">
              <DocumentLookupField
                kind="ruc"
                id="new-supplier-ruc"
                compact
                placeholder="RUC del proveedor"
                value={newSupplier.ruc}
                onChange={(v) => setNewSupplier({ ...newSupplier, ruc: v })}
                onFound={(c) => setNewSupplier({ ruc: c.ruc, name: c.name, address: fiscalAddress(c) })}
              />
              <input className="grow" value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} placeholder="Razón social" />
              <input className="grow" value={newSupplier.address} onChange={(e) => setNewSupplier({ ...newSupplier, address: e.target.value })} placeholder="Dirección (opcional)" />
              <button type="button" className="btn btn-sm" onClick={saveSupplier}>
                Guardar proveedor
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNewSupplier(null)}>
                Cancelar
              </button>
              {(errors.ruc || errors.name) && <small className="text-danger">{errors.ruc || errors.name}</small>}
            </div>
          )}

          <div className="field-row field-row-4">
            <label className="field">
              <span>Tipo *</span>
              <select value={form.document_type} onChange={set('document_type')}>
                {Object.entries(PURCHASE_DOC_TYPES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Serie *</span>
              <input value={form.series} onChange={set('series')} placeholder="F001" maxLength={10} required />
              {errors.series && <small className="text-danger">{errors.series}</small>}
            </label>
            <label className="field">
              <span>Número *</span>
              <input value={form.number} onChange={set('number')} placeholder="000123" maxLength={20} required />
              {errors.number && <small className="text-danger">{errors.number}</small>}
            </label>
            <label className="field">
              <span>Fecha de emisión *</span>
              <input type="date" value={form.issue_date} max={today()} onChange={set('issue_date')} required />
            </label>
          </div>
        </div>

        <div className="card">
          <h3>Productos</h3>
          <VariantPicker onPick={addLine} placeholder="Agregar producto: escribe nombre o SKU…" />

          <div className="table-wrap">
            <table className="table purchase-lines">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Valor unit. (sin IGV)</th>
                  <th className="num">Desc. %</th>
                  <th>Impuesto</th>
                  <th className="num">Subtotal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.key}>
                    <td>
                      {l.variant.product?.name} {l.variant.name && <span className="muted">({l.variant.name})</span>}
                      <div className="muted small">
                        {l.variant.sku} · stock actual {l.variant.stock}
                        {l.variant.cost != null && ` · costo prom. ${formatMoney(l.variant.cost)}`}
                      </div>
                    </td>
                    <td className="num">
                      <input type="number" min="1" step="1" value={l.quantity} onChange={(e) => updateLine(l.key, 'quantity', e.target.value)} required />
                    </td>
                    <td className="num">
                      <input type="number" min="0" step="0.0001" value={l.unit_cost} onChange={(e) => updateLine(l.key, 'unit_cost', e.target.value)} required />
                    </td>
                    <td className="num">
                      <input type="number" min="0" max="100" step="0.01" value={l.discount_percent} onChange={(e) => updateLine(l.key, 'discount_percent', e.target.value)} />
                    </td>
                    <td>
                      <select value={l.tax_rate} onChange={(e) => updateLine(l.key, 'tax_rate', Number(e.target.value))}>
                        {TAX_OPTIONS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="num">{formatMoney(amounts[i].subtotal)}</td>
                    <td>
                      <button type="button" className="icon-btn" onClick={() => setLines(lines.filter((x) => x.key !== l.key))} aria-label="Quitar línea">
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
                {lines.length === 0 && (
                  <tr>
                    <td colSpan="7" className="muted">
                      Busca y agrega los productos de la factura.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {errors.items && <small className="text-danger">{errors.items}</small>}

          <div className="purchase-bottom">
            <label className="field grow">
              <span>Notas</span>
              <textarea rows="3" value={form.notes} onChange={set('notes')} placeholder="Guía de remisión, condiciones de pago…" />
            </label>
            <div className="purchase-totals">
              <div className="summary-row">
                <span>Descuentos</span>
                <span>-{formatMoney(totals.discount)}</span>
              </div>
              <div className="summary-row">
                <span>Base imponible</span>
                <span>{formatMoney(totals.subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>IGV</span>
                <span>{formatMoney(totals.tax)}</span>
              </div>
              <div className="summary-row total">
                <span>Total</span>
                <strong>{formatMoney(totals.total)}</strong>
              </div>
            </div>
          </div>
        </div>

        <Alert>{error}</Alert>
        <div className="row">
          <button className="btn btn-lg" disabled={saving || lines.length === 0}>
            {saving ? 'Registrando…' : 'Registrar compra y actualizar stock'}
          </button>
          <Link to="/admin/compras" className="btn btn-ghost">
            Cancelar
          </Link>
        </div>
      </form>
    </>
  )
}
