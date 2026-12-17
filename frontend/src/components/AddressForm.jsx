import { useState } from 'react'
import api, { errorMessage, fieldErrors } from '../api/client'
import Alert from './Alert'

const EMPTY = { street: '', city: '', department: '', phone: '' }

/** Crea o edita una dirección. onSaved recibe la dirección guardada. */
export default function AddressForm({ address, onSaved, onCancel }) {
  const [form, setForm] = useState(address ? { ...EMPTY, ...address } : EMPTY)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setError('')
    try {
      const payload = { street: form.street, city: form.city, department: form.department, phone: form.phone }
      const { data } = address?.id ? await api.put(`/addresses/${address.id}`, payload) : await api.post('/addresses', payload)
      onSaved(data)
    } catch (err) {
      setErrors(fieldErrors(err))
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="form card" onSubmit={submit}>
      <Alert>{error}</Alert>
      <label className="field">
        <span>Dirección</span>
        <input value={form.street} onChange={set('street')} placeholder="Av. Ejemplo 123, Dpto 4" required />
        {errors.street && <small className="text-danger">{errors.street}</small>}
      </label>
      <div className="row">
        <label className="field grow">
          <span>Distrito / Ciudad</span>
          <input value={form.city} onChange={set('city')} required />
          {errors.city && <small className="text-danger">{errors.city}</small>}
        </label>
        <label className="field grow">
          <span>Departamento</span>
          <input value={form.department} onChange={set('department')} required />
          {errors.department && <small className="text-danger">{errors.department}</small>}
        </label>
      </div>
      <label className="field">
        <span>Teléfono de contacto</span>
        <input value={form.phone} onChange={set('phone')} inputMode="tel" required />
        {errors.phone && <small className="text-danger">{errors.phone}</small>}
      </label>
      <div className="row">
        <button className="btn" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar dirección'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
