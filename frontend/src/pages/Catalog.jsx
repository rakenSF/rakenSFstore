import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../components/Alert'
import Icon from '../components/Icon'
import Pagination from '../components/Pagination'
import ProductCard from '../components/ProductCard'
import { HIDDEN_FILTERS, PRICE_RANGES, SORT_OPTIONS, iconForCategory } from '../config/store'
import useApi from '../hooks/useApi'
import { formatMoney } from '../utils/format'

const SPEC_SEPARATOR = '::'
const PER_PAGE = 12
const VISIBLE_OPTIONS = 6 // opciones visibles por grupo antes de «Ver más»

/** Busca una categoría (y su padre) por slug en el árbol que devuelve la API. */
function findCategory(tree, slug) {
  for (const parent of tree ?? []) {
    if (parent.slug === slug) return { category: parent, parent: null }
    const child = parent.children?.find((c) => c.slug === slug)
    if (child) return { category: child, parent }
  }
  return { category: null, parent: null }
}

/** Lee los filtros de la URL. Las especificaciones van como spec=Nombre::Valor (repetible). */
function readFilters(searchParams) {
  const specs = {}
  for (const entry of searchParams.getAll('spec')) {
    const [name, value] = entry.split(SPEC_SEPARATOR)
    if (name && value) (specs[name] ??= []).push(value)
  }
  return {
    q: searchParams.get('q') ?? '',
    category: searchParams.get('category') ?? '',
    brands: (searchParams.get('brands') ?? '').split(',').filter(Boolean),
    specs,
    min_price: searchParams.get('min_price') ?? '',
    max_price: searchParams.get('max_price') ?? '',
    on_sale: searchParams.get('on_sale') === '1',
    in_stock: searchParams.get('in_stock') === '1',
    sort: searchParams.get('sort') ?? 'best_selling',
    page: searchParams.get('page') ?? '',
  }
}

/** Texto del rango de precio activo: «S/ 100 – S/ 200», «Desde S/ 300»… */
function priceLabel(min, max) {
  if (min && max) return `${formatMoney(min)} – ${formatMoney(max)}`
  if (min) return `Desde ${formatMoney(min)}`
  return `Hasta ${formatMoney(max)}`
}

/** Grupo de filtro plegable con «Ver más» cuando tiene muchas opciones. */
function FilterGroup({ title, count, defaultOpen = true, children }) {
  return (
    <details className="filter-group" open={defaultOpen}>
      <summary>
        <span>{title}</span>
        {count > 0 && <span className="filter-count">{count}</span>}
        <Icon name="chevronDown" size={18} className="filter-chevron" />
      </summary>
      <div className="filter-body">{children}</div>
    </details>
  )
}

function OptionList({ options, selected, onToggle, searchable = false }) {
  const [expanded, setExpanded] = useState(false)
  const [term, setTerm] = useState('')
  const filtered = term ? options.filter((o) => o.label.toLowerCase().includes(term.toLowerCase())) : options
  // Las opciones marcadas siempre se ven, aunque la lista esté recogida.
  const visible = expanded || term ? filtered : filtered.filter((o, i) => i < VISIBLE_OPTIONS || selected.includes(o.value))

  return (
    <>
      {searchable && options.length > VISIBLE_OPTIONS && (
        <input className="filter-search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar…" aria-label="Buscar opción" />
      )}
      {visible.map((o) => (
        <label key={o.value} className={`filter-option${selected.includes(o.value) ? ' checked' : ''}`}>
          <input type="checkbox" checked={selected.includes(o.value)} onChange={() => onToggle(o.value)} />
          <span className="filter-option-label">{o.label}</span>
          <span className="filter-option-count">{o.count}</span>
        </label>
      ))}
      {!term && filtered.length > VISIBLE_OPTIONS && (
        <button type="button" className="filter-more" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Ver menos' : `Ver ${filtered.length - VISIBLE_OPTIONS} más`}
          <Icon name="chevronDown" size={14} className={expanded ? 'flip' : ''} />
        </button>
      )}
    </>
  )
}

