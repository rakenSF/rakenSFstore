import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../../api/client'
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

  const [seller, setSeller] = useState(null)
  const [sellerErrors, setSellerErrors] = useState({})

  const createSeller = async (e) => {
    e.preventDefault()
    setSellerErrors({})
    try {
      const { data: created } = await api.post('/admin/users', seller)
      setData({ ...data, data: [created, ...data.data] })
      setSeller(null)
      setMsg('')
    } catch (err) {
      setSellerErrors(fieldErrors(err))
    }
  }

  const changeRole = async (u, role) => {
    try {
      const { data: updated } = await api.patch(`/admin/users/${u.id}/role`, { role })
      setData({ ...data, data: data.data.map((x) => (x.id === u.id ? updated : x)) })
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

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
      <div className="section-head">
        <h1>Usuarios y vendedores</h1>
        {!seller && (
          <button className="btn" onClick={() => setSeller({ name: '', email: '', phone: '', password: '' })}>
            + Nuevo vendedor
          </button>
        )}
      </div>

      {seller && (
        <form className="card form" onSubmit={createSeller}>
          <h3>Nuevo vendedor (acceso a la caja de la tienda física)</h3>
          <div className="field-row">
            {[
              ['name', 'Nombre completo', 'text'],
              ['email', 'Correo (usuario)', 'email'],
              ['phone', 'Celular', 'tel'],
              ['password', 'Contraseña inicial (mín. 8, letras y números)', 'text'],
            ].map(([key, label, type]) => (
              <label key={key} className="field">
                <span>{label}</span>
                <input type={type} value={seller[key]} onChange={(e) => setSeller({ ...seller, [key]: e.target.value })} required={key !== 'phone'} />
                {sellerErrors[key] && <small className="text-danger">{sellerErrors[key]}</small>}
              </label>
            ))}
          </div>
          <div className="row">
            <button className="btn">Crear vendedor</button>
            <button type="button" className="btn btn-ghost" onClick={() => setSeller(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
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
                  <td>
                    {u.is_admin ? (
                      'Super admin'
                    ) : (
                      <select value={u.role} onChange={(e) => changeRole(u, e.target.value)} aria-label={`Rol de ${u.name}`}>
                        <option value="cliente">Cliente</option>
                        <option value="vendedor">Vendedor</option>
                      </select>
                    )}
                  </td>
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
