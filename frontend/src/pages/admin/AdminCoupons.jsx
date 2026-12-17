import { useState } from 'react'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'
import { formatDate, formatMoney } from '../../utils/format'

const EMPTY = { code: '', type: 'percent', discount: '', expires_at: '' }

export default function AdminCoupons() {
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi('/admin/coupons', { page })
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [msg, setMsg] = useState({})

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const edit = (c) => {
    setEditingId(c.id)
    setForm({ code: c.code, type: c.type, discount: c.discount, expires_at: c.expires_at ? c.expires_at.slice(0, 10) : '' })
  }

  const reset = () => {
    setEditingId(null)
    setForm(EMPTY)
  }

  const save = async (e) => {
    e.preventDefault()
    const payload = { ...form, expires_at: form.expires_at ? `${form.expires_at} 23:59:59` : null }
    try {
      if (editingId) await api.put(`/admin/coupons/${editingId}`, payload)
      else await api.post('/admin/coupons', payload)
      setMsg({ type: 'success', text: 'Cupón guardado.' })
      reset()
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  const remove = async (c) => {
    if (!confirm(`¿Eliminar el cupón ${c.code}?`)) return
    try {
      await api.delete(`/admin/coupons/${c.id}`)
      reload()
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    }
  }

  return (
    <>
      <h1>Cupones</h1>
      <Alert type={msg.type}>{msg.text || error}</Alert>
      <form className="toolbar card" onSubmit={save}>
        <input value={form.code} onChange={set('code')} placeholder="CÓDIGO" required style={{ textTransform: 'uppercase' }} />
        <select value={form.type} onChange={set('type')}>
          <option value="percent">Porcentaje (%)</option>
          <option value="fixed">Monto fijo (S/)</option>
        </select>
        <input type="number" step="0.01" min="0.01" value={form.discount} onChange={set('discount')} placeholder="Descuento" required />
        <label className="small">
          Vence{' '}
          <input type="date" value={form.expires_at} onChange={set('expires_at')} />
        </label>
        <button className="btn">{editingId ? 'Guardar' : 'Crear cupón'}</button>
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
                <th>Código</th>
                <th>Descuento</th>
                <th>Vence</th>
                <th>Usos</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.data.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.code}</strong>
                  </td>
                  <td>{c.type === 'percent' ? `${c.discount}%` : formatMoney(c.discount)}</td>
                  <td>{c.expires_at ? formatDate(c.expires_at) : 'Sin vencimiento'}</td>
                  <td>{c.orders_count}</td>
                  <td>{c.valid ? <span className="badge badge-pagado">Vigente</span> : <span className="badge badge-cancelado">Vencido</span>}</td>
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
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  )
}
