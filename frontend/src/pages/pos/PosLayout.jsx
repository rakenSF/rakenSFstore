import { Suspense, useEffect, useState } from 'react'
import Loader from '../../components/Loader'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import Icon from '../../components/Icon'
import { Logo } from '../../components/Layout'
import { useAuth } from '../../context/AuthContext'

const clock = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

/** Pantalla completa de la caja: barra propia con pestañas, reloj y vendedor. */
export default function PosLayout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])

  const exit = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="pos-shell">
      <header className="pos-top">
        <Logo />
        <span className="pos-badge">Caja</span>

        <nav className="pos-tabs" aria-label="Caja">
          <NavLink to="/caja" end>
            <Icon name="cart" size={18} /> Nueva venta
          </NavLink>
          <NavLink to="/caja/ventas">
            <Icon name="receipt" size={18} /> {isAdmin ? 'Ventas' : 'Mis ventas'}
          </NavLink>
          <NavLink to="/caja/stock">
            <Icon name="box" size={18} /> Stock
          </NavLink>
        </nav>

        <div className="pos-top-right">
          <span className="pos-clock">
            <Icon name="clock" size={16} /> {clock.format(now)}
          </span>
          <span className="pos-user">
            <span className="avatar">{initials(user?.name)}</span>
            <span>
              <strong>{user?.name}</strong>
              <span>{isAdmin ? 'Administrador' : 'Vendedor'}</span>
            </span>
          </span>
          {isAdmin && (
            <Link to="/admin" className="pos-icon-btn" title="Panel admin" aria-label="Panel admin">
              <Icon name="grid" size={20} />
            </Link>
          )}
          <Link to="/" className="pos-icon-btn" title="Ver tienda en línea" aria-label="Ver tienda en línea">
            <Icon name="globe" size={20} />
          </Link>
          <button type="button" className="pos-icon-btn" onClick={exit} title="Cerrar sesión" aria-label="Cerrar sesión">
            <Icon name="logout" size={20} />
          </button>
        </div>
      </header>

      <main className="pos-body">
        <Suspense fallback={<Loader />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
