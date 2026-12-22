import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import Icon from '../../components/Icon'
import Loader from '../../components/Loader'
import ProductImage from '../../components/ProductImage'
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

const EMPTY_NEW_VARIANT = { sku: '', price: '', compare_price: '', cost: '', stock: '', weight: '' }
const MAX_PHOTOS = 8

/** Enlace a partir del nombre (sin tildes ni símbolos), como lo genera el servidor. */
const slugify = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Código sugerido: 4 letras de la marca (o del nombre) y 6 caracteres al azar. */
function suggestSku(brandName, productName) {
  const base = slugify(brandName || productName || 'prod').replace(/-/g, '').toUpperCase().slice(0, 4).padEnd(4, 'X')
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const random = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return `${base}-${random}`
}

const marginOf = (price, cost) => {
  const net = Number(price) / IGV
  if (!net || cost === '' || cost == null) return null
  return ((net - Number(cost)) / net) * 100
}

/** Categorías agrupadas por categoría principal, para el desplegable. */
function CategoryOptions({ categories }) {
  const parents = categories.filter((c) => !c.parent_id)
  return parents.map((parent) => (
    <optgroup key={parent.id} label={parent.name}>
      <option value={parent.id}>{parent.name} (general)</option>
      {categories
        .filter((c) => c.parent_id === parent.id)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
    </optgroup>
  ))
}

/** Vista previa de la tarjeta del producto tal como aparece en la tienda. */
function StorePreview({ name, brand, categorySlug, image, price, comparePrice }) {
  const priceNum = Number(price) || 0
  const compareNum = Number(comparePrice) || 0
  const discount = compareNum > priceNum && priceNum > 0 ? Math.round((1 - priceNum / compareNum) * 100) : 0
  return (
    <div className="pe-preview" aria-label="Vista previa en la tienda">
      <article className="product-card">
        {discount > 0 && <span className="discount-badge">-{discount}%</span>}
        <div className="product-card-img">
          <ProductImage src={image} alt={name} category={categorySlug} />
        </div>
        <div className="product-card-body">
          {brand && <span className="product-card-brand">{brand}</span>}
          <span className="product-card-name">{name || 'Nombre del producto'}</span>
          <div className="product-card-prices">
            <strong className="product-card-price">{priceNum > 0 ? formatMoney(priceNum) : 'S/ —'}</strong>
            {discount > 0 && <s className="compare-price">{formatMoney(compareNum)}</s>}
          </div>
          <span className="btn btn-block add-btn" aria-hidden="true">
            <Icon name="cart" size={18} /> Agregar al carrito
          </span>
        </div>
      </article>
    </div>
  )
}

/** Precio, costo y stock del producto nuevo (su variante principal). */
function NewPricing({ value, onChange, errors, brandName, productName }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value })
  const margin = marginOf(value.price, value.cost)
  const net = Number(value.price) / IGV
  const profit = value.cost !== '' && Number(value.price) > 0 ? net - Number(value.cost) : null
  const discount = Number(value.compare_price) > Number(value.price) && Number(value.price) > 0 ? Math.round((1 - value.price / value.compare_price) * 100) : null
  const err = (k) => errors[`variants.0.${k}`]

  return (
    <Section icon="cash" title="Precio y stock" hint="Lo que paga el cliente y cuántas unidades tienes hoy. Si tiene colores o capacidades, podrás agregar más variantes después.">
      <div className="pe-grid-3">
        <label className="field">
          <span>Precio de venta *</span>
          <div className={`pe-prefixed pe-prefixed-lg${err('price') ? ' has-error' : ''}`}>
            <span>S/</span>
            <input type="number" step="0.01" min="0" value={value.price} onChange={set('price')} required placeholder="0.00" />
          </div>
          <small className="muted">Con IGV incluido{Number(value.price) > 0 && ` · ${formatMoney(net)} sin IGV`}</small>
          {err('price') && <small className="text-danger">{err('price')}</small>}
        </label>
        <label className="field">
          <span>Precio anterior</span>
          <div className="pe-prefixed pe-prefixed-lg">
            <span>S/</span>
            <input type="number" step="0.01" min="0" value={value.compare_price} onChange={set('compare_price')} placeholder="Opcional" />
          </div>
          {discount ? <small className="pe-hint-ok">Se mostrará tachado con −{discount}%</small> : <small className="muted">Para mostrar una oferta</small>}
        </label>
        <label className="field">
          <span>Costo de compra</span>
          <div className="pe-prefixed pe-prefixed-lg">
            <span>S/</span>
            <input type="number" step="0.01" min="0" value={value.cost} onChange={set('cost')} placeholder="Sin IGV" />
          </div>
          <small className="muted">Sin IGV. Luego lo actualizan tus compras.</small>
        </label>
      </div>

      {margin != null && (
        <div className={`pe-margin${margin < 10 ? ' is-low' : ''}`}>
          <Icon name="trend" size={18} />
          <span>
            Ganas <strong>{formatMoney(profit)}</strong> por unidad · margen <strong>{margin.toFixed(1)}%</strong>
            {margin < 10 && ' — es bajo, revisa el precio'}
          </span>
        </div>
      )}

      <div className="pe-grid-3">
        <label className="field">
          <span>Código (SKU) *</span>
          <div className={`pe-sku${err('sku') ? ' has-error' : ''}`}>
            <input value={value.sku} onChange={(e) => onChange({ ...value, sku: e.target.value.toUpperCase() })} required placeholder="Ej. EZVI-C6N2K" />
            <button type="button" onClick={() => onChange({ ...value, sku: suggestSku(brandName, productName) })} title="Generar un código">
              <Icon name="bolt" size={15} /> Generar
            </button>
          </div>
          {err('sku') ? <small className="text-danger">{err('sku')}</small> : <small className="muted">Código único para buscarlo en caja y compras</small>}
        </label>
        <label className="field">
          <span>Stock inicial *</span>
          <div className="pe-prefixed pe-prefixed-end pe-prefixed-lg">
            <input type="number" min="0" step="1" value={value.stock} onChange={set('stock')} required placeholder="0" />
            <span>unid.</span>
          </div>
          <small className="muted">Queda registrado en el kardex. Si aún no llega, pon 0.</small>
        </label>
        <label className="field">
          <span>Peso</span>
          <div className="pe-prefixed pe-prefixed-end pe-prefixed-lg">
            <input type="number" min="0" step="0.001" value={value.weight} onChange={set('weight')} placeholder="Opcional" />
            <span>kg</span>
          </div>
          <small className="muted">Para calcular envíos en el futuro</small>
        </label>
      </div>
    </Section>
  )
}

