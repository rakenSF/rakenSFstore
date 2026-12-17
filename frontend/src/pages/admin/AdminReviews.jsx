import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorMessage } from '../../api/client'
import Alert from '../../components/Alert'
import Loader from '../../components/Loader'
import Pagination from '../../components/Pagination'
import useApi from '../../hooks/useApi'
import { formatDate } from '../../utils/format'

export default function AdminReviews() {
  const [approved, setApproved] = useState('0')
  const [page, setPage] = useState(1)
  const { data, setData, loading, error, reload } = useApi('/admin/reviews', { approved: approved === '' ? undefined : approved, page })
  const [msg, setMsg] = useState('')

  const moderate = async (r, value) => {
    try {
      const { data: updated } = await api.patch(`/admin/reviews/${r.id}`, { approved: value })
      setData({ ...data, data: data.data.map((x) => (x.id === r.id ? updated : x)) })
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

  const remove = async (r) => {
    if (!confirm('¿Eliminar esta reseña?')) return
    try {
      await api.delete(`/admin/reviews/${r.id}`)
      reload()
    } catch (e) {
      setMsg(errorMessage(e))
    }
  }

  return (
    <>
      <div className="section-head">
        <h1>Reseñas</h1>
        <select
          value={approved}
          onChange={(e) => {
            setApproved(e.target.value)
            setPage(1)
          }}
        >
          <option value="0">Pendientes de aprobación</option>
          <option value="1">Publicadas</option>
          <option value="">Todas</option>
        </select>
      </div>
      <Alert>{msg || error}</Alert>
      {loading ? (
        <Loader />
      ) : data?.data.length === 0 ? (
        <p className="empty">No hay reseñas en esta vista.</p>
      ) : (
        <ul className="reviews">
          {data?.data.map((r) => (
            <li key={r.id} className="card">
              <div className="section-head">
                <span>
                  <strong>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</strong> · {r.user?.name} sobre{' '}
                  <Link to={`/producto/${r.product?.slug}`} target="_blank">
                    {r.product?.name}
                  </Link>
                  <span className="muted small"> · {formatDate(r.created_at)}</span>
                </span>
                <span className={`badge ${r.approved ? 'badge-pagado' : 'badge-pendiente'}`}>{r.approved ? 'Publicada' : 'Pendiente'}</span>
              </div>
              {r.comment && <p>{r.comment}</p>}
              <div className="row">
                {r.approved ? (
                  <button className="btn btn-ghost btn-sm" onClick={() => moderate(r, false)}>
                    Ocultar
                  </button>
                ) : (
                  <button className="btn btn-sm" onClick={() => moderate(r, true)}>
                    Aprobar
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => remove(r)}>
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination meta={data?.meta} onChange={setPage} />
    </>
  )
}
