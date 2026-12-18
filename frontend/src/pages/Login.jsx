import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import Alert from '../components/Alert'
import AuthShell from '../components/AuthShell'
import TextField from '../components/TextField'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/" replace />

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const u = await login(form.email, form.password)
      const from = location.state?.from?.pathname
      navigate(from ?? (u.is_admin ? '/admin' : u.is_staff ? '/caja' : '/'), { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell title="Bienvenido de nuevo" subtitle="Ingresa a tu cuenta para comprar, ver tus pedidos o abrir la caja.">
      <form className="auth-form" onSubmit={submit}>
        <Alert>{error}</Alert>
        <TextField
          label="Correo electrónico"
          icon="mail"
          type="email"
          autoComplete="email"
          placeholder="tucorreo@ejemplo.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
        />
        <TextField
          label="Contraseña"
          icon="lock"
          type="password"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
        />
        <button className="btn btn-lg btn-block" disabled={loading}>
          {loading ? 'Ingresando…' : 'Ingresar'}
        </button>
        <p className="auth-switch">
          ¿No tienes cuenta? <Link to="/registro">Crea una gratis</Link>
        </p>
      </form>
    </AuthShell>
  )
}
