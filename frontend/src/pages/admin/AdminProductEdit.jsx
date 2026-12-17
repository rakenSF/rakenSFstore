import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'

const EMPTY = { name: '', slug: '', category_id: '', brand_id: '', description: '', active: true }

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
    const p = product.data
    if (p) {
      setForm({
        name: p.name,
        slug: p.slug,
        category_id: p.category?.id ?? '',
        brand_id: p.brand?.id ?? '',
        description: p.description ?? '',
        active: p.active,
      })
    }
  }, [product.data])

  if (product.loading) return <Loader />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setMsg({})
    const payload = { ...form, brand_id: form.brand_id || null, slug: form.slug || null }
    try {
      if (isNew) {
        const { data } = await api.post('/admin/products', payload)
        navigate(`/admin/productos/${data.id}`, { replace: true })
      } else {
        const { data } = await api.put(`/admin/products/${id}`, payload)
        product.setData(data)
        setMsg({ type: 'success', text: 'Producto guardado.' })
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

  return (
    <>
      <Link to="/admin/productos" className="small">
        ← Productos
      </Link>
      <div className="section-head">
        <h1>{isNew ? 'Nuevo producto' : form.name}</h1>
        {!isNew && (
          <div className="row">
            {form.active && (
              <Link to={`/producto/${product.data?.slug}`} className="btn btn-ghost btn-sm" target="_blank">
                Ver en tienda
              </Link>
            )}
            <button className="btn btn-danger btn-sm" onClick={destroy}>
              Eliminar
            </button>
          </div>
        )}
      </div>
      <Alert type={msg.type}>{msg.text}</Alert>

      <form className="form card" onSubmit={save}>
        <label className="field">
          <span>Nombre</span>
          <input value={form.name} onChange={set('name')} required />
          {errors.name && <small className="text-danger">{errors.name}</small>}
        </label>
        <label className="field">
          <span>Slug (URL) — se genera solo si lo dejas vacío</span>
          <input value={form.slug} onChange={set('slug')} />
          {errors.slug && <small className="text-danger">{errors.slug}</small>}
        </label>
        <div className="row">
          <label className="field grow">
            <span>Categoría</span>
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
          <label className="field grow">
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
        <label className="field">
          <span>Descripción</span>
          <textarea rows="5" value={form.description} onChange={set('description')} />
        </label>
        <label className="check">
          <input type="checkbox" checked={form.active} onChange={set('active')} />
          Visible en la tienda
        </label>
        <button className="btn" disabled={saving}>
          {saving ? 'Guardando…' : isNew ? 'Crear y continuar' : 'Guardar cambios'}
        </button>
        {isNew && <p className="muted small">Después de crearlo podrás agregar variantes (precio y stock) e imágenes.</p>}
      </form>

      {!isNew && product.data && (
        <>
          <Variants product={product.data} onChange={product.reload} />
          <Images product={product.data} onChange={product.reload} />
        </>
      )}
    </>
  )
}

const EMPTY_VARIANT = { name: '', sku: '', price: '', stock: '', weight: '' }

function Variants({ product, onChange }) {
  const [editing, setEditing] = useState(null) // null | 'new' | id
  const [form, setForm] = useState(EMPTY_VARIANT)
  const [msg, setMsg] = useState('')

  const start = (v) => {
    setMsg('')
    setEditing(v ? v.id : 'new')
    setForm(v ? { name: v.name ?? '', sku: v.sku, price: v.price, stock: v.stock, weight: v.weight ?? '' } : EMPTY_VARIANT)
  }

  const save = async (e) => {
    e.preventDefault()
    const payload = { ...form, weight: form.weight === '' ? null : form.weight }
    try {
      if (editing === 'new') await api.post(`/admin/products/${product.id}/variants`, payload)
      else await api.put(`/admin/variants/${editing}`, payload)
      setEditing(null)
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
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

  // Los inputs están en celdas de tabla; form="variant-form" los asocia al <form> (incluida la validación).
  const formRow = (key) => (
    <tr key={key}>
      <td>
        <input form="variant-form" value={form.name} onChange={set('name')} placeholder="Ej. Talla M" />
      </td>
      <td>
        <input form="variant-form" value={form.sku} onChange={set('sku')} required />
      </td>
      <td>
        <input form="variant-form" type="number" step="0.01" min="0" value={form.price} onChange={set('price')} required />
      </td>
      <td>
        <input form="variant-form" type="number" min="0" value={form.stock} onChange={set('stock')} required />
      </td>
      <td>
        <input form="variant-form" type="number" step="0.001" min="0" value={form.weight} onChange={set('weight')} />
      </td>
      <td className="nowrap">
        <button className="btn btn-sm" form="variant-form">
          Guardar
        </button>{' '}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
          ✕
        </button>
      </td>
    </tr>
  )

  return (
    <div className="card">
      <div className="section-head">
        <h3>Variantes (precio y stock)</h3>
        {!editing && (
          <button className="btn btn-sm" onClick={() => start(null)}>
            + Variante
          </button>
        )}
      </div>
      <Alert>{msg}</Alert>
      <form id="variant-form" onSubmit={save} />
      <div className="table-wrap">
        <table className="table table-inputs">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>SKU</th>
              <th>Precio (S/)</th>
              <th>Stock</th>
              <th>Peso (kg)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {product.variants.map((v) =>
              editing === v.id ? (
                formRow(v.id)
              ) : (
                <tr key={v.id}>
                  <td>{v.name ?? '—'}</td>
                  <td>{v.sku}</td>
                  <td>{v.price.toFixed(2)}</td>
                  <td className={v.stock === 0 ? 'text-danger' : ''}>{v.stock}</td>
                  <td>{v.weight ?? '—'}</td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => start(v)}>
                      Editar
                    </button>{' '}
                    <button className="link-btn text-danger" onClick={() => remove(v)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ),
            )}
            {editing === 'new' && formRow('new')}
            {product.variants.length === 0 && editing !== 'new' && (
              <tr>
                <td colSpan="6" className="muted">
                  Sin variantes: el producto no aparecerá en la tienda hasta que agregues al menos una.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Images({ product, onChange }) {
  const [msg, setMsg] = useState('')
  const [uploading, setUploading] = useState(false)

  const upload = async (e) => {
    const files = [...e.target.files]
    if (!files.length) return
    const body = new FormData()
    files.forEach((f) => body.append('images[]', f))
    setUploading(true)
    setMsg('')
    try {
      await api.post(`/admin/products/${product.id}/images`, body)
      onChange()
    } catch (err) {
      setMsg(errorMessage(err))
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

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
    <div className="card">
      <h3>Imágenes</h3>
      <Alert>{msg}</Alert>
      <div className="image-grid">
        {product.images.map((img) => (
          <div key={img.id} className="image-item">
            <img src={img.url} alt="" />
            <button className="btn btn-danger btn-sm" onClick={() => remove(img)}>
              Eliminar
            </button>
          </div>
        ))}
      </div>
      <label className="btn btn-ghost btn-sm file-btn">
        {uploading ? 'Subiendo…' : '+ Subir imágenes (JPG, PNG, WEBP · máx. 3 MB)'}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={upload} disabled={uploading} />
      </label>
    </div>
  )
}
