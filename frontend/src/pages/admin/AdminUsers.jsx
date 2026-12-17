import { useState } from 'react'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import { useAuth } from '../../context/AuthContext'
import useApi from '../../hooks/useApi'
import { formatDate } from '../../utils/format'

export default function AdminUsers() {
  const { user: me } = useAuth()
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const { data, setData, loading, error } = useApi('/admin/users', { q: query || undefined, page })
  const [msg, setMsg] = useState('')

  const toggle = async (u) => {
    if (u.active && !confirm(`¿Desactivar a ${u.name}? Se cerrarán todas sus sesiones.`)) return
    try {
      const { data: updated } = await api.patch(`/admin/users/${u.id}/active`, { active: !u.active })
      setData({ ...data, data: data.data.map((x) => (x.id === u.id ? updated : x)) })
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

  return (
    <>
      <h1>Usuarios</h1>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault()
          setQuery(q)
          setPage(1)
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o email" />
      </form>
      <Alert>{msg || error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Pedidos</th>
                <th>Registro</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {data?.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.is_admin ? 'Super admin' : 'Cliente'}</td>
                  <td>{u.orders_count}</td>
                  <td>{formatDate(u.created_at)}</td>
                  <td>
                    {u.id === me?.id ? (
                      <span className="muted small">Tú</span>
                    ) : (
                      <button className={`btn btn-sm ${u.active ? 'btn-ghost' : ''}`} onClick={() => toggle(u)}>
                        {u.active ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  )
}
