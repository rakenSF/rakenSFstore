import { useRef, useState } from 'react'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import BannerCropper from '../../components/BannerCropper'
import CategoryImagesManager from '../../components/CategoryImagesManager'
import Icon from '../../components/Icon'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'

const EMPTY = { id: null, placement: 'hero', title: '', link: '', starts_at: '', ends_at: '', active: true, image: null }

/** Fecha ISO → valor de <input type="datetime-local"> en hora local. */
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function statusOf(b) {
  const now = Date.now()
  if (!b.active) return ['Inactivo', 'off']
  if (b.starts_at && new Date(b.starts_at) > now) return ['Programado', 'scheduled']
  if (b.ends_at && new Date(b.ends_at) < now) return ['Vencido', 'off']
  return ['Visible', 'on']
}

const LINK_SUGGESTIONS = [
  '/catalogo',
  '/catalogo?on_sale=1',
  '/catalogo?category=camaras-y-seguridad',
  '/catalogo?category=estabilizadores-y-energia',
  '/catalogo?category=electrohogar',
  '/catalogo?category=accesorios-ugreen',
  '/catalogo?category=redes-y-conectividad',
  '/catalogo?category=tecnologia',
]

export default function AdminBanners() {
  const { data, setData, loading, error, reload } = useApi('/admin/banners')
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState({})
  const [saving, setSaving] = useState(false)
  const cropRef = useRef(null)

  if (loading) return <Loader />
  if (error) return <Alert>{error}</Alert>

  const sizes = data?.sizes ?? {}
  const banners = data?.data ?? []
  const size = form ? sizes[form.placement] : null

  const openNew = (placement = 'hero') => {
    setErrors({})
    setMsg({})
    setForm({ ...EMPTY, placement })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openEdit = (b) => {
    setErrors({})
    setMsg({})
    setForm({ ...b, link: b.link ?? '', starts_at: toLocalInput(b.starts_at), ends_at: toLocalInput(b.ends_at) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setMsg({})
    try {
      const body = new FormData()
      if (!form.id) body.append('placement', form.placement)
      body.append('title', form.title)
      body.append('link', form.link)
      body.append('starts_at', form.starts_at)
      body.append('ends_at', form.ends_at)
      body.append('active', form.active ? '1' : '0')

      const blobs = await cropRef.current?.exportBlobs()
      if (blobs) {
        body.append('image', blobs.image, 'banner.jpg')
        body.append('image_mobile', blobs.mobile, 'banner-movil.jpg')
      } else if (!form.id) {
        setErrors({ image: 'Sube la imagen del banner.' })
        setSaving(false)
        return
      }

      if (form.id) await api.post(`/admin/banners/${form.id}`, body)
      else await api.post('/admin/banners', body)

      setForm(null)
      setMsg({ type: 'success', text: 'Banner guardado. Ya se muestra en la portada si está visible.' })
      reload()
    } catch (err) {
      setErrors(fieldErrors(err))
      setMsg({ type: 'error', text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const run = async (fn, okText) => {
    setMsg({})
    try {
      await fn()
      if (okText) setMsg({ type: 'success', text: okText })
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  const toggle = (b) => {
    const body = new FormData()
    body.append('active', b.active ? '0' : '1')
    run(() => api.post(`/admin/banners/${b.id}`, body))
  }

  const remove = (b) => {
    if (!confirm(`¿Eliminar el banner «${b.title}»? Se borrará su imagen.`)) return
    run(() => api.delete(`/admin/banners/${b.id}`), 'Banner eliminado.')
  }

  const move = (placement, index, delta) => {
    const list = banners.filter((b) => b.placement === placement)
    const target = index + delta
    if (target < 0 || target >= list.length) return
    const ids = list.map((b) => b.id)
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    run(async () => {
      const { data: updated } = await api.patch('/admin/banners/reorder', { ids })
      setData(updated)
    })
  }

  return (
    <>
      <div className="section-head">
        <div>
          <h1>Banners de la portada</h1>
          <p className="muted small">Cada imagen se recorta automáticamente al tamaño de su ubicación, así todos se ven iguales.</p>
        </div>
        {!form && (
          <button className="btn" onClick={() => openNew()}>
            <Icon name="plus" size={18} /> Nuevo banner
          </button>
        )}
      </div>
      <Alert type={msg.type}>{msg.text}</Alert>

      {form && size && (
        <form className="card form banner-form" onSubmit={save}>
          <h3>{form.id ? 'Editar banner' : 'Nuevo banner'}</h3>

          {!form.id && (
            <div className="field">
              <label>¿Dónde se mostrará?</label>
              <div className="placement-options">
                {Object.entries(sizes).map(([key, s]) => (
                  <button
                    key={key}
                    type="button"
                    className={form.placement === key ? 'active' : ''}
                    onClick={() => setForm({ ...form, placement: key })}
                  >
                    <span className={`placement-shape placement-${key}`} />
                    <strong>{s.label}</strong>
                    <span className="muted small">
                      {s.width} × {s.height} px
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <BannerCropper key={`${form.id ?? 'new'}-${form.placement}`} width={size.width} height={size.height} cropRef={cropRef} initialUrl={form.image} />
          {errors.image && <small className="text-danger">{errors.image}</small>}

          <div className="field-row">
            <div className="field">
              <label htmlFor="banner-title">
                Título <b className="req">*</b>
              </label>
              <input id="banner-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ej. Cámaras de seguridad" required maxLength={120} />
              <small className="field-hint">No se muestra: describe la imagen para buscadores y lectores de pantalla.</small>
              {errors.title && <small className="text-danger">{errors.title}</small>}
            </div>
            <div className="field">
              <label htmlFor="banner-link">Al hacer clic lleva a</label>
              <input
                id="banner-link"
                list="banner-links"
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="/catalogo?category=camaras-y-seguridad"
              />
              <datalist id="banner-links">
                {LINK_SUGGESTIONS.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
              {errors.link && <small className="text-danger">{errors.link}</small>}
            </div>
          </div>

          <div className="field-row field-row-3">
            <div className="field">
              <label htmlFor="banner-start">Mostrar desde (opcional)</label>
              <input id="banner-start" type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="banner-end">Hasta (opcional)</label>
              <input id="banner-end" type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
              {errors.ends_at && <small className="text-danger">{errors.ends_at}</small>}
            </div>
            <label className="check banner-active">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              Visible en la tienda
            </label>
          </div>

          <div className="row">
            <button className="btn" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar banner'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {Object.entries(sizes).map(([placement, s]) => {
        const list = banners.filter((b) => b.placement === placement)
        return (
          <section key={placement} className="card banner-group">
            <div className="section-head">
              <div>
                <h3>{s.label}</h3>
                <span className="muted small">
                  {s.width} × {s.height} px · {list.length === 1 ? '1 banner' : `${list.length} banners`}
                  {list.length > 1 && ' · rotan cada 6 segundos'}
                </span>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => openNew(placement)}>
                <Icon name="plus" size={16} /> Agregar
              </button>
            </div>

            {list.length === 0 ? (
              <p className="dash-empty">
                Sin banners: la portada muestra el diseño por defecto. Sube el primero con «Agregar».
              </p>
            ) : (
              <ul className="banner-list">
                {list.map((b, i) => {
                  const [label, tone] = statusOf(b)
                  return (
                    <li key={b.id}>
                      <div className="banner-order">
                        <button type="button" onClick={() => move(placement, i, -1)} disabled={i === 0} aria-label="Subir">
                          ▲
                        </button>
                        <span>{i + 1}</span>
                        <button type="button" onClick={() => move(placement, i, 1)} disabled={i === list.length - 1} aria-label="Bajar">
                          ▼
                        </button>
                      </div>
                      <img src={b.image} alt={b.title} style={{ aspectRatio: `${s.width} / ${s.height}` }} className="banner-thumb" />
                      <div className="banner-info">
                        <strong>{b.title}</strong>
                        <span className="muted small">{b.link || 'Sin enlace'}</span>
                        <span className={`banner-status is-${tone}`}>{label}</span>
                      </div>
                      <div className="banner-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(b)}>
                          Editar
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggle(b)}>
                          {b.active ? 'Ocultar' : 'Mostrar'}
                        </button>
                        <button type="button" className="icon-btn" onClick={() => remove(b)} aria-label={`Eliminar ${b.title}`}>
                          <Icon name="trash" size={18} />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}

      {data?.category_image && <CategoryImagesManager size={data.category_image} />}
    </>
  )
}
