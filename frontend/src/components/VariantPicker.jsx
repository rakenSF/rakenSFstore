import { useEffect, useRef, useState } from 'react'
import api from '../api/client'
import { formatMoney } from '../utils/format'

/**
 * Buscador de productos (variantes) por nombre o SKU.
 * endpoint: '/admin/inventory' (admin, incluye costo) o '/pos/products' (caja).
 */
export default function VariantPicker({ endpoint = '/admin/inventory', onPick, placeholder = 'Buscar producto por nombre o SKU…', autoFocus = false }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return
    let cancelled = false
    const id = setTimeout(() => {
      api
        .get(endpoint, { params: { q: term, per_page: 12 } })
        .then(({ data }) => !cancelled && setResults(data.data ?? []))
        .catch(() => !cancelled && setResults([]))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [q, endpoint])

  useEffect(() => {
    const onClick = (e) => !boxRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const pick = (v) => {
    onPick(v)
    setQ('')
    setResults([])
    setOpen(false)
  }

  const productName = (v) => (typeof v.product?.name === 'string' ? v.product.name : '')
  const visible = q.trim().length >= 2 ? results : []

  return (
    <div className="variant-picker" ref={boxRef}>
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (visible.length > 0) pick(visible[0])
          }
        }}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label="Buscar producto"
      />
      {open && visible.length > 0 && (
        <ul className="variant-results" role="listbox">
          {visible.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => pick(v)}>
                <span>
                  <strong>{productName(v)}</strong> {v.name && <span className="muted">({v.name})</span>}
                  <br />
                  <span className="muted small">
                    {v.sku} · Stock {v.stock}
                  </span>
                </span>
                <span className="small">{formatMoney(v.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
