import { Suspense, useEffect, useRef, useState } from 'react'
import Loader from './Loader'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import api, { errorMessage } from '../api/client'
import {
  CONTACT,
  NAV_LINKS,
  SOCIAL_LINKS,
  STORE_NAME,
  STORE_TAGLINE,
  TOP_BAR,
  WHATSAPP_MESSAGE,
  WHATSAPP_NUMBER,
  iconForCategory,
} from '../config/store'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useFavorites } from '../context/FavoritesContext'
import useApi from '../hooks/useApi'
import Icon from './Icon'
import SearchBox from './SearchBox'

const YEAR = new Date().getFullYear()

/** Menú desplegable: se cierra al elegir una opción, al hacer clic fuera o con Escape. */
function useDropdown() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return { open, toggle: () => setOpen((o) => !o), close: () => setOpen(false), ref }
}

export function Logo({ tagline = false }) {
  return (
    <Link to="/" className="logo" aria-label={`${STORE_NAME} - inicio`}>
      <svg className="logo-mark" viewBox="0 0 48 48" aria-hidden="true">
        <defs>
          <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3b8bff" />
            <stop offset="1" stopColor="#0a3fd1" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="23" fill="url(#logo-grad)" />
        <path
          d="M32 15.5c-2-1.8-4.8-2.8-8-2.8-5 0-8.5 2.6-8.5 6.4 0 7.6 14.6 4.6 14.6 9.6 0 1.8-2 3.1-5.1 3.1-3 0-5.6-1.1-7.4-3"
          fill="none"
          stroke="#fff"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="logo-words">
        <span className="logo-text">{STORE_NAME}</span>
        {tagline && <span className="logo-tagline">{STORE_TAGLINE}</span>}
      </span>
    </Link>
  )
}

function Newsletter() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState({ type: '', text: '' })
  const [sending, setSending] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSending(true)
    try {
      const { data } = await api.post('/newsletter', { email })
      setMsg({ type: 'success', text: data.message })
      setEmail('')
    } catch (err) {
      setMsg({ type: 'error', text: errorMessage(err) })
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="newsletter" onSubmit={submit}>
      <label htmlFor="newsletter-email" className="newsletter-label">
        <Icon name="mail" size={18} /> Suscríbete y recibe nuestras ofertas
      </label>
      <div className="newsletter-row">
        <input
          id="newsletter-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Tu correo electrónico"
          required
        />
        <button className="btn" disabled={sending}>
          {sending ? 'Enviando…' : 'Suscribirme'}
        </button>
      </div>
      {msg.text && <small className={msg.type === 'success' ? 'newsletter-ok' : 'newsletter-error'}>{msg.text}</small>}
    </form>
  )
}

