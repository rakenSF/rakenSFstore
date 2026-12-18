import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client'
import Loader from '../components/Loader'
import ProductCard from '../components/ProductCard'
import { useFavorites } from '../context/FavoritesContext'

export default function Favorites() {
  const { slugs } = useFavorites()
  const [products, setProducts] = useState(null)
  const key = slugs.join(',')

  useEffect(() => {
    let cancelled = false
    const list = key ? key.split(',') : []
    // Se ignoran los productos que ya no existen o están inactivos.
    Promise.all(list.map((slug) => api.get(`/products/${slug}`).then((r) => r.data, () => null))).then((items) => {
      if (cancelled) return
      setProducts(
        // El detalle ya trae precio, precio anterior y descuento de la variante más barata.
        items.filter(Boolean).map((p) => ({
          ...p,
          image: p.images?.[0]?.url,
          total_stock: p.variants.reduce((sum, v) => sum + v.stock, 0),
        })),
      )
    })
    return () => {
      cancelled = true
    }
  }, [key])

  return (
    <section className="section">
      <h1>Favoritos</h1>
      {products === null ? (
        <Loader />
      ) : products.length === 0 ? (
        <div className="empty">
          <p>Aún no tienes productos favoritos. Toca el corazón de un producto para guardarlo aquí.</p>
          <Link to="/catalogo" className="btn">
            Ver catálogo
          </Link>
        </div>
      ) : (
        <div className="grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </section>
  )
}
