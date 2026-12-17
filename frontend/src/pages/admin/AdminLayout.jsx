import { NavLink, Outlet } from 'react-router-dom'

const LINKS = [
  ['/admin', 'Resumen', true],
  ['/admin/pedidos', 'Pedidos'],
  ['/admin/productos', 'Productos'],
  ['/admin/inventario', 'Inventario'],
  ['/admin/categorias', 'Categorías'],
  ['/admin/marcas', 'Marcas'],
  ['/admin/cupones', 'Cupones'],
  ['/admin/resenas', 'Reseñas'],
  ['/admin/usuarios', 'Usuarios'],
]

export default function AdminLayout() {
  return (
    <div className="admin">
      <aside className="admin-nav">
        <h3>Panel admin</h3>
        {LINKS.map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end}>
            {label}
          </NavLink>
        ))}
      </aside>
      <section className="admin-content">
        <Outlet />
      </section>
    </div>
  )
}
