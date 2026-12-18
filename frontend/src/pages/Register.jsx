import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { errorMessage, fieldErrors } from '../api/client'
import Alert from '../components/Alert'
import AuthShell from '../components/AuthShell'
import TextField from '../components/TextField'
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
    <TextField label={label} value={form[key]} onChange={set(key)} error={errors[key]} {...props} />
  )

  return (
    <AuthShell title="Crea tu cuenta" subtitle="Compra más rápido, sigue tus pedidos y guarda tus direcciones.">
      <form className="auth-form" onSubmit={submit}>
        <Alert>{error}</Alert>
        {field('name', 'Nombre completo', { icon: 'user', required: true, autoComplete: 'name', placeholder: 'Juan Pérez' })}
        <div className="field-row">
          {field('email', 'Correo electrónico', { icon: 'mail', type: 'email', required: true, autoComplete: 'email', placeholder: 'tucorreo@ejemplo.com' })}
          {field('phone', 'Celular', { icon: 'phone', inputMode: 'tel', autoComplete: 'tel', placeholder: 'Opcional' })}
        </div>
        {field('password', 'Contraseña', {
          icon: 'lock',
          type: 'password',
          required: true,
          autoComplete: 'new-password',
          hint: 'Mínimo 8 caracteres, con letras y números.',
        })}
        {field('password_confirmation', 'Repite la contraseña', { icon: 'lock', type: 'password', required: true, autoComplete: 'new-password' })}
        <button className="btn btn-lg btn-block" disabled={loading}>
          {loading ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
        <p className="auth-switch">
          ¿Ya tienes cuenta? <Link to="/login">Ingresa</Link>
        </p>
      </form>
    </AuthShell>
  )
}
