import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import Alert from '../components/Alert'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register, user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', password_confirmation: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/" replace />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrors({})
    setError('')
    try {
      await register(form)
      navigate('/', { replace: true })
    } catch (err) {
      setErrors(fieldErrors(err))
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const field = (key, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={form[key]} onChange={set(key)} {...props} />
      {errors[key] && <small className="text-danger">{errors[key]}</small>}
    </label>
  )

  return (
    <div className="auth-page">
      <form className="form card" onSubmit={submit}>
        <h1>Crear cuenta</h1>
        <Alert>{error}</Alert>
        {field('name', 'Nombre completo', { required: true, autoComplete: 'name' })}
        {field('email', 'Correo', { type: 'email', required: true, autoComplete: 'email' })}
        {field('phone', 'Teléfono (opcional)', { inputMode: 'tel', autoComplete: 'tel' })}
        {field('password', 'Contraseña (mín. 8, con letras y números)', { type: 'password', required: true, autoComplete: 'new-password' })}
        {field('password_confirmation', 'Repite la contraseña', { type: 'password', required: true, autoComplete: 'new-password' })}
        <button className="btn btn-lg btn-block" disabled={loading}>
          {loading ? 'Creando…' : 'Crear cuenta'}
        </button>
        <p className="small">
          ¿Ya tienes cuenta? <Link to="/login">Ingresa</Link>
        </p>
      </form>
    </div>
  )
}
