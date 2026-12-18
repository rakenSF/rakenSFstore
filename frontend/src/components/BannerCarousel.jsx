import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'

const INTERVAL = 6000

/**
 * Carrusel de banners con desplazamiento nativo (se desliza con el dedo en celular),
 * flechas, puntos y avance automático que se pausa al pasar el mouse o tocarlo.
 * variant: 'hero' (carrusel principal) | 'strip' (franja delgada).
 */
export default function BannerCarousel({ banners, variant = 'hero' }) {
  const trackRef = useRef(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const total = banners.length

  const goTo = (i) => {
    const track = trackRef.current
    if (!track) return
    const next = (i + total) % total
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.scrollTo({ left: next * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' })
  }

  // El punto activo sigue al desplazamiento (también al deslizar con el dedo).
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const onScroll = () => setIndex(Math.round(track.scrollLeft / Math.max(1, track.clientWidth)))
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (paused || total < 2) return
    const id = setInterval(() => goTo(index + 1), INTERVAL)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goTo solo usa refs y total
  }, [paused, index, total])

  return (
    <section
      className={`bcarousel bcarousel-${variant}`}
      aria-roledescription="carrusel"
      aria-label={variant === 'hero' ? 'Promociones' : 'Marcas destacadas'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') goTo(index + 1)
        if (e.key === 'ArrowLeft') goTo(index - 1)
      }}
    >
      <div className="bcarousel-track" ref={trackRef}>
        {banners.map((b, i) => {
          const picture = (
            <picture>
              {b.image_mobile && <source media="(max-width: 700px)" srcSet={b.image_mobile} />}
              <img src={b.image} alt={b.title} width={b.width} height={b.height} loading={i === 0 ? 'eager' : 'lazy'} decoding="async" />
            </picture>
          )
          const external = b.link?.startsWith('http')
          return (
            <div className="bcarousel-slide" key={b.id} aria-roledescription="diapositiva" aria-label={`${i + 1} de ${total}`}>
              {!b.link ? (
                picture
              ) : external ? (
                <a href={b.link} target="_blank" rel="noreferrer">
                  {picture}
                </a>
              ) : (
                <Link to={b.link}>{picture}</Link>
              )}
            </div>
          )
        })}
      </div>

      {total > 1 && (
        <>
          <button type="button" className="bcarousel-arrow prev" onClick={() => goTo(index - 1)} aria-label="Anterior">
            <Icon name="chevronLeft" size={variant === 'hero' ? 28 : 20} />
          </button>
          <button type="button" className="bcarousel-arrow next" onClick={() => goTo(index + 1)} aria-label="Siguiente">
            <Icon name="chevronRight" size={variant === 'hero' ? 28 : 20} />
          </button>
          <div className="bcarousel-dots">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                className={i === index ? 'active' : ''}
                onClick={() => goTo(i)}
                aria-label={`Ir al banner ${i + 1}: ${b.title}`}
                aria-current={i === index || undefined}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
