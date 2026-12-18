import { useState } from 'react'
import api, { errorMessage } from '../api/client'
import AddressForm from '../components/AddressForm'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import useApi from '../hooks/useApi'
import { addressLines } from '../utils/address'

export default function Addresses() {
  const { data, loading, error, reload } = useApi('/addresses')
  const [editing, setEditing] = useState(null) // null | 'new' | address
  const [msg, setMsg] = useState('')

  const remove = async (a) => {
    if (!confirm('¿Eliminar esta dirección?')) return
    try {
      await api.delete(`/addresses/${a.id}`)
      reload()
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

  if (loading) return <Loader />

  return (
    <>
      <div className="section-head">
        <h1>Mis direcciones</h1>
        {!editing && (
          <button className="btn" onClick={() => setEditing('new')}>
            + Nueva dirección
          </button>
        )}
      </div>
      <Alert>{error || msg}</Alert>

      {editing && (
        <AddressForm
          address={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}

      {data?.length === 0 && !editing && <p className="empty">No tienes direcciones guardadas.</p>}

      <div className="address-grid">
        {data?.map((a) => (
          <div key={a.id} className="card">
            <p className="address-block">
              {addressLines(a).map((line) => (
                <span key={line}>{line}</span>
              ))}
            </p>
            <div className="row">
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(a)}>
                Editar
              </button>
              <button className="btn btn-ghost btn-sm text-danger" onClick={() => remove(a)}>
                Eliminar
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
