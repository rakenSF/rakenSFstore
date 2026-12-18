import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import Icon from '../../components/Icon'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'
import { formatMoney } from '../../utils/format'

const EMPTY = { name: '', slug: '', category_id: '', brand_id: '', description: '', highlights: [], specs: [], active: true }
const MAX_HIGHLIGHTS = 8
const IGV = 1.18
const SPEC_SUGGESTIONS = [
  'Tipo de cámara',
  'Resolución',
  'Protección',
  'Almacenamiento',
  'Conectividad',
  'Cobertura',
  'Potencia',
  'Puertos',
  'Capacidad',
  'Tomacorrientes',
  'Material',
  'Color',
  'Autonomía',
  'Garantía',
]

const toForm = (p) => ({
  name: p.name,
  slug: p.slug,
  category_id: p.category?.id ?? '',
  brand_id: p.brand?.id ?? '',
  description: p.description ?? '',
  highlights: p.highlights ?? [],
  specs: p.specs ?? [],
  active: p.active,
})

/** Sección con título, ayuda y contenido. */
function Section({ icon, title, hint, aside, children }) {
  return (
    <section className="card pe-section">
      <header className="pe-section-head">
        <span className="pe-section-icon">
          <Icon name={icon} size={18} />
        </span>
        <div className="grow">
          <h2>{title}</h2>
          {hint && <p className="muted small">{hint}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  )
}

export default function AdminProductEdit() {
  const { id } = useParams()
  const isNew = id === 'nuevo'
  const navigate = useNavigate()

  const product = useApi(isNew ? null : `/admin/products/${id}`)
  const categories = useApi('/admin/categories')
  const brands = useApi('/admin/brands')

  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (product.data) setForm(toForm(product.data))
  }, [product.data])

  const saved = useMemo(() => (product.data ? toForm(product.data) : EMPTY), [product.data])
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)

  if (product.loading) return <Loader />

  const p = product.data
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const setList = (k, list) => setForm({ ...form, [k]: list })

  const save = async (e) => {
    e?.preventDefault()
    setSaving(true)
    setErrors({})
    setMsg({})
    const payload = {
      ...form,
      brand_id: form.brand_id || null,
      slug: form.slug || null,
      highlights: form.highlights.map((h) => h.trim()).filter(Boolean),
      specs: form.specs.filter((sp) => sp.name.trim() && sp.value.trim()),
    }
    try {
      if (isNew) {
        const { data } = await api.post('/admin/products', payload)
        navigate(`/admin/productos/${data.id}`, { replace: true })
      } else {
        const { data } = await api.put(`/admin/products/${id}`, payload)
        product.setData(data)
        setMsg({ type: 'success', text: 'Cambios guardados.' })
      }
    } catch (err) {
      setErrors(fieldErrors(err))
      setMsg({ type: 'error', text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const destroy = async () => {
    if (!confirm('¿Eliminar este producto? Esta acción no se puede deshacer.')) return
    try {
      await api.delete(`/admin/products/${id}`)
      navigate('/admin/productos')
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  const variants = p?.variants ?? []
  const images = p?.images ?? []
  const prices = variants.map((v) => v.price)
  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0)
  const checklist = [
    { done: Boolean(form.name && form.category_id), label: 'Nombre y categoría' },
    { done: variants.length > 0, label: 'Al menos una variante con precio' },
    { done: images.length > 0, label: 'Foto de portada' },
    { done: form.description.trim().length >= 40, label: 'Descripción' },
    { done: form.specs.some((sp) => sp.name && sp.value), label: 'Especificaciones' },
  ]
  const progress = checklist.filter((c) => c.done).length

  return (
    <div className="product-editor">
      <div className="pe-top">
        <Link to="/admin/productos" className="pe-back">
          <Icon name="chevronLeft" size={16} /> Productos
        </Link>
        <div className="pe-title">
          <h1>{isNew ? 'Nuevo producto' : form.name || 'Sin nombre'}</h1>
          {!isNew && <span className={`pe-status ${p?.active ? 'on' : 'off'}`}>{p?.active ? 'Publicado' : 'Oculto'}</span>}
          {dirty && !isNew && <span className="pe-dirty">Cambios sin guardar</span>}
        </div>
      </div>
      <Alert type={msg.type}>{msg.text}</Alert>

      <div className="pe-layout">
        <div className="pe-main">
          <form id="product-form" onSubmit={save} className="pe-form">
            <Section icon="tag" title="Información básica" hint="Lo que el cliente ve primero en la tienda y en el buscador.">
              <label className="field">
                <span>Nombre del producto *</span>
                <input value={form.name} onChange={set('name')} required placeholder="Ej. Cámara EZVIZ C6N 360° 2K" />
                {errors.name && <small className="text-danger">{errors.name}</small>}
              </label>
              <label className="field">
                <span>Enlace (URL)</span>
                <div className="pe-prefixed">
                  <span>/producto/</span>
                  <input value={form.slug} onChange={set('slug')} placeholder="se-genera-solo-con-el-nombre" />
                </div>
                {errors.slug && <small className="text-danger">{errors.slug}</small>}
              </label>
              <div className="pe-grid-2">
                <label className="field">
                  <span>Categoría *</span>
                  <select value={form.category_id} onChange={set('category_id')} required>
                    <option value="">Selecciona…</option>
                    {categories.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.parent ? `${c.parent.name} › ` : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {errors.category_id && <small className="text-danger">{errors.category_id}</small>}
                </label>
                <label className="field">
                  <span>Marca</span>
                  <select value={form.brand_id} onChange={set('brand_id')}>
                    <option value="">Sin marca</option>
                    {brands.data?.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </Section>

            <Section icon="list" title="Descripción" hint="Cuenta para qué sirve y por qué conviene. Aparece en la pestaña «Descripción» de la ficha.">
              <label className="field">
                <textarea rows="6" value={form.description} onChange={set('description')} placeholder="Ej. Vigila tu casa en 360° con resolución 2K…" />
                <small className="muted pe-counter">{form.description.length} caracteres</small>
              </label>

              <div className="pe-subhead">
                <strong>Características destacadas</strong>
                <span className="muted small">
                  Se muestran junto al precio con un ✓ · {form.highlights.length}/{MAX_HIGHLIGHTS}
                </span>
              </div>
              <ul className="pe-list">
                {form.highlights.map((h, i) => (
                  <li key={i} className="pe-list-row">
                    <Icon name="check" size={16} />
                    <input
                      value={h}
                      onChange={(e) => setList('highlights', form.highlights.map((x, j) => (j === i ? e.target.value : x)))}
                      placeholder="Ej. Visión nocturna a color"
                      aria-label={`Característica ${i + 1}`}
                    />
                    <button type="button" className="icon-btn" onClick={() => setList('highlights', form.highlights.filter((_, j) => j !== i))} aria-label="Quitar">
                      <Icon name="close" size={15} />
                    </button>
                  </li>
                ))}
              </ul>
              {form.highlights.length < MAX_HIGHLIGHTS && (
                <button type="button" className="pe-add" onClick={() => setList('highlights', [...form.highlights, ''])}>
                  <Icon name="plus" size={15} /> Agregar característica
                </button>
              )}
              {errors.highlights && <small className="text-danger">{errors.highlights}</small>}
            </Section>

            <Section
              icon="grid"
              title="Especificaciones técnicas"
              hint="Tabla de la ficha del producto. Algunas también sirven como filtros del catálogo (ej. Tipo de cámara: Interior)."
            >
              {form.specs.length > 0 && (
                <div className="pe-specs">
                  <div className="pe-specs-head">
                    <span>Característica</span>
                    <span>Valor</span>
                    <span />
                  </div>
                  {form.specs.map((sp, i) => (
                    <div key={i} className="pe-specs-row">
                      <input
                        list="spec-names"
                        value={sp.name}
                        onChange={(e) => setList('specs', form.specs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                        placeholder="Ej. Resolución"
                        aria-label="Nombre de la especificación"
                      />
                      <input
                        value={sp.value}
                        onChange={(e) => setList('specs', form.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                        placeholder="Ej. 2K (2304 × 1296)"
                        aria-label="Valor de la especificación"
                      />
                      <button type="button" className="icon-btn" onClick={() => setList('specs', form.specs.filter((_, j) => j !== i))} aria-label="Quitar especificación">
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <datalist id="spec-names">
                {SPEC_SUGGESTIONS.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <button type="button" className="pe-add" onClick={() => setList('specs', [...form.specs, { name: '', value: '' }])}>
                <Icon name="plus" size={15} /> Agregar especificación
              </button>
              {errors.specs && <small className="text-danger">{errors.specs}</small>}
            </Section>
          </form>

          {isNew ? (
            <div className="pe-next card">
              <Icon name="box" size={22} />
              <div>
                <strong>Siguiente paso: precio, stock e imágenes</strong>
                <p className="muted small">Crea el producto y podrás agregar sus variantes (precio y stock) y las fotos.</p>
              </div>
            </div>
          ) : (
            p && (
              <>
                <Images product={p} onChange={product.reload} />
                <Variants product={p} onChange={product.reload} />
              </>
            )
          )}
        </div>

        <aside className="pe-side">
          <div className="card pe-side-card">
            <h3>Publicación</h3>
            <label className="switch-row pe-visible">
              <span>
                <strong>Visible en la tienda</strong>
                <small className="muted">{form.active ? 'Los clientes pueden verlo y comprarlo.' : 'Solo lo ves tú en el panel.'}</small>
              </span>
              <input type="checkbox" role="switch" checked={form.active} onChange={set('active')} />
            </label>
            <button className="btn btn-block" form="product-form" disabled={saving || (!isNew && !dirty)}>
              {saving ? 'Guardando…' : isNew ? 'Crear producto' : dirty ? 'Guardar cambios' : 'Todo guardado'}
            </button>
            {!isNew && (
              <div className="pe-side-links">
                {p?.active && (
                  <Link to={`/producto/${p.slug}`} target="_blank" className="btn btn-ghost btn-sm">
                    <Icon name="eye" size={15} /> Ver en tienda
                  </Link>
                )}
                <button type="button" className="btn btn-ghost btn-sm pe-danger" onClick={destroy}>
                  <Icon name="trash" size={15} /> Eliminar
                </button>
              </div>
            )}
          </div>

          {!isNew && p && (
            <div className="card pe-side-card">
              <h3>Resumen</h3>
              <div className="pe-cover">
                {images[0] ? <img src={images[0].url} alt="" /> : <Icon name="camera" size={34} />}
              </div>
              <dl className="pe-stats">
                <div>
                  <dt>Precio</dt>
                  <dd>
                    {prices.length === 0
                      ? '—'
                      : Math.min(...prices) === Math.max(...prices)
                        ? formatMoney(prices[0])
                        : `${formatMoney(Math.min(...prices))} – ${formatMoney(Math.max(...prices))}`}
                  </dd>
                </div>
                <div>
                  <dt>Stock total</dt>
                  <dd className={totalStock === 0 ? 'text-danger' : ''}>{totalStock} u.</dd>
                </div>
                <div>
                  <dt>Variantes</dt>
                  <dd>{variants.length}</dd>
                </div>
                <div>
                  <dt>Fotos</dt>
                  <dd>{images.length}</dd>
                </div>
              </dl>
            </div>
          )}

          <div className="card pe-side-card">
            <h3>
              Ficha completa <span className="muted small">{progress}/{checklist.length}</span>
            </h3>
            <div className="pe-progress">
              <span style={{ width: `${(progress / checklist.length) * 100}%` }} />
            </div>
            <ul className="pe-checklist">
              {checklist.map((c) => (
                <li key={c.label} className={c.done ? 'done' : ''}>
                  <Icon name={c.done ? 'checkCircle' : 'clock'} size={16} />
                  {c.label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

const EMPTY_VARIANT = { name: '', sku: '', price: '', compare_price: '', cost: '', stock: '', weight: '' }

const marginOf = (price, cost) => {
  const net = Number(price) / IGV
  if (!net || cost === '' || cost == null) return null
  return ((net - Number(cost)) / net) * 100
}

function Variants({ product, onChange }) {
  const [editing, setEditing] = useState(product.variants.length === 0 ? 'new' : null) // null | 'new' | id
  const [form, setForm] = useState(EMPTY_VARIANT)
  const [msg, setMsg] = useState('')
  const [saving, setSaving] = useState(false)

  const start = (v) => {
    setMsg('')
    setEditing(v ? v.id : 'new')
    setForm(
      v
        ? { name: v.name ?? '', sku: v.sku, price: v.price, compare_price: v.compare_price ?? '', cost: v.cost ?? '', stock: v.stock, weight: v.weight ?? '' }
        : EMPTY_VARIANT,
    )
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    const payload = {
      ...form,
      weight: form.weight === '' ? null : form.weight,
      compare_price: form.compare_price === '' ? null : form.compare_price,
      cost: form.cost === '' ? null : form.cost,
    }
    try {
      if (editing === 'new') await api.post(`/admin/products/${product.id}/variants`, payload)
      else await api.put(`/admin/variants/${editing}`, payload)
      setEditing(null)
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (v) => {
    if (!confirm(`¿Eliminar la variante ${v.sku}?`)) return
    try {
      await api.delete(`/admin/variants/${v.id}`)
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const margin = marginOf(form.price, form.cost)
  const discount = form.compare_price && Number(form.compare_price) > Number(form.price) ? Math.round((1 - form.price / form.compare_price) * 100) : null

  const editor = (
    <form className="variant-editor" onSubmit={save}>
      <div className="variant-editor-title">
        <strong>{editing === 'new' ? 'Nueva variante' : 'Editar variante'}</strong>
        <span className="muted small">Cada variante tiene su propio precio, stock y código (SKU).</span>
      </div>
      <div className="variant-editor-grid">
        <fieldset>
          <legend>Identificación</legend>
          <label className="field">
            <span>Nombre de la variante</span>
            <input value={form.name} onChange={set('name')} placeholder="Ej. Negro / 64 GB (opcional)" />
          </label>
          <label className="field">
            <span>SKU (código) *</span>
            <input value={form.sku} onChange={set('sku')} required placeholder="Ej. EZ-C6N-2K" />
          </label>
        </fieldset>
        <fieldset>
          <legend>Precio</legend>
          <label className="field">
            <span>Precio de venta (con IGV) *</span>
            <div className="pe-prefixed">
              <span>S/</span>
              <input type="number" step="0.01" min="0" value={form.price} onChange={set('price')} required />
            </div>
          </label>
          <label className="field">
            <span>Precio anterior (tachado)</span>
            <div className="pe-prefixed">
              <span>S/</span>
              <input type="number" step="0.01" min="0" value={form.compare_price} onChange={set('compare_price')} placeholder="Opcional" />
            </div>
            {discount > 0 && <small className="pe-hint-ok">Se mostrará −{discount}%</small>}
          </label>
          <label className="field">
            <span>Costo (sin IGV)</span>
            <div className="pe-prefixed">
              <span>S/</span>
              <input type="number" step="0.0001" min="0" value={form.cost} onChange={set('cost')} placeholder="Se actualiza con las compras" />
            </div>
            {margin != null && <small className={margin < 10 ? 'text-danger' : 'pe-hint-ok'}>Margen: {margin.toFixed(1)}%</small>}
          </label>
        </fieldset>
        <fieldset>
          <legend>Inventario y envío</legend>
          <label className="field">
            <span>Stock (unidades) *</span>
            <input type="number" min="0" value={form.stock} onChange={set('stock')} required />
          </label>
          <label className="field">
            <span>Peso (kg)</span>
            <input type="number" step="0.001" min="0" value={form.weight} onChange={set('weight')} placeholder="Ej. 0.35" />
          </label>
        </fieldset>
      </div>
      <div className="variant-editor-actions">
        {product.variants.length > 0 && (
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
            Cancelar
          </button>
        )}
        <button className="btn" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar variante'}
        </button>
      </div>
    </form>
  )

  return (
    <Section
      icon="box"
      title="Precio y stock"
      hint="Si el producto tiene colores o capacidades distintas, crea una variante por cada uno."
      aside={
        !editing && (
          <button className="btn btn-sm" onClick={() => start(null)}>
            <Icon name="plus" size={15} /> Variante
          </button>
        )
      }
    >
      <Alert>{msg}</Alert>
      {product.variants.length === 0 && editing !== 'new' && (
        <p className="pe-warning">Sin variantes: el producto no aparecerá en la tienda hasta que agregues al menos una.</p>
      )}
      <div className="variant-list">
        {product.variants.map((v) => {
          if (editing === v.id) return <div key={v.id}>{editor}</div>
          const m = marginOf(v.price, v.cost)
          return (
            <div key={v.id} className="variant-card">
              <div className="variant-card-main">
                <strong>{v.name || 'Única'}</strong>
                <span className="muted small">SKU {v.sku}</span>
              </div>
              <div className="variant-card-price">
                <strong>{formatMoney(v.price)}</strong>
                {v.compare_price > v.price && <s className="muted small">{formatMoney(v.compare_price)}</s>}
              </div>
              <div className="variant-card-meta">
                <span className={`stock-pill ${v.stock === 0 ? 'out' : v.stock <= 5 ? 'low' : 'ok'}`}>{v.stock === 0 ? 'Agotado' : `${v.stock} en stock`}</span>
                {m != null && <span className="muted small">Margen {m.toFixed(0)}%</span>}
              </div>
              <div className="variant-card-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => start(v)}>
                  Editar
                </button>
                <button className="icon-btn pe-danger" onClick={() => remove(v)} aria-label="Eliminar variante" title="Eliminar">
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>
          )
        })}
        {editing === 'new' && editor}
      </div>
    </Section>
  )
}

function Images({ product, onChange }) {
  const [msg, setMsg] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const images = product.images

  const upload = async (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    const body = new FormData()
    files.slice(0, 8).forEach((f) => body.append('images[]', f))
    setUploading(true)
    setMsg('')
    try {
      await api.post(`/admin/products/${product.id}/images`, body)
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  const reorder = async (ids) => {
    try {
      await api.patch(`/admin/products/${product.id}/images/order`, { ids })
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  const move = (index, delta) => {
    const ids = images.map((img) => img.id)
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    reorder(ids)
  }

  const makeCover = (index) => reorder([images[index].id, ...images.filter((_, i) => i !== index).map((img) => img.id)])

  const remove = async (img) => {
    if (!confirm('¿Eliminar esta imagen?')) return
    try {
      await api.delete(`/admin/images/${img.id}`)
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
    }
  }

  return (
    <Section icon="camera" title="Fotos" hint="La primera es la portada. Agrega fotos de distintos ángulos para el carrusel de la ficha.">
      <Alert>{msg}</Alert>

      {images.length > 0 && (
        <div className="image-grid product-images-admin">
          {images.map((img, i) => (
            <div key={img.id} className={`image-item${i === 0 ? ' is-cover' : ''}`}>
              {i === 0 && <span className="cover-badge">Portada</span>}
              <button type="button" className="image-remove" onClick={() => remove(img)} aria-label="Eliminar imagen">
                <Icon name="trash" size={15} />
              </button>
              <img src={img.url} alt="" />
              <div className="image-item-actions">
                <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Mover a la izquierda">
                  <Icon name="chevronLeft" size={16} />
                </button>
                {i > 0 ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => makeCover(i)}>
                    Hacer portada
                  </button>
                ) : (
                  <span className="small muted">Principal</span>
                )}
                <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Mover a la derecha">
                  <Icon name="chevronRight" size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <label
        className={`image-drop${dragOver ? ' drag-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          upload(e.dataTransfer.files)
        }}
      >
        <strong>{uploading ? 'Subiendo…' : 'Arrastra aquí las fotos o haz clic para elegirlas'}</strong>
        <span className="small muted">JPG, PNG o WEBP · máx. 3 MB cada una · hasta 8 a la vez · ideal cuadradas con fondo blanco</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          disabled={uploading}
          onChange={(e) => {
            upload(e.target.files)
            e.target.value = ''
          }}
        />
      </label>
    </Section>
  )
}
