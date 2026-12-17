import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

const YEAR = new Date().getFullYear()

export default function Layout() {
  const { user, isAdmin, logout } = useAuth()
  const { cart } = useCart()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const search = (e) => {
    e.preventDefault()
    navigate(q.trim() ? `/catalogo?q=${encodeURIComponent(q.trim())}` : '/catalogo')
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <Link to="/" className="logo">
            Tienda
          </Link>

          <form className="search" onSubmit={search} role="search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar productos…" aria-label="Buscar" />
          </form>

          <nav className="nav">
            <NavLink to="/catalogo">Catálogo</NavLink>
            {user ? (
              <>
                <NavLink to="/mis-pedidos">Mis pedidos</NavLink>
                <NavLink to="/direcciones">Direcciones</NavLink>
                {/* El menú admin solo se oculta aquí; la API rechaza a quien no sea super_admin. */}
                {isAdmin && <NavLink to="/admin">Admin</NavLink>}
                <button className="link-btn" onClick={handleLogout}>
                  Salir
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">Ingresar</NavLink>
                <NavLink to="/registro" className="btn btn-sm">
                  Crear cuenta
                </NavLink>
              </>
            )}
            <NavLink to="/carrito" className="cart-link" aria-label="Carrito">
              🛒 <span className="cart-count">{cart.items_count}</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="container main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">© {YEAR} Tienda · Hecho con Laravel y React</div>
      </footer>
    </div>
  )
}
