import { useState } from 'react'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'

const EMPTY = { name: '', slug: '', description: '', parent_id: '' }

export default function AdminCategories() {
  const { data, loading, error, reload } = useApi('/admin/categories')
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [msg, setMsg] = useState({})

  const edit = (c) => {
    setEditingId(c.id)
    setForm({ name: c.name, slug: c.slug, description: c.description ?? '', parent_id: c.parent_id ?? '' })
    setMsg({})
  }

  const reset = () => {
    setEditingId(null)
    setForm(EMPTY)
  }

  const save = async (e) => {
    e.preventDefault()
    const payload = { name: form.name, slug: form.slug || null, description: form.description || null, parent_id: form.parent_id || null }
    try {
      if (editingId) await api.put(`/admin/categories/${editingId}`, payload)
      else await api.post('/admin/categories', payload)
      setMsg({ type: 'success', text: editingId ? 'Categoría actualizada.' : 'Categoría creada.' })
      reset()
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  const remove = async (c) => {
    if (!confirm(`¿Eliminar la categoría «${c.name}»?`)) return
    try {
      await api.delete(`/admin/categories/${c.id}`)
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  return (
    <>
      <h1>Categorías</h1>
      <Alert type={msg.type}>{msg.text || error}</Alert>
      <form className="toolbar card" onSubmit={save}>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre" required />
        <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Slug (opcional)" />
        <input
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Frase del banner (opcional)"
          maxLength={255}
        />
        <select value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })}>
          <option value="">Sin categoría padre</option>
          {data
            ?.filter((c) => c.id !== editingId)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
        <button className="btn">{editingId ? 'Guardar' : 'Agregar'}</button>
        {editingId && (
          <button type="button" className="btn btn-ghost" onClick={reset}>
            Cancelar
          </button>
        )}
      </form>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Slug</th>
                <th>Padre</th>
                <th>Productos</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td className="muted">{c.slug}</td>
                  <td>{c.parent?.name ?? '—'}</td>
                  <td>{c.products_count}</td>
                  <td className="nowrap">
                    <button className="link-btn" onClick={() => edit(c)}>
                      Editar
                    </button>{' '}
                    <button className="link-btn text-danger" onClick={() => remove(c)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
