import { Suspense, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Icon from '../../components/Icon'
import { Logo } from '../../components/Layout'
import Loader from '../../components/Loader'
import { useAuth } from '../../context/AuthContext'
import useApi from '../../hooks/useApi'

// Menú del panel agrupado por área: [ruta, texto, ícono, solo coincidencia exacta].
const GROUPS = [
  {
    title: 'General',
    links: [
      ['/admin', 'Resumen', 'dashboard', true],
      ['/admin/pedidos', 'Pedidos', 'cart'],
    ],
  },
  {
    title: 'Ventas',
    links: [
      ['/caja', 'Caja (tienda física)', 'store'],
      ['/caja/ventas', 'Ventas en tienda', 'cash'],
      ['/admin/comprobantes', 'Comprobantes', 'file'],
    ],
  },
  {
    title: 'Compras',
    links: [
      ['/admin/compras', 'Facturas de compra', 'receipt'],
      ['/admin/proveedores', 'Proveedores', 'building'],
    ],
  },
  {
    title: 'Inventario',
    links: [
      ['/admin/productos', 'Productos', 'box'],
      ['/admin/inventario', 'Stock', 'layers'],
      ['/admin/kardex', 'Kardex', 'list'],
      ['/admin/categorias', 'Categorías', 'grid'],
      ['/admin/marcas', 'Marcas', 'tag'],
    ],
  },
  {
    title: 'Tienda en línea',
    links: [
      ['/admin/banners', 'Banners', 'image'],
      ['/admin/cupones', 'Cupones', 'ticket'],
      ['/admin/resenas', 'Reseñas', 'chat'],
      ['/admin/usuarios', 'Usuarios y vendedores', 'users'],
    ],
  },
]

const LINKS = GROUPS.flatMap((g) => g.links.map(([to, label]) => ({ to, label, group: g.title })))

/** Sección actual: la ruta del menú más larga que coincide con la dirección. */
function currentSection(pathname) {
  return LINKS.filter((l) => pathname === l.to || pathname.startsWith(`${l.to}/`)).sort((a, b) => b.to.length - a.to.length)[0]
}

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const pending = useApi('/admin/orders', { status: 'pendiente', per_page: 1 })
  const pendingCount = pending.data?.meta?.total ?? 0
  const section = currentSection(pathname)

  const exit = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className={`adm${menuOpen ? ' adm-menu-open' : ''}`}>
      <aside className="adm-side" aria-label="Menú del panel">
        <div className="adm-brand">
          <Logo />
          <span className="adm-brand-tag">Admin</span>
        </div>

        {/* En celular el menú se cierra al elegir una sección. */}
        <nav className="adm-nav" onClick={(e) => e.target.closest('a') && setMenuOpen(false)}>
          {GROUPS.map((group) => (
            <div key={group.title} className="adm-nav-group">
              <span className="adm-nav-title">{group.title}</span>
              {group.links.map(([to, label, icon, end]) => (
                <NavLink key={to} to={to} end={end}>
                  <Icon name={icon} size={18} />
                  <span className="grow">{label}</span>
                  {to === '/admin/pedidos' && pendingCount > 0 && <span className="adm-nav-badge">{pendingCount}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <a className="adm-side-store" href="/" target="_blank" rel="noreferrer">
          <Icon name="globe" size={18} /> Ver tienda en línea <Icon name="external" size={14} />
        </a>
      </aside>

      <button type="button" className="adm-backdrop" aria-label="Cerrar menú" onClick={() => setMenuOpen(false)} />

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="adm-burger" aria-label="Abrir menú" onClick={() => setMenuOpen(true)}>
            <Icon name="menu" size={22} />
          </button>
          <div className="adm-crumb">
            <span>{section?.group ?? 'Panel'}</span>
            <Icon name="chevronRight" size={14} />
            <strong>{section?.label ?? 'Detalle'}</strong>
          </div>

          <div className="adm-top-actions">
            <Link to="/caja" className="adm-top-btn">
              <Icon name="store" size={18} /> <span>Abrir caja</span>
            </Link>
            <div className="adm-user">
              <span className="avatar">{initials(user?.name)}</span>
              <span className="adm-user-name">
                {user?.name}
                <small>Administrador</small>
              </span>
            </div>
            <button type="button" className="adm-icon-btn" onClick={exit} aria-label="Cerrar sesión" title="Cerrar sesión">
              <Icon name="logout" size={20} />
            </button>
          </div>
        </header>

        <main className="adm-content">
          <Suspense fallback={<Loader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
