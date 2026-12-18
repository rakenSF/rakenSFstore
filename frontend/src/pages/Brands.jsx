import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import useApi from '../hooks/useApi'

export default function Brands() {
  const brands = useApi('/brands')
  const list = (brands.data ?? []).filter((b) => b.products_count > 0)

  return (
    <section className="section">
      <header className="catalog-banner">
        <div>
          <h1>Nuestras marcas</h1>
          <p>Trabajamos con marcas líderes y productos originales con garantía.</p>
        </div>
      </header>
      <Alert>{brands.error}</Alert>
      {brands.loading ? (
        <Loader />
      ) : (
        <div className="brand-grid">
          {list.map((b) => (
            <Link key={b.id} to={`/catalogo?brands=${b.id}`} className="brand-card">
              <strong>{b.name}</strong>
              <span className="muted small">
                {b.products_count} {b.products_count === 1 ? 'producto' : 'productos'}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
