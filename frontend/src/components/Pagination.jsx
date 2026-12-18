import Icon from './Icon'

/** Páginas a mostrar: primera, última, la actual y sus vecinas; el resto se resume con «…». */
function pageList(page, last) {
  const pages = new Set([1, last, page - 1, page, page + 1].filter((p) => p >= 1 && p <= last))
  const sorted = [...pages].sort((a, b) => a - b)
  const out = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`)
    out.push(p)
  })
  return out
}

export default function Pagination({ meta, onChange }) {
  if (!meta || meta.last_page <= 1) return null
  const { current_page: page, last_page: last } = meta

  return (
    <nav className="pagination" aria-label="Paginación">
      <button type="button" className="page-btn" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Página anterior">
        <Icon name="chevronLeft" size={18} />
      </button>
      {pageList(page, last).map((p) =>
        typeof p === 'string' ? (
          <span key={p} className="page-gap">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            className={`page-btn${p === page ? ' active' : ''}`}
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className="page-btn" disabled={page >= last} onClick={() => onChange(page + 1)} aria-label="Página siguiente">
        <Icon name="chevronRight" size={18} />
      </button>
    </nav>
  )
}
