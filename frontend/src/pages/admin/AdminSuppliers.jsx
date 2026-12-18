import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage, fieldErrors } from '../../api/client'
import Alert from '../../components/Alert'
import DocumentLookupField from '../../components/DocumentLookupField'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'
import { fiscalAddress } from '../../utils/address'
import { formatMoney } from '../../utils/format'

const EMPTY = { ruc: '', name: '', address: '', phone: '', email: '' }

export default function AdminSuppliers() {
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const { data, loading, error, reload } = useApi('/admin/suppliers', { q: query || undefined, page })
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState('')

  const save = async (e) => {
    e.preventDefault()
    setErrors({})
    try {
      if (form.id) await api.put(`/admin/suppliers/${form.id}`, form)
      else await api.post('/admin/suppliers', form)
      setForm(null)
      reload()
    } catch (err) {
      setErrors(fieldErrors(err))
      setMsg(errorMessage(err))
    }
  }

  const field = (key, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
      {errors[key] && <small className="text-danger">{errors[key]}</small>}
    </label>
  )

  return (
    <>
      <div className="section-head">
        <h1>Proveedores</h1>
        {!form && (
          <button className="btn" onClick={() => setForm(EMPTY)}>
            + Nuevo proveedor
          </button>
        )}
      </div>

      {form && (
        <form className="card form" onSubmit={save}>
          <h3>{form.id ? 'Editar proveedor' : 'Nuevo proveedor'}</h3>
          <div className="field-row">
            <DocumentLookupField
              kind="ruc"
              id="supplier-ruc"
              label="RUC"
              required
              value={form.ruc}
              onChange={(v) => setForm({ ...form, ruc: v })}
              onFound={(c) => setForm({ ...form, ruc: c.ruc, name: c.name, address: fiscalAddress(c) })}
              error={errors.ruc}
            />
            {field('name', 'Razón social *', { required: true })}
          </div>
          {field('address', 'Dirección')}
          <div className="field-row">
            {field('phone', 'Teléfono')}
            {field('email', 'Correo', { type: 'email' })}
          </div>
          <div className="row">
            <button className="btn">Guardar</button>
            <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>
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
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Razón social o RUC" />
      </form>
      <Alert>{error || (!form && msg)}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="table-wrap card">
          <table className="table">
            <thead>
              <tr>
                <th>Razón social</th>
                <th>RUC</th>
                <th>Contacto</th>
                <th className="num">Compras</th>
                <th className="num">Total comprado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data?.data.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.ruc}</td>
                  <td className="small">{[s.phone, s.email].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="num">
                    <Link to={`/admin/compras?supplier=${s.id}`}>{s.purchases_count}</Link>
                  </td>
                  <td className="num">{formatMoney(s.purchases_total ?? 0)}</td>
                  <td>
                    <button className="link-btn" onClick={() => setForm(s)}>
                      Editar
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
