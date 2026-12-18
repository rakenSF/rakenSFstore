import { Suspense } from 'react'
import Loader from '../../components/Loader'
import { NavLink, Outlet } from 'react-router-dom'

// Menú del panel agrupado por área.
const GROUPS = [
  {
    title: 'General',
    links: [
      ['/admin', 'Resumen', true],
      ['/admin/pedidos', 'Pedidos'],
    ],
  },
  {
    title: 'Ventas',
    links: [
      ['/caja', 'Caja (tienda física)'],
      ['/caja/ventas', 'Ventas en tienda'],
      ['/admin/comprobantes', 'Comprobantes'],
    ],
  },
  {
    title: 'Compras',
    links: [
      ['/admin/compras', 'Facturas de compra'],
      ['/admin/proveedores', 'Proveedores'],
    ],
  },
  {
    title: 'Inventario',
    links: [
      ['/admin/productos', 'Productos'],
      ['/admin/inventario', 'Stock'],
      ['/admin/kardex', 'Kardex'],
      ['/admin/categorias', 'Categorías'],
      ['/admin/marcas', 'Marcas'],
    ],
  },
  {
    title: 'Tienda en línea',
    links: [
      ['/admin/banners', 'Banners'],
      ['/admin/cupones', 'Cupones'],
      ['/admin/resenas', 'Reseñas'],
      ['/admin/usuarios', 'Usuarios y vendedores'],
    ],
  },
]

export default function AdminLayout() {
  return (
    <div className="admin">
      <aside className="admin-nav">
        <h3>Panel admin</h3>
        {GROUPS.map((group) => (
          <div key={group.title} className="admin-nav-group">
            <span className="admin-nav-title">{group.title}</span>
            {group.links.map(([to, label, end]) => (
              <NavLink key={to} to={to} end={end}>
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </aside>
      <section className="admin-content">
        <Suspense fallback={<Loader />}>
          <Outlet />
        </Suspense>
      </section>
    </div>
  )
}
