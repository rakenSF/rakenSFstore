import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import ProductCard from '../components/ProductCard'
import useApi from '../hooks/useApi'

export default function Home() {
  const products = useApi('/products', { per_page: 8, sort: 'newest' })
  const categories = useApi('/categories')

  return (
    <>
      <section className="hero">
        <div>
          <h1>Todo lo que buscas, en un solo lugar</h1>
          <p>Tecnología, hogar y moda con envío a todo el Perú.</p>
          <Link to="/catalogo" className="btn btn-lg">
            Ver catálogo
          </Link>
        </div>
      </section>

      {categories.data?.length > 0 && (
        <section className="section">
          <h2>Categorías</h2>
          <div className="chips">
            {categories.data.map((c) => (
              <Link key={c.id} to={`/catalogo?category=${c.slug}`} className="chip">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Novedades</h2>
          <Link to="/catalogo">Ver todo →</Link>
        </div>
        <Alert>{products.error}</Alert>
        {products.loading ? (
          <Loader />
        ) : (
          <div className="grid">
            {products.data?.data.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
