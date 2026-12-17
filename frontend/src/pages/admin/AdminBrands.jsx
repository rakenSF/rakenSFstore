import { useState } from 'react'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import useApi from '../../hooks/useApi'

export default function AdminBrands() {
  const { data, loading, error, reload } = useApi('/admin/brands')
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [msg, setMsg] = useState({})

  const save = async (e) => {
    e.preventDefault()
    try {
      if (editingId) await api.put(`/admin/brands/${editingId}`, { name })
      else await api.post('/admin/brands', { name })
      setMsg({ type: 'success', text: 'Marca guardada.' })
      setName('')
      setEditingId(null)
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  const remove = async (b) => {
    if (!confirm(`¿Eliminar la marca «${b.name}»? Sus productos quedarán sin marca.`)) return
    try {
      await api.delete(`/admin/brands/${b.id}`)
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  return (
    <>
      <h1>Marcas</h1>
      <Alert type={msg.type}>{msg.text || error}</Alert>
      <form className="toolbar card" onSubmit={save}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre de la marca" required />
        <button className="btn">{editingId ? 'Guardar' : 'Agregar'}</button>
        {editingId && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setEditingId(null)
              setName('')
            }}
          >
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
                <th>Marca</th>
                <th>Productos</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.map((b) => (
                <tr key={b.id}>
                  <td>{b.name}</td>
                  <td>{b.products_count}</td>
                  <td className="nowrap">
                    <button
                      className="link-btn"
                      onClick={() => {
                        setEditingId(b.id)
                        setName(b.name)
                      }}
                    >
                      Editar
                    </button>{' '}
                    <button className="link-btn text-danger" onClick={() => remove(b)}>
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
