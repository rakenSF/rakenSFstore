export default function Pagination({ meta, onChange }) {
  if (!meta || meta.last_page <= 1) return null
  const { current_page: page, last_page: last } = meta

  return (
    <nav className="pagination" aria-label="Paginación">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Anterior
      </button>
      <span>
        Página {page} de {last}
      </span>
      <button className="btn btn-ghost" disabled={page >= last} onClick={() => onChange(page + 1)}>
        Siguiente →
      </button>
    </nav>
  )
}
