import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Loader from './Loader'

/**
 * Protege rutas en el frontend (solo para UX: la seguridad real la aplica la API).
 * requireAdmin: además exige que el usuario sea super_admin.
 */
export default function ProtectedRoute({ requireAdmin = false }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Loader />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (requireAdmin && !user.is_admin) return <Navigate to="/" replace />

  return <Outlet />
}
