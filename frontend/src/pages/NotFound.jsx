import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="empty">
      <h1>Página no encontrada</h1>
      <Link to="/" className="btn">
        Volver al inicio
      </Link>
    </div>
  )
}
