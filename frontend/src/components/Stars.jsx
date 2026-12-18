import Icon from './Icon'

/** Valoración con estrellas (se pintan llenas hasta el entero más cercano) y el promedio. */
export default function Stars({ rating = 0, count, size = 14 }) {
  const full = Math.round(rating)

  return (
    <span className="stars-row" aria-label={`${rating} de 5 estrellas${count != null ? `, ${count} opiniones` : ''}`}>
      <span className="stars-icons" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Icon key={n} name="star" size={size} className={n <= full ? 'star-on' : 'star-off'} />
        ))}
      </span>
      <span className="stars-value">{Number(rating).toFixed(1)}</span>
      {count != null && <span className="muted">({count})</span>}
    </span>
  )
}
