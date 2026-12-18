import { useState } from 'react'
import { errorMessage, fieldErrors } from '../api/client'
import { EMPTY_ADDRESS, saveAddress } from '../utils/address'
import useApi from '../hooks/useApi'
import Alert from './Alert'
import DocumentLookupField from './DocumentLookupField'

/** Campos de la dirección de envío (controlados por el componente padre). */
export function AddressFields({ form, onChange, errors = {} }) {
  const options = useApi('/checkout/options')
  const departments = options.data?.departments ?? [form.department].filter(Boolean)
  const set = (k) => (e) => onChange({ ...form, [k]: e.target.value })

  const field = (key, label, props = {}) => (
    <label className="field">
      <span>
        {label}
        {props.required && ' *'}
      </span>
      <input value={form[key] ?? ''} onChange={set(key)} {...props} />
      {errors[key] && <small className="text-danger">{errors[key]}</small>}
    </label>
  )

  return (
    <div className="address-fields">
      <div className="field-row">
        <DocumentLookupField
          kind="dni"
          id="address-document"
          label="DNI / CE"
          required
          maxLength={12}
          placeholder="Ingresa tu DNI"
          value={form.document_number}
          onChange={(v) => onChange({ ...form, document_number: v })}
          onFound={(person) => onChange({ ...form, document_number: person.document_number, recipient: person.display_name })}
          error={errors.document_number}
        />
        {field('phone', 'Celular', { required: true, inputMode: 'tel', autoComplete: 'tel', placeholder: '9XX XXX XXX' })}
      </div>
      {field('recipient', 'Nombre completo', { required: true, autoComplete: 'name', placeholder: 'Se completa con tu DNI' })}
      {field('street', 'Dirección', { required: true, placeholder: 'Av. Principal 123, Dpto. 4', autoComplete: 'street-address' })}
      {field('reference', 'Referencia', { placeholder: 'Frente al parque, casa azul…' })}
      <div className="field-row field-row-3">
        <label className="field">
          <span>Departamento *</span>
          <select value={form.department} onChange={set('department')} required>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {errors.department && <small className="text-danger">{errors.department}</small>}
        </label>
        {field('province', 'Provincia', { required: true })}
        {field('district', 'Distrito', { required: true })}
      </div>
    </div>
  )
}

/** Crea o edita una dirección. onSaved recibe la dirección guardada. */
export default function AddressForm({ address, onSaved, onCancel }) {
  const [form, setForm] = useState(address ? { ...EMPTY_ADDRESS, ...address } : EMPTY_ADDRESS)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setError('')
    try {
      const { data } = await saveAddress(form, address?.id)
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
      <AddressFields form={form} onChange={setForm} errors={errors} />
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
