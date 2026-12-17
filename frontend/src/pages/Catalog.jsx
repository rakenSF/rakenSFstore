import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Alert from '../components/Alert'
import Loader from '../components/Loader'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import useApi from '../hooks/useApi'

const FILTER_KEYS = ['q', 'category', 'brand', 'min_price', 'max_price', 'in_stock', 'sort', 'page']

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const params = Object.fromEntries(FILTER_KEYS.filter((k) => searchParams.get(k)).map((k) => [k, searchParams.get(k)]))

  const products = useApi('/products', { per_page: 12, ...params })
  const categories = useApi('/categories')
  const brands = useApi('/brands')

  // Inputs de precio con estado local para no consultar en cada tecla.
  const [price, setPrice] = useState({ min: params.min_price ?? '', max: params.max_price ?? '' })
  useEffect(() => {
    setPrice({ min: searchParams.get('min_price') ?? '', max: searchParams.get('max_price') ?? '' })
  }, [searchParams])

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value === '' || value === null || value === false) next.delete(key)
    else next.set(key, value)
    if (key !== 'page') next.delete('page')
    setSearchParams(next)
  }

  const applyPrice = (e) => {
    e.preventDefault()
    const next = new URLSearchParams(searchParams)
    if (price.min) next.set('min_price', price.min)
    else next.delete('min_price')
    if (price.max) next.set('max_price', price.max)
    else next.delete('max_price')
    next.delete('page')
    setSearchParams(next)
  }

  return (
    <div className="catalog">
      <aside className="filters">
        <h3>Filtros</h3>

        <label className="field">
          <span>Buscar</span>
          <input
            defaultValue={params.q ?? ''}
            key={params.q ?? ''}
            placeholder="Nombre o SKU"
            onKeyDown={(e) => e.key === 'Enter' && setFilter('q', e.currentTarget.value.trim())}
          />
        </label>

        <label className="field">
          <span>Categoría</span>
          <select value={params.category ?? ''} onChange={(e) => setFilter('category', e.target.value)}>
            <option value="">Todas</option>
            {categories.data?.map((c) => [
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>,
              ...(c.children ?? []).map((ch) => (
                <option key={ch.id} value={ch.slug}>
                  — {ch.name}
                </option>
              )),
            ])}
          </select>
        </label>

        <label className="field">
          <span>Marca</span>
          <select value={params.brand ?? ''} onChange={(e) => setFilter('brand', e.target.value)}>
            <option value="">Todas</option>
            {brands.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <form onSubmit={applyPrice} className="field">
          <span>Precio (S/)</span>
          <div className="row">
            <input type="number" min="0" placeholder="Mín" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} />
            <input type="number" min="0" placeholder="Máx" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} />
          </div>
          <button className="btn btn-sm btn-ghost">Aplicar</button>
        </form>

        <label className="check">
          <input type="checkbox" checked={params.in_stock === '1'} onChange={(e) => setFilter('in_stock', e.target.checked ? '1' : '')} />
          Solo con stock
        </label>

        {Object.keys(params).length > 0 && (
          <button className="btn btn-sm btn-ghost" onClick={() => setSearchParams({})}>
            Limpiar filtros
          </button>
        )}
      </aside>

      <section>
        <div className="section-head">
          <h1>Catálogo</h1>
          <select value={params.sort ?? 'newest'} onChange={(e) => setFilter('sort', e.target.value)} aria-label="Ordenar">
            <option value="newest">Más recientes</option>
            <option value="price_asc">Precio: menor a mayor</option>
            <option value="price_desc">Precio: mayor a menor</option>
            <option value="name">Nombre</option>
          </select>
        </div>

        <Alert>{products.error}</Alert>
        {products.loading ? (
          <Loader />
        ) : products.data?.data.length === 0 ? (
          <p className="empty">No encontramos productos con esos filtros.</p>
        ) : (
          <>
            <p className="muted small">{products.data?.meta.total} productos</p>
            <div className="grid">
              {products.data?.data.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
            <Pagination meta={products.data?.meta} onChange={(page) => setFilter('page', page)} />
          </>
        )}
      </section>
    </div>
  )
}
