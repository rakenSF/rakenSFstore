import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import ProductImage from './ProductImage'

/**
 * Galería de la ficha de producto: portada grande (zoom al pasar el mouse, flechas y
 * deslizamiento con el dedo) + carrusel de miniaturas con los distintos ángulos.
 * Al hacer clic en la imagen se abre a pantalla completa.
 */
export default function ProductGallery({ images, name, category, discount }) {
  const trackRef = useRef(null)
  const thumbsRef = useRef(null)
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(null) // { x, y } en % cuando el mouse está sobre la portada
  const [lightbox, setLightbox] = useState(false)
  const total = images.length
  // Imagen «elegida»: la portada, o la última que se tocó con clic, flechas o el dedo.
  // Pasar el mouse por las miniaturas solo la previsualiza; al salir se vuelve a la elegida.
  const selectedRef = useRef(0)
  const previewing = useRef(false)

  const goTo = (i, smooth = true) => {
    const next = (i + total) % total
    const track = trackRef.current
    if (!track) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.scrollTo({ left: next * track.clientWidth, behavior: smooth && !reduce ? 'smooth' : 'auto' })
    setIndex(next)
  }

  /** Elegir una imagen (clic o flechas): queda fija aunque el mouse se mueva. */
  const select = (i) => {
    selectedRef.current = (i + total) % total
    goTo(i)
  }

  // El índice sigue al deslizamiento con el dedo.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const onScroll = () => {
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth))
      setIndex(i)
      if (!previewing.current) selectedRef.current = i
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [])

  // La miniatura activa siempre queda visible en su carrusel.
  useEffect(() => {
    thumbsRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [index])

  // Pantalla completa: Esc cierra, flechas navegan y la página no se desplaza detrás.
  useEffect(() => {
    if (!lightbox) return
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(false)
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % total)
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + total) % total)
    }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [lightbox, total])

  // Al cerrar la pantalla completa, la galería queda en la misma imagen.
  useEffect(() => {
    if (!lightbox) select(index)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir/cerrar
  }, [lightbox])

  if (total === 0) {
    return (
      <div className="pgallery">
        <div className="pgallery-stage pgallery-empty">
          <ProductImage alt={name} category={category} size="lg" />
        </div>
      </div>
    )
  }

  const scrollThumbs = (dir) => {
    const el = thumbsRef.current
    if (!el) return
    const vertical = el.scrollHeight > el.clientHeight
    el.scrollBy({ top: vertical ? dir * 180 : 0, left: vertical ? 0 : dir * 180, behavior: 'smooth' })
  }

  return (
    <div className={`pgallery${total > 1 ? ' has-thumbs' : ''}`}>
      {total > 1 && (
        <div className="pgallery-rail">
          {total > 5 && (
            <button type="button" className="rail-btn rail-prev" onClick={() => scrollThumbs(-1)} aria-label="Ver miniaturas anteriores">
              <Icon name="chevronDown" size={18} />
            </button>
          )}
          <div
            className="pgallery-thumbs"
            ref={thumbsRef}
            role="tablist"
            aria-label="Imágenes del producto"
            onMouseLeave={() => {
              previewing.current = false
              goTo(selectedRef.current, false)
            }}
          >
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                className={i === index ? 'active' : ''}
                onClick={() => select(i)}
                onMouseEnter={() => {
                  previewing.current = true
                  goTo(i, false)
                }}
                aria-label={`Imagen ${i + 1} de ${total}`}
              >
                <img src={img.url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
          {total > 5 && (
            <button type="button" className="rail-btn rail-next" onClick={() => scrollThumbs(1)} aria-label="Ver más miniaturas">
              <Icon name="chevronDown" size={18} />
            </button>
          )}
        </div>
      )}

      <div className="pgallery-stage">
        {discount > 0 && <span className="discount-badge pgallery-badge">-{discount}%</span>}
        <div className="pgallery-track" ref={trackRef}>
          {images.map((img, i) => (
            <div
              key={img.id}
              className={`pgallery-slide${zoom && i === index ? ' zooming' : ''}`}
              onMouseMove={(e) => {
                if (window.matchMedia('(hover: none)').matches) return
                const r = e.currentTarget.getBoundingClientRect()
                setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
              }}
              onMouseLeave={() => setZoom(null)}
              onClick={() => setLightbox(true)}
            >
              <img
                src={img.url}
                alt={i === 0 ? name : `${name}, vista ${i + 1}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                draggable={false}
                style={zoom && i === index ? { transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              />
            </div>
          ))}
        </div>

        {total > 1 && (
          <>
            <button type="button" className="pgallery-arrow prev" onClick={() => select(index - 1)} aria-label="Imagen anterior">
              <Icon name="chevronLeft" size={22} />
            </button>
            <button type="button" className="pgallery-arrow next" onClick={() => select(index + 1)} aria-label="Imagen siguiente">
              <Icon name="chevronRight" size={22} />
            </button>
            <span className="pgallery-counter">
              {index + 1} / {total}
            </span>
          </>
        )}
        <button type="button" className="pgallery-expand" onClick={() => setLightbox(true)} aria-label="Ver en pantalla completa">
          <Icon name="search" size={18} />
        </button>
      </div>

      {lightbox && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`Imágenes de ${name}`} onClick={() => setLightbox(false)}>
          <button type="button" className="lightbox-close" onClick={() => setLightbox(false)} aria-label="Cerrar">
            <Icon name="close" size={24} />
          </button>
          <img src={images[index].url} alt={name} onClick={(e) => e.stopPropagation()} />
          {total > 1 && (
            <>
              <button
                type="button"
                className="lightbox-arrow prev"
                onClick={(e) => {
                  e.stopPropagation()
                  setIndex((i) => (i - 1 + total) % total)
                }}
                aria-label="Anterior"
              >
                <Icon name="chevronLeft" size={30} />
              </button>
              <button
                type="button"
                className="lightbox-arrow next"
                onClick={(e) => {
                  e.stopPropagation()
                  setIndex((i) => (i + 1) % total)
                }}
                aria-label="Siguiente"
              >
                <Icon name="chevronRight" size={30} />
              </button>
              <div className="lightbox-thumbs" onClick={(e) => e.stopPropagation()}>
                {images.map((img, i) => (
                  <button key={img.id} type="button" className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`Imagen ${i + 1}`}>
                    <img src={img.url} alt="" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