export default function Layout() {
  const { user, isAdmin, isStaff, logout } = useAuth()
  const { cart } = useCart()
  const { slugs: favorites } = useFavorites()
  const navigate = useNavigate()
  const location = useLocation()
  const categories = useApi('/categories')
  const catMenu = useDropdown()
  const accountMenu = useDropdown()

  const parents = categories.data ?? []
  const currentPath = location.pathname + location.search


  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`

  // La caja y el panel admin usan toda la pantalla, sin la cabecera ni el pie de la tienda.
  if (location.pathname.startsWith('/admin')) {
    return (
      <div className="app app-admin">
        <Suspense fallback={<Loader />}>
          <Outlet />
        </Suspense>
      </div>
    )
  }

  if (location.pathname.startsWith('/caja')) {
    return (
      <div className="app app-pos">
        <Suspense fallback={<Loader />}>
          <Outlet />
        </Suspense>
      </div>
    )
  }

  return (
    <div className="app">
      <div className="topbar">
        <div className="container topbar-inner">
          {TOP_BAR.map((item) => (
            <span key={item.text} className="topbar-item">
              <Icon name={item.icon} size={18} /> {item.text}
            </span>
          ))}
          <span className="topbar-social">
            Síguenos:
            {SOCIAL_LINKS.map((s) => (
              <a key={s.name} href={s.url} target="_blank" rel="noreferrer" aria-label={s.name}>
                <Icon name={s.icon} size={18} />
              </a>
            ))}
          </span>
        </div>
      </div>

      <header className="header">
        <div className="container header-inner">
          <Logo />

          <SearchBox />

          <nav className="header-actions" aria-label="Cuenta">
            <NavLink to="/favoritos" className="header-action">
              <span className="header-action-icon">
                <Icon name="heart" size={22} />
                {favorites.length > 0 && <span className="count-badge">{favorites.length}</span>}
              </span>
              <span className="header-action-label">Favoritos</span>
            </NavLink>

            {user ? (
              <div className="dropdown" ref={accountMenu.ref}>
                <button type="button" className="header-action" onClick={accountMenu.toggle} aria-expanded={accountMenu.open}>
                  <Icon name="user" size={22} />
                  <span className="header-action-label">{user.name?.split(' ')[0] ?? 'Mi cuenta'}</span>
                </button>
                {accountMenu.open && (
                  <div className="dropdown-menu dropdown-right" onClick={accountMenu.close}>
                    <Link to="/mis-pedidos">Mis pedidos</Link>
                    <Link to="/direcciones">Mis direcciones</Link>
                    <Link to="/favoritos">Favoritos</Link>
                    {/* El menú admin solo se oculta aquí; la API rechaza a quien no sea super_admin. */}
                    {isStaff && <Link to="/caja">Caja (tienda física)</Link>}
                    {isAdmin && <Link to="/admin">Panel admin</Link>}
                    <button type="button" onClick={handleLogout}>
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <NavLink to="/login" className="header-action">
                <Icon name="user" size={22} />
                <span className="header-action-label">Mi cuenta</span>
              </NavLink>
            )}

            <NavLink to="/carrito" className="header-action" aria-label={`Carrito, ${cart.items_count} productos`}>
              <span className="header-action-icon">
                <Icon name="cart" size={24} />
                <span className="count-badge count-badge-red">{cart.items_count}</span>
              </span>
              <span className="header-action-label">Carrito</span>
            </NavLink>
          </nav>
        </div>

        <div className="container catbar">
          <div className="dropdown" ref={catMenu.ref}>
            <button type="button" className="catbar-all" onClick={catMenu.toggle} aria-expanded={catMenu.open}>
              <Icon name="menu" /> Categorías <Icon name="chevronDown" size={18} />
            </button>
            {catMenu.open && (
              <div className="dropdown-menu mega-menu" onClick={catMenu.close}>
                {parents.map((c) => (
                  <div key={c.id} className="mega-col">
                    <Link to={`/catalogo?category=${c.slug}`} className="mega-title">
                      <Icon name={iconForCategory(c.slug)} size={18} /> {c.name}
                    </Link>
                    {c.children?.map((child) => (
                      <Link key={child.id} to={`/catalogo?category=${child.slug}`}>
                        {child.name}
                      </Link>
                    ))}
                  </div>
                ))}
                <Link to="/catalogo" className="mega-all">
                  Ver todo el catálogo <Icon name="arrowRight" size={16} />
                </Link>
              </div>
            )}
          </div>

          <nav className="catbar-links" aria-label="Secciones">
            {NAV_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className={currentPath === link.to ? 'active' : ''}>
                {link.label}
                {link.badge && <span className="pill-red">{link.badge}</span>}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="container main">
        <Suspense fallback={<Loader />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Logo tagline />
            <p>Cámaras, redes, accesorios UGREEN, tecnología, estabilizadores y electrohogar con envío a todo el Perú.</p>
            <div className="footer-social">
              {SOCIAL_LINKS.map((s) => (
                <a key={s.name} href={s.url} target="_blank" rel="noreferrer" aria-label={s.name}>
                  <Icon name={s.icon} size={20} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4>Categorías</h4>
            {parents.map((c) => (
              <Link key={c.id} to={`/catalogo?category=${c.slug}`}>
                {c.name}
              </Link>
            ))}
          </div>

          <div>
            <h4>Ayuda</h4>
            <Link to="/mis-pedidos">Mis pedidos</Link>
            <Link to="/contacto">Contacto</Link>
            <Link to="/contacto#preguntas">Preguntas frecuentes</Link>
            <Link to="/marcas">Marcas</Link>
          </div>

          <div>
            <h4>Contacto</h4>
            <span>
              <Icon name="phone" size={16} /> {CONTACT.whatsapp}
            </span>
            <span>
              <Icon name="mail" size={16} /> {CONTACT.email}
            </span>
            <span>
              <Icon name="clock" size={16} /> {CONTACT.hours}
            </span>
          </div>

          <Newsletter />
        </div>
        <div className="container footer-bottom">
          © {YEAR} {STORE_NAME}. Todos los derechos reservados.
        </div>
      </footer>

      {!location.pathname.startsWith('/admin') && (
        <a className="whatsapp-float" href={whatsappUrl} target="_blank" rel="noreferrer">
          <span className="whatsapp-text">
            <strong>¿Necesitas ayuda?</strong>
            <span>Escríbenos por WhatsApp</span>
          </span>
          <span className="whatsapp-icon">
            <Icon name="whatsapp" size={34} />
          </span>
        </a>
      )}
    </div>
  )
}
