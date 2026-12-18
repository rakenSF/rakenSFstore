import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import api from '../api/client'
import { formatMoney } from '../utils/format'
import Icon from './Icon'
import ProductImage from './ProductImage'

/**
 * Buscador de la cabecera: sugerencias en vivo (nombre, marca o código/SKU), navegación con teclado
 * y botón para borrar. El texto se mantiene solo mientras se ven los resultados de esa búsqueda.
 */
export default function SearchBox() {
  const navigate = useNavigate()
  const location = useLocation()
  const boxRef = useRef(null)
  const inputRef = useRef(null)

  // Término de la URL cuando se están viendo resultados; fuera del catálogo, vacío.
  const urlQ = location.pathname === '/catalogo' ? (new URLSearchParams(location.search).get('q') ?? '') : ''
  const [q, setQ] = useState(urlQ)
  const [syncedWith, setSyncedWith] = useState(urlQ)
  if (syncedWith !== urlQ) {
    // Al cambiar de página se actualiza (o se limpia) el texto del buscador.
    setSyncedWith(urlQ)
    setQ(urlQ)
  }

  const [results, setResults] = useState({ term: '', items: [], total: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const term = q.trim()
  const ready = term.length >= 2 && results.term === term

  useEffect(() => {
    if (term.length < 2) return
    let cancelled = false
    const id = setTimeout(() => {
      api
        .get('/products', { params: { q: term, per_page: 6, sort: 'best_selling' } })
        .then(({ data }) => !cancelled && setResults({ term, items: data.data, total: data.meta?.total ?? data.data.length }))
        .catch(() => !cancelled && setResults({ term, items: [], total: 0 }))
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [term])

  useEffect(() => {
    const onClick = (e) => !boxRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const goToResults = () => {
    setOpen(false)
    inputRef.current?.blur()
    navigate(term ? `/catalogo?q=${encodeURIComponent(term)}` : '/catalogo')
  }

  const goToProduct = (p) => {
    setOpen(false)
    setQ('')
    inputRef.current?.blur()
    navigate(`/producto/${p.slug}`)
  }

  const clear = () => {
    setQ('')
    setResults({ term: '', items: [], total: 0 })
    if (urlQ) {
      const params = new URLSearchParams(location.search)
      params.delete('q')
      params.delete('page')
      navigate(`/catalogo${params.toString() ? `?${params}` : ''}`)
    }
    inputRef.current?.focus()
  }

  const items = ready ? results.items : []
  const showPanel = open && term.length >= 2

  return (
    <div className="search-box" ref={boxRef}>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (active >= 0 && items[active]) goToProduct(items[active])
          else goToResults()
        }}
      >
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, items.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, -1))
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
          placeholder="Buscar por producto, marca o código…"
          aria-label="Buscar"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls="search-suggestions"
          autoComplete="off"
        />
        {q && (
          <button type="button" className="search-clear" onClick={clear} aria-label="Borrar búsqueda">
            <Icon name="close" size={16} />
          </button>
        )}
        <button type="submit" aria-label="Buscar">
          <Icon name="search" />
        </button>
      </form>

      {showPanel && (
        <div className="search-panel" id="search-suggestions" role="listbox">
          {!ready ? (
            <p className="search-hint">Buscando…</p>
          ) : items.length === 0 ? (
            <p className="search-hint">
              No encontramos «{term}». Prueba con otro nombre, la marca o el código del producto.
            </p>
          ) : (
            <>
              <ul>
                {items.map((p, i) => (
                  <li key={p.id} role="option" aria-selected={i === active}>
                    <button
                      type="button"
                      className={i === active ? 'active' : ''}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => goToProduct(p)}
                    >
                      <span className="search-thumb">
                        <ProductImage src={p.image} alt="" category={p.category?.slug} size="sm" />
                      </span>
                      <span className="search-info">
                        <strong>{p.name}</strong>
                        <span className="muted small">
                          {p.brand?.name ?? p.category?.name}
                          {p.total_stock === 0 && ' · Agotado'}
                        </span>
                      </span>
                      <span className="search-price">
                        {formatMoney(p.min_price)}
                        {p.compare_price && <s>{formatMoney(p.compare_price)}</s>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="search-all" onClick={goToResults}>
                Ver los {results.total} resultados para «{term}» <Icon name="arrowRight" size={16} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
