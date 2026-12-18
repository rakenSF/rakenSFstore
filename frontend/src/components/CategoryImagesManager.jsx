import { useRef, useState } from 'react'
import api, { errorMessage, fieldErrors } from '../api/client'
import { iconForCategory } from '../config/store'
import useApi from '../hooks/useApi'
import Alert from './Alert'
import BannerCropper from './BannerCropper'
import Icon from './Icon'

/**
 * Imágenes de las tarjetas de categoría de la portada (las categorías principales).
 * Cada imagen se recorta en el navegador a un cuadrado de tamaño fijo.
 */
export default function CategoryImagesManager({ size }) {
  const { data, loading, error, reload } = useApi('/categories')
  const [editing, setEditing] = useState(null)
  const [msg, setMsg] = useState({})
  const [saving, setSaving] = useState(false)
  const cropRef = useRef(null)

  const save = async () => {
    setSaving(true)
    setMsg({})
    try {
      const blobs = await cropRef.current?.exportBlobs()
      if (!blobs) {
        setMsg({ type: 'error', text: 'Elige una imagen para la categoría.' })
        return
      }
      const body = new FormData()
      body.append('image', blobs.image, 'categoria.jpg')
      await api.post(`/admin/categories/${editing.id}/image`, body)
      setEditing(null)
      setMsg({ type: 'success', text: `Imagen de «${editing.name}» actualizada.` })
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: fieldErrors(err).image ?? errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const remove = async (category) => {
    if (!confirm(`¿Quitar la imagen de «${category.name}»? La tarjeta volverá a mostrar el ícono.`)) return
    setMsg({})
    try {
      await api.delete(`/admin/categories/${category.id}/image`)
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  return (
    <section className="card banner-group">
      <div className="section-head">
        <div>
          <h3>Imágenes de categorías</h3>
          <span className="muted small">
            Tarjetas pequeñas bajo el carrusel · {size.width} × {size.height} px (cuadradas)
          </span>
        </div>
      </div>
      <Alert type={msg.type}>{msg.text || error}</Alert>

      {editing && (
        <div className="category-editor">
          <div className="category-editor-crop">
            <BannerCropper key={editing.id} width={size.width} height={size.height} cropRef={cropRef} initialUrl={editing.image} />
          </div>
          <div className="category-editor-side">
            <strong>{editing.name}</strong>
            <p className="small muted">
              Sube una foto o ilustración del producto. Arrástrala para centrarla; se recortará en cuadrado. Una imagen con fondo claro o
              transparente se ve mejor sobre la tarjeta.
            </p>
            <div className="row">
              <button type="button" className="btn" onClick={save} disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar imagen'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <p className="muted">Cargando categorías…</p>
      ) : (
        <ul className="category-images">
          {data?.map((c) => (
            <li key={c.id} className={editing?.id === c.id ? 'is-editing' : ''}>
              <span className="category-images-thumb">
                {c.image ? <img src={c.image} alt="" /> : <Icon name={iconForCategory(c.slug)} size={34} />}
              </span>
              <strong>{c.name}</strong>
              <span className="muted small">{c.image ? 'Con imagen' : 'Usa el ícono'}</span>
              <div className="category-images-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMsg({})
                    setEditing(c)
                  }}
                >
                  {c.image ? 'Cambiar' : 'Subir'}
                </button>
                {c.image && (
                  <button type="button" className="icon-btn" onClick={() => remove(c)} aria-label={`Quitar imagen de ${c.name}`}>
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