/** Fotos elegidas antes de crear el producto: se suben al guardar. */
function NewPhotos({ photos, onChange }) {
  const [dragOver, setDragOver] = useState(false)

  const addFiles = (fileList) => {
    const files = [...fileList].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= 3 * 1024 * 1024)
    const room = MAX_PHOTOS - photos.length
    onChange([...photos, ...files.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }))])
  }
  const remove = (i) => {
    URL.revokeObjectURL(photos[i].url)
    onChange(photos.filter((_, j) => j !== i))
  }
  const makeCover = (i) => onChange([photos[i], ...photos.filter((_, j) => j !== i)])

  return (
    <Section icon="camera" title="Fotos" hint="La primera es la portada. Ideal: cuadradas, con fondo blanco y de distintos ángulos.">
      {photos.length > 0 && (
        <div className="pe-photos">
          {photos.map((ph, i) => (
            <figure key={ph.url} className={i === 0 ? 'is-cover' : ''}>
              <img src={ph.url} alt="" />
              {i === 0 ? (
                <span className="cover-badge">Portada</span>
              ) : (
                <button type="button" className="pe-photo-cover" onClick={() => makeCover(i)}>
                  Hacer portada
                </button>
              )}
              <button type="button" className="pe-photo-remove" onClick={() => remove(i)} aria-label="Quitar foto">
                <Icon name="close" size={14} />
              </button>
            </figure>
          ))}
        </div>
      )}
      {photos.length < MAX_PHOTOS && (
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
            addFiles(e.dataTransfer.files)
          }}
        >
          <Icon name="image" size={26} />
          <strong>Arrastra aquí las fotos o haz clic para elegirlas</strong>
          <span className="small muted">JPG, PNG o WEBP · máx. 3 MB cada una · hasta {MAX_PHOTOS} fotos</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      )}
    </Section>
  )
}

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
  const location = useLocation()

  const product = useApi(isNew ? null : `/admin/products/${id}`)
  const categories = useApi('/admin/categories')
  const brands = useApi('/admin/brands')

  const [form, setForm] = useState(EMPTY)
  const [newVariant, setNewVariant] = useState(EMPTY_NEW_VARIANT)
  const [photos, setPhotos] = useState([])
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState(() =>
    location.state?.created
      ? location.state.photoError
        ? { type: 'error', text: `Producto creado, pero las fotos no se pudieron subir: ${location.state.photoError}. Súbelas abajo.` }
        : { type: 'success', text: 'Producto creado con su precio, stock y fotos.' }
      : {},
  )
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
        const variant = {
          ...newVariant,
          name: null,
          compare_price: newVariant.compare_price === '' ? null : newVariant.compare_price,
          cost: newVariant.cost === '' ? null : newVariant.cost,
          weight: newVariant.weight === '' ? null : newVariant.weight,
          stock: newVariant.stock === '' ? 0 : newVariant.stock,
        }
        const { data } = await api.post('/admin/products', { ...payload, variants: [variant] })
        // Las fotos se suben después de crear el producto, en el orden elegido.
        let photoError = null
        if (photos.length > 0) {
          const body = new FormData()
          photos.forEach((ph) => body.append('images[]', ph.file))
          try {
            await api.post(`/admin/products/${data.id}/images`, body)
          } catch (err) {
            photoError = errorMessage(err)
          }
        }
        photos.forEach((ph) => URL.revokeObjectURL(ph.url))
        setPhotos([])
        setNewVariant(EMPTY_NEW_VARIANT)
        // La misma pantalla pasa a editar el producto creado: el aviso se muestra aquí mismo.
        setMsg(
          photoError
            ? { type: 'error', text: `Producto creado, pero las fotos no se pudieron subir: ${photoError}. Súbelas abajo.` }
            : { type: 'success', text: 'Producto creado con su precio, stock y fotos.' },
        )
        navigate(`/admin/productos/${data.id}`, { replace: true, state: { created: true, photoError } })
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
  const brandName = brands.data?.find((b) => String(b.id) === String(form.brand_id))?.name
  const categorySlug = categories.data?.find((c) => String(c.id) === String(form.category_id))?.slug
  const checklist = [
    { done: Boolean(form.name && form.category_id), label: 'Nombre y categoría' },
    { done: isNew ? Boolean(newVariant.price && newVariant.sku) : variants.length > 0, label: isNew ? 'Precio y código (SKU)' : 'Al menos una variante con precio' },
    { done: isNew ? photos.length > 0 : images.length > 0, label: 'Foto de portada' },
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
                  <input value={form.slug} onChange={set('slug')} placeholder={slugify(form.name) || 'se-genera-solo-con-el-nombre'} />
                </div>
                {errors.slug ? <small className="text-danger">{errors.slug}</small> : !form.slug && <small className="muted">Se crea solo a partir del nombre. Cámbialo solo si lo necesitas.</small>}
              </label>
              <div className="pe-grid-2">
                <label className="field">
                  <span>Categoría *</span>
                  <select value={form.category_id} onChange={set('category_id')} required>
                    <option value="">Selecciona…</option>
                    <CategoryOptions categories={categories.data ?? []} />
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

            {isNew && (
              <>
                <NewPricing value={newVariant} onChange={setNewVariant} errors={errors} brandName={brandName} productName={form.name} />
                <NewPhotos photos={photos} onChange={setPhotos} />
              </>
            )}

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

          {!isNew && p && (
            <>
              <Images product={p} onChange={product.reload} />
              <Variants product={p} onChange={product.reload} />
            </>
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
              {saving ? (isNew ? 'Creando producto…' : 'Guardando…') : isNew ? 'Crear producto' : dirty ? 'Guardar cambios' : 'Todo guardado'}
            </button>
            {isNew && <small className="muted pe-side-note">Se crea con su precio, stock y fotos en un solo paso.</small>}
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

          {isNew && (
            <div className="card pe-side-card">
              <h3>Así se verá en la tienda</h3>
              <StorePreview
                name={form.name}
                brand={brandName}
                categorySlug={categorySlug}
                image={photos[0]?.url}
                price={newVariant.price}
                comparePrice={newVariant.compare_price}
              />
            </div>
          )}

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