function SkeletonCard() {
  return (
    <div className="product-card skeleton-card" aria-hidden="true">
      <span className="sk sk-img" />
      <span className="sk sk-line short" />
      <span className="sk sk-line" />
      <span className="sk sk-line half" />
      <span className="sk sk-btn" />
    </div>
  )
}

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [view, setView] = useState('grid')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const f = readFilters(searchParams)
  const [price, setPrice] = useState({ min: f.min_price, max: f.max_price })

  const apiParams = {
    per_page: PER_PAGE,
    sort: f.sort,
    ...(f.q && { q: f.q }),
    ...(f.category && { category: f.category }),
    ...(f.brands.length && { brands: f.brands }),
    ...(Object.keys(f.specs).length && { specs: f.specs }),
    ...(f.min_price && { min_price: f.min_price }),
    ...(f.max_price && { max_price: f.max_price }),
    ...(f.on_sale && { on_sale: 1 }),
    ...(f.in_stock && { in_stock: 1 }),
    ...(f.page && { page: f.page }),
  }

  const products = useApi('/products', apiParams)
  const facets = useApi('/products/facets', { ...(f.q && { q: f.q }), ...(f.category && { category: f.category }) })
  const categories = useApi('/categories')
  const { category, parent } = findCategory(categories.data, f.category)

  // Cada cambio parte de la URL más reciente, aunque la anterior aún no se haya aplicado:
  // así dos clics seguidos no se pisan entre sí.
  const pendingParams = useRef(null)
  useEffect(() => {
    pendingParams.current = null
  }, [searchParams])

  const update = (mutate) => {
    const next = new URLSearchParams(pendingParams.current ?? searchParams)
    mutate(next)
    next.delete('page')
    pendingParams.current = next
    setSearchParams(next)
  }

  const toggleBrand = (id) =>
    update((next) => {
      const set = new Set(readFilters(next).brands)
      if (set.has(id)) set.delete(id)
      else set.add(id)
      if (set.size) next.set('brands', [...set].join(','))
      else next.delete('brands')
    })

  const toggleSpec = (name, value) =>
    update((next) => {
      const entry = `${name}${SPEC_SEPARATOR}${value}`
      const all = next.getAll('spec')
      next.delete('spec')
      const updated = all.includes(entry) ? all.filter((e) => e !== entry) : [...all, entry]
      updated.forEach((e) => next.append('spec', e))
    })

  const setPriceRange = (min, max) => {
    setPrice({ min, max })
    update((next) => {
      if (min) next.set('min_price', min)
      else next.delete('min_price')
      if (max) next.set('max_price', max)
      else next.delete('max_price')
    })
  }

  const toggleFlag = (key) =>
    update((next) => {
      if (next.get(key) === '1') next.delete(key)
      else next.set(key, '1')
    })

  const clearFilters = () => {
    setPrice({ min: '', max: '' })
    const next = new URLSearchParams()
    if (f.category) next.set('category', f.category)
    if (f.q) next.set('q', f.q)
    if (searchParams.get('sort')) next.set('sort', f.sort)
    setSearchParams(next)
  }

  const setPage = (page) => {
    const next = new URLSearchParams(searchParams)
    next.set('page', page)
    setSearchParams(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Etiquetas de los filtros aplicados (se quitan con un clic).
  const brandNames = Object.fromEntries((facets.data?.brands ?? []).map((b) => [String(b.id), b.name]))
  const chips = [
    ...(f.q ? [{ key: 'q', label: `«${f.q}»`, remove: () => update((n) => n.delete('q')) }] : []),
    ...f.brands.map((id) => ({ key: `b${id}`, label: brandNames[id] ?? 'Marca', remove: () => toggleBrand(id) })),
    ...Object.entries(f.specs).flatMap(([name, values]) =>
      values.map((v) => ({ key: `${name}${v}`, label: `${name}: ${v}`, remove: () => toggleSpec(name, v) })),
    ),
    ...(f.min_price || f.max_price ? [{ key: 'price', label: priceLabel(f.min_price, f.max_price), remove: () => setPriceRange('', '') }] : []),
    ...(f.on_sale ? [{ key: 'sale', label: 'En oferta', remove: () => toggleFlag('on_sale') }] : []),
    ...(f.in_stock ? [{ key: 'stock', label: 'Con stock', remove: () => toggleFlag('in_stock') }] : []),
  ]
  const filterCount = chips.filter((c) => c.key !== 'q').length

  const title = category?.name ?? (f.q ? `Resultados para «${f.q}»` : f.on_sale ? 'Ofertas' : 'Todos los productos')
  const subtitle = category?.description ?? (f.on_sale ? 'Precios especiales por tiempo limitado' : 'Encuentra todo lo que necesitas')
  const meta = products.data?.meta
  const list = products.data?.data ?? []
  const firstLoad = products.loading && !products.data
  const specs = (facets.data?.specs ?? []).filter((s) => !HIDDEN_FILTERS.includes(s.name))
  const priceBounds = facets.data?.price

  return (
    <div className="catalog-page">
      <nav className="breadcrumb small" aria-label="Ruta">
        <Link to="/">Inicio</Link>
        <Icon name="chevronRight" size={14} />
        {parent && (
          <>
            <Link to={`/catalogo?category=${parent.slug}`}>{parent.name}</Link>
            <Icon name="chevronRight" size={14} />
          </>
        )}
        <span>{category?.name ?? 'Catálogo'}</span>
      </nav>

      <header className="catalog-banner">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {meta && <span className="catalog-banner-count">{meta.total === 1 ? '1 producto' : `${meta.total} productos`}</span>}
        </div>
        {category?.image ? (
          <img src={category.image} alt="" className="catalog-banner-img" />
        ) : (
          <Icon name={iconForCategory(category?.slug ?? parent?.slug)} size={110} className="catalog-banner-icon" />
        )}
      </header>

      {category && !parent && category.children?.length > 0 && (
        <div className="subcats" aria-label="Subcategorías">
          <Link to={`/catalogo?category=${category.slug}`} className="chip chip-active">
            Todo {category.name}
          </Link>
          {category.children.map((c) => (
            <Link key={c.id} to={`/catalogo?category=${c.slug}`} className="chip">
              {c.name}
            </Link>
          ))}
        </div>
      )}

      <div className="catalog">
        {filtersOpen && <div className="filters-backdrop" onClick={() => setFiltersOpen(false)} aria-hidden="true" />}
        <aside className={`filters${filtersOpen ? ' open' : ''}`} aria-label="Filtros">
          <div className="filters-head">
            <h2>
              <Icon name="filter" size={18} /> Filtrar por
            </h2>
            {filterCount > 0 && (
              <button type="button" className="link-btn small" onClick={clearFilters}>
                Limpiar ({filterCount})
              </button>
            )}
            <button type="button" className="filters-close" onClick={() => setFiltersOpen(false)} aria-label="Cerrar filtros">
              <Icon name="close" />
            </button>
          </div>

          <FilterGroup title="Disponibilidad" count={(f.on_sale ? 1 : 0) + (f.in_stock ? 1 : 0)}>
            <label className="switch-row">
              <span>Solo ofertas</span>
              <input type="checkbox" role="switch" checked={f.on_sale} onChange={() => toggleFlag('on_sale')} />
            </label>
            <label className="switch-row">
              <span>Solo con stock</span>
              <input type="checkbox" role="switch" checked={f.in_stock} onChange={() => toggleFlag('in_stock')} />
            </label>
          </FilterGroup>

          {facets.data?.brands.length > 0 && (
            <FilterGroup title="Marca" count={f.brands.length}>
              <OptionList
                searchable
                options={facets.data.brands.map((b) => ({ value: String(b.id), label: b.name, count: b.count }))}
                selected={f.brands}
                onToggle={toggleBrand}
              />
            </FilterGroup>
          )}

          <FilterGroup title="Precio" count={f.min_price || f.max_price ? 1 : 0}>
            <div className="price-presets">
              {PRICE_RANGES.filter((r) => r.min || r.max).map((r) => {
                const active = f.min_price === r.min && f.max_price === r.max
                return (
                  <button
                    key={r.label}
                    type="button"
                    className={active ? 'active' : ''}
                    onClick={() => (active ? setPriceRange('', '') : setPriceRange(r.min, r.max))}
                    aria-pressed={active}
                  >
                    {r.label}
                  </button>
                )
              })}
            </div>
            <form
              className="price-custom"
              onSubmit={(e) => {
                e.preventDefault()
                setPriceRange(price.min, price.max)
              }}
            >
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={price.min}
                onChange={(e) => setPrice({ ...price, min: e.target.value })}
                placeholder={priceBounds ? `S/ ${Math.floor(priceBounds.min)}` : 'Mínimo'}
                aria-label="Precio mínimo"
              />
              <span>–</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={price.max}
                onChange={(e) => setPrice({ ...price, max: e.target.value })}
                placeholder={priceBounds ? `S/ ${Math.ceil(priceBounds.max)}` : 'Máximo'}
                aria-label="Precio máximo"
              />
              <button type="submit" className="price-go" aria-label="Aplicar precio">
                <Icon name="arrowRight" size={16} />
              </button>
            </form>
          </FilterGroup>

          {specs.map((spec) => (
            <FilterGroup key={spec.name} title={spec.name} count={f.specs[spec.name]?.length ?? 0}>
              <OptionList
                options={spec.values.map((v) => ({ value: v.value, label: v.value, count: v.count }))}
                selected={f.specs[spec.name] ?? []}
                onToggle={(value) => toggleSpec(spec.name, value)}
              />
            </FilterGroup>
          ))}

          <div className="filters-apply-bar">
            <button type="button" className="btn btn-block" onClick={() => setFiltersOpen(false)}>
              Ver {meta?.total ?? ''} productos
            </button>
          </div>
        </aside>

        <section className="catalog-results">
          <div className="catalog-toolbar">
            <button type="button" className="btn btn-ghost btn-sm filters-toggle" onClick={() => setFiltersOpen(true)}>
              <Icon name="filter" size={16} /> Filtros {filterCount > 0 && <span className="filter-count">{filterCount}</span>}
            </button>
            <span className="results-count">
              {meta?.total > 0 ? (
                <>
                  Mostrando <strong>{meta.from}–{meta.to}</strong> de <strong>{meta.total}</strong>
                </>
              ) : meta ? (
                'Sin resultados'
              ) : (
                ''
              )}
            </span>
            <label className="sort">
              <span>Ordenar por</span>
              <select value={f.sort} onChange={(e) => update((next) => next.set('sort', e.target.value))}>
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="view-toggle" role="group" aria-label="Vista">
              <button type="button" className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label="Cuadrícula" aria-pressed={view === 'grid'}>
                <Icon name="grid" size={18} />
              </button>
              <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="Lista" aria-pressed={view === 'list'}>
                <Icon name="list" size={18} />
              </button>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="active-filters" aria-label="Filtros aplicados">
              {chips.map((c) => (
                <button key={c.key} type="button" className="active-chip" onClick={c.remove} aria-label={`Quitar filtro ${c.label}`}>
                  {c.label} <Icon name="close" size={14} />
                </button>
              ))}
              {filterCount > 1 && (
                <button type="button" className="link-btn small" onClick={clearFilters}>
                  Limpiar todo
                </button>
              )}
            </div>
          )}

          <Alert>{products.error}</Alert>
          {firstLoad ? (
            <div className="grid grid-catalog">
              {Array.from({ length: 8 }, (_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="catalog-empty">
              <Icon name="search" size={44} />
              <h2>No encontramos productos</h2>
              <p>Prueba quitando algún filtro o buscando con otras palabras.</p>
              <div className="row">
                {filterCount > 0 && (
                  <button type="button" className="btn" onClick={clearFilters}>
                    Limpiar filtros
                  </button>
                )}
                <Link to="/catalogo" className="btn btn-ghost">
                  Ver todo el catálogo
                </Link>
              </div>
            </div>
          ) : (
            <div className={`${view === 'list' ? 'product-list' : 'grid grid-catalog'}${products.loading ? ' is-refreshing' : ''}`}>
              {list.map((p) => (
                <ProductCard key={p.id} product={p} layout={view} />
              ))}
            </div>
          )}
          <Pagination meta={meta} onChange={setPage} />
        </section>
      </div>
    </div>
  )
}
